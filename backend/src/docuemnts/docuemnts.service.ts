import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { randomUUID } from 'node:crypto';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { Prisma } from '../generated/prisma/client.js';
import { document_status, document_type } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { S3Service } from '../s3/s3.service.js';
import { UserType } from '../users/enums/user-type.enum.js';
import {
    ALLOWED_DOCUMENT_MIME_TYPES,
    ALLOWED_IMAGE_MIME_TYPES,
    APPROVAL_DOCUMENT_TYPES,
    type AllowedDocumentMimeType,
    DocumentFilterType,
    MAX_DOCUMENT_SIZE_BYTES,
    MAX_DOCUMENTS_PAGE_SIZE,
} from './constants/documents.constants.js';
import { GetDocumentsQueryDto } from './dto/get-documents-query.dto.js';
import { RequestUploadUrlDto } from './dto/request-upload-url.dto.js';
import type {
    ConfirmUploadResponse,
    DeleteDocumentResponse,
    DownloadUrlResponse,
    GetDocumentsResponse,
    PendingDocument,
    RequestUploadUrlResponse,
} from './interfaces/documents.interface.js';

@Injectable()
export class DocuemntsService {
    private readonly logger = new Logger(DocuemntsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly s3Service: S3Service,
    ) {}

    /**
     * Validates document metadata, records a PENDING document in the database,
     * and returns a presigned S3 upload URL.
     */
    public async requestUploadUrl(
        body: RequestUploadUrlDto,
        userId: number,
        userType: UserType = UserType.COUNSELOR,
    ): Promise<RequestUploadUrlResponse> {
        if (
            (userType === UserType.PATIENT || userType === UserType.INTERNAL) &&
            body.documentType !== document_type.PROFILE_PICTURE
        ) {
            throw new ForbiddenException();
        }

        const documentName = this.validateDocumentName(
            body.documentType,
            body.name,
        );

        this.validateAppointmentTypeRule(
            body.documentType === document_type.THERAPY_WORKSPACE,
            body.appointmentId,
        );

        const normalizedMimeType = this.validateDocumentFile(
            body.fileType,
            body.fileSize,
            body.documentType,
        );

        const objectKey = this.generateDocumentObjectKey(
            body.documentType,
            normalizedMimeType,
        );

        const pendingDocument = await this.createPendingDocument(
            body.documentType,
            objectKey,
            userId,
            documentName,
            body.appointmentId,
        );

        const uploadUrl = await this.s3Service.getUploadUrl(
            normalizedMimeType,
            pendingDocument.objectKey,
            body.fileSize,
        );

        return {
            documentId: pendingDocument.documentId,
            uploadUrl,
        };
    }

    /**
     * Verifies the stored file (including the image header for pictures),
     * then transitions its database status from PENDING to UPLOADED.
     */
    public async confirmFileUploaded(
        fileId: number,
        userId: number,
    ): Promise<ConfirmUploadResponse> {
        const document = await this.findAuthorizedDocument(fileId, userId);

        if (document.status === document_status.UPLOADED) {
            return {
                documentId: document.id,
                status: document.status,
            };
        }

        const isPicture =
            document.document_type === document_type.PROFILE_PICTURE;
        const existsInS3 = isPicture
            ? await this.s3Service.checkProfilePicture(document.object_key)
            : await this.s3Service.checkObjectExists(document.object_key);

        if (!existsInS3) {
            throw new ConflictException(ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED);
        }

        if (isPicture) {
            const { confirmed, previousPictures } =
                await this.prisma.$transaction(async (tx) => {
                    // Serialize replacements for this owner, including two tabs confirming at once.
                    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
                    const previousPictures = await tx.documents.findMany({
                        where: {
                            user_id: userId,
                            document_type: document_type.PROFILE_PICTURE,
                            status: document_status.UPLOADED,
                            id: { not: fileId },
                        },
                        select: {
                            id: true,
                            object_key: true,
                        },
                    });

                    const confirmed = await tx.documents.update({
                        where: { id: fileId },
                        data: { status: document_status.UPLOADED },
                        select: {
                            id: true,
                            status: true,
                        },
                    });

                    if (previousPictures.length > 0) {
                        await tx.documents.deleteMany({
                            where: {
                                id: {
                                    in: previousPictures.map((pic) => pic.id),
                                },
                            },
                        });
                    }

                    return { confirmed, previousPictures };
                });

            // Storage cannot roll back with Postgres. Retire the old objects only after commit.
            for (const picture of previousPictures) {
                try {
                    await this.s3Service.deleteObject(picture.object_key);
                } catch {
                    this.logger.warn(
                        `Could not remove replaced picture ${picture.id} from storage`,
                    );
                }
            }
            return {
                documentId: confirmed.id,
                status: confirmed.status,
            };
        }

        const updatedDocument = await this.prisma.documents.update({
            where: { id: fileId },
            data: { status: document_status.UPLOADED },
            select: {
                id: true,
                status: true,
            },
        });

        return {
            documentId: updatedDocument.id,
            status: updatedDocument.status,
        };
    }

    /**
     * Generates a short-lived presigned S3 download URL for an uploaded document.
     * Owners and internal users retain access. Patients can also view approved counselors' pictures.
     */
    public async getDownloadUrl(
        fileId: number,
        userId: number,
        userType: UserType,
    ): Promise<DownloadUrlResponse> {
        const document = await this.findAuthorizedDocument(
            fileId,
            userId,
            userType === UserType.INTERNAL,
            this.prisma,
            userType === UserType.PATIENT,
            userType === UserType.COUNSELOR,
        );

        if (document.status !== document_status.UPLOADED) {
            throw new ConflictException(ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED);
        }

        const downloadUrl = await this.s3Service.getDownloadUrl(
            document.object_key,
        );

        return {
            documentId: document.id,
            downloadUrl,
        };
    }

    /**
     * Returns up to 20 uploaded documents matching the filter with offset pagination.
     */
    public async getDocuments(
        query: GetDocumentsQueryDto,
        userId: number,
        userType: UserType,
    ): Promise<GetDocumentsResponse> {
        const currentSkip = query.skip ?? 0;
        const where = await this.buildDocumentsWhere(query, userId, userType);

        const rows = await this.prisma.documents.findMany({
            where,
            orderBy: { id: 'asc' },
            skip: currentSkip,
            take: MAX_DOCUMENTS_PAGE_SIZE + 1,
            select: {
                id: true,
                name: true,
                document_type: true,
                appointment_id: true,
            },
        });

        const hasMore = rows.length > MAX_DOCUMENTS_PAGE_SIZE;
        const pageRows = hasMore
            ? rows.slice(0, MAX_DOCUMENTS_PAGE_SIZE)
            : rows;

        return {
            documents: pageRows.map((doc) => ({
                documentId: doc.id,
                name: doc.name,
                documentType: doc.document_type,
                appointmentId: doc.appointment_id,
            })),
            nextSkip: hasMore ? currentSkip + MAX_DOCUMENTS_PAGE_SIZE : null,
        };
    }

    /**
     * Owners can remove pictures. Only counselors can remove workspace documents.
     */
    public async deleteDocument(
        fileId: number,
        userId: number,
        userType: UserType = UserType.COUNSELOR,
    ): Promise<DeleteDocumentResponse> {
        return await this.prisma.$transaction(async (tx) => {
            const document = await this.findAuthorizedDocument(
                fileId,
                userId,
                false,
                tx,
            );

            if (
                document.document_type !== document_type.PROFILE_PICTURE &&
                !(
                    userType === UserType.COUNSELOR &&
                    document.document_type === document_type.THERAPY_WORKSPACE
                )
            ) {
                throw new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.DELETE_NOT_ALLOWED,
                );
            }

            await tx.documents.delete({
                where: { id: fileId },
            });

            await this.s3Service.deleteObject(document.object_key);

            return { documentId: document.id };
        });
    }

    /**
     * Persists a new document record in PENDING state linked to the counselor,
     * and optionally to an appointment owned by that counselor (for THERAPY_WORKSPACE).
     */
    public async createPendingDocument(
        documentType: document_type,
        objectKey: string,
        userId: number,
        name?: string,
        appointmentId?: number,
    ): Promise<PendingDocument> {
        this.validateAppointmentTypeRule(
            documentType === document_type.THERAPY_WORKSPACE,
            appointmentId,
        );

        return await this.prisma.$transaction(async (tx) => {
            if (appointmentId !== undefined) {
                await this.assertAppointmentParticipant(
                    tx,
                    appointmentId,
                    userId,
                    UserType.COUNSELOR,
                );
            }

            try {
                const document = await tx.documents.create({
                    data: {
                        document_type: documentType,
                        object_key: objectKey,
                        ...(name !== undefined && { name }),
                        users: {
                            connect: { id: userId },
                        },
                        ...(documentType !== document_type.PROFILE_PICTURE && {
                            counselors: {
                                connect: { user_id: userId },
                            },
                        }),
                        ...(appointmentId !== undefined && {
                            appointments: {
                                connect: { id: appointmentId },
                            },
                        }),
                    },
                    select: {
                        id: true,
                        document_type: true,
                        object_key: true,
                        name: true,
                        appointment_id: true,
                    },
                });

                return {
                    documentId: document.id,
                    documentType: document.document_type,
                    objectKey: document.object_key,
                    name: document.name,
                    appointmentId: document.appointment_id,
                };
            } catch (error) {
                console.error(
                    '[DocuemntsService -> createPendingDocument]: ',
                    error,
                );

                if (
                    error instanceof PrismaClientKnownRequestError &&
                    (error.code === 'P2003' || error.code === 'P2025')
                ) {
                    throw new BadRequestException(
                        ERROR_MESSAGES.DB.FOREIGN_KEY_FAILED,
                    );
                }
                throw new InternalServerErrorException(
                    ERROR_MESSAGES.DB.UNEXPECTED,
                );
            }
        });
    }

    /**
     * Validates that the uploaded document metadata is strictly below 50 MB
     * and matches an allowed MIME type (JPEG/PNG for PROFILE_PICTURE; PDF/JPEG/PNG otherwise).
     */
    public validateDocumentFile(
        fileType: string,
        fileSize: number,
        documentType?: document_type,
    ): AllowedDocumentMimeType {
        if (
            !Number.isFinite(fileSize) ||
            fileSize <= 0 ||
            fileSize >= MAX_DOCUMENT_SIZE_BYTES
        ) {
            throw new BadRequestException(
                ERROR_MESSAGES.DOCUMENT.INVALID_FILE_SIZE,
            );
        }

        return this.normalizeAllowedMimeType(fileType, documentType);
    }

    /**
     * Generates a unique S3 object key scoped under the document type:
     * users/profile-pictures/<uuid>.<ext> for PROFILE_PICTURE, or
     * counselors/documents/<DOCUMENT_TYPE>/<uuid>.<ext> otherwise.
     */
    public generateDocumentObjectKey(
        documentType: document_type,
        fileType: string,
    ): string {
        const normalizedType = this.normalizeAllowedMimeType(
            fileType,
            documentType,
        );
        const extension = ALLOWED_DOCUMENT_MIME_TYPES[normalizedType];

        if (documentType === document_type.PROFILE_PICTURE) {
            return `users/profile-pictures/${randomUUID()}.${extension}`;
        }

        return `counselors/documents/${documentType}/${randomUUID()}.${extension}`;
    }

    private async buildDocumentsWhere(
        query: GetDocumentsQueryDto,
        userId: number,
        userType: UserType,
    ): Promise<Prisma.documentsWhereInput> {
        this.validateAppointmentTypeRule(
            query.docType === DocumentFilterType.THERAPY_WORKSPACE,
            query.appointmentId,
        );

        if (query.docType === DocumentFilterType.PROFILE_PICTURE) {
            return {
                status: document_status.UPLOADED,
                document_type: document_type.PROFILE_PICTURE,
                user_id: userId,
            };
        }

        if (query.docType === DocumentFilterType.APPROVAL) {
            if (userType !== UserType.COUNSELOR) {
                throw new ForbiddenException();
            }

            return {
                status: document_status.UPLOADED,
                document_type: { in: APPROVAL_DOCUMENT_TYPES },
                counselors: { user_id: userId },
            };
        }

        if (query.appointmentId === undefined) {
            throw new BadRequestException(
                ERROR_MESSAGES.DOCUMENT.APPOINTMENT_REQUIRED,
            );
        }

        await this.assertAppointmentParticipant(
            this.prisma,
            query.appointmentId,
            userId,
            userType,
        );

        return {
            status: document_status.UPLOADED,
            document_type: document_type.THERAPY_WORKSPACE,
            appointment_id: query.appointmentId,
        };
    }

    private async assertAppointmentParticipant(
        client: Prisma.TransactionClient | PrismaService,
        appointmentId: number,
        userId: number,
        userType: UserType,
    ): Promise<void> {
        const roleConfig: Partial<
            Record<
                UserType,
                {
                    field: 'counselors' | 'patients';
                    select: Prisma.appointmentsSelect;
                }
            >
        > = {
            [UserType.COUNSELOR]: {
                field: 'counselors',
                select: { id: true, counselors: { select: { user_id: true } } },
            },
            [UserType.PATIENT]: {
                field: 'patients',
                select: { id: true, patients: { select: { user_id: true } } },
            },
        };
        const config = roleConfig[userType];

        if (!config) {
            throw new ForbiddenException();
        }

        const appointment = await client.appointments.findUnique({
            where: { id: appointmentId },
            select: config.select,
        });

        if (!appointment) {
            throw new NotFoundException(ERROR_MESSAGES.APPOINTMENT.NOT_FOUND);
        }

        if (appointment[config.field].user_id !== userId) {
            throw new ForbiddenException();
        }
    }

    private validateAppointmentTypeRule(
        isWorkspaceType: boolean,
        appointmentId?: number,
    ): void {
        if (appointmentId !== undefined && !isWorkspaceType) {
            throw new BadRequestException(
                ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
            );
        }
    }

    private async findAuthorizedDocument(
        fileId: number,
        userId: number,
        bypassOwnership = false,
        client: Prisma.TransactionClient | PrismaService = this.prisma,
        allowApprovedCounselorPicture = false,
        allowAppointmentPatientPicture = false,
    ) {
        const document = await client.documents.findUnique({
            where: { id: fileId },
            select: {
                id: true,
                document_type: true,
                object_key: true,
                status: true,
                user_id: true,
            },
        });

        if (!document) {
            throw new NotFoundException(ERROR_MESSAGES.DOCUMENT.NOT_FOUND);
        }

        if (bypassOwnership || document.user_id === userId) {
            return document;
        }
        if (
            allowApprovedCounselorPicture &&
            document.document_type === document_type.PROFILE_PICTURE &&
            document.status === document_status.UPLOADED
        ) {
            const approved = await client.counselors.findUnique({
                where: { user_id: document.user_id, review_status: 'APPROVED' },
                select: { id: true },
            });
            if (approved) return document;
        }
        if (
            allowAppointmentPatientPicture &&
            document.document_type === document_type.PROFILE_PICTURE &&
            document.status === document_status.UPLOADED
        ) {
            const sharedAppointment = await client.appointments.findFirst({
                where: {
                    counselors: { user_id: userId },
                    patients: { user_id: document.user_id },
                    state: { in: ['PENDING', 'LIVE'] },
                },
                select: { id: true },
            });
            if (sharedAppointment) return document;
        }
        throw new ForbiddenException();
    }

    private validateDocumentName(
        documentType: document_type,
        name?: string,
    ): string | undefined {
        const trimmedName = name?.trim();
        if (documentType === document_type.THERAPY_WORKSPACE && !trimmedName) {
            throw new BadRequestException(
                ERROR_MESSAGES.DOCUMENT.NAME_REQUIRED,
            );
        }

        return trimmedName || undefined;
    }

    private normalizeAllowedMimeType(
        fileType: string,
        documentType?: document_type,
    ): AllowedDocumentMimeType {
        const normalizedType = fileType.trim().toLowerCase();
        const allowedMimeTypes =
            documentType === document_type.PROFILE_PICTURE
                ? ALLOWED_IMAGE_MIME_TYPES
                : ALLOWED_DOCUMENT_MIME_TYPES;

        if (!Object.hasOwn(allowedMimeTypes, normalizedType)) {
            throw new BadRequestException(
                ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
            );
        }

        return normalizedType as AllowedDocumentMimeType;
    }
}
