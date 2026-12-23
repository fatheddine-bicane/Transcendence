import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { document_status, document_type } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { S3Service } from '../s3/s3.service.js';
import { UserType } from '../users/enums/user-type.enum.js';
import {
    APPROVAL_DOCUMENT_TYPES,
    DocumentFilterType,
    MAX_DOCUMENTS_PAGE_SIZE,
    MAX_DOCUMENT_SIZE_BYTES,
} from './constants/documents.constants.js';
import { DocuemntsService } from './docuemnts.service.js';
import { GetDocumentsQueryDto } from './dto/get-documents-query.dto.js';
import { RequestUploadUrlDto } from './dto/request-upload-url.dto.js';

describe('DocuemntsService & RequestUploadUrlDto', () => {
    let service: DocuemntsService;
    let createMock: ReturnType<typeof vi.fn>;
    let findUniqueMock: ReturnType<typeof vi.fn>;
    let findManyMock: ReturnType<typeof vi.fn>;
    let updateMock: ReturnType<typeof vi.fn>;
    let deleteMock: ReturnType<typeof vi.fn>;
    let deleteManyMock: ReturnType<typeof vi.fn>;
    let appointmentFindUniqueMock: ReturnType<typeof vi.fn>;
    let getUploadUrlMock: ReturnType<typeof vi.fn>;
    let getDownloadUrlMock: ReturnType<typeof vi.fn>;
    let checkObjectExistsMock: ReturnType<typeof vi.fn>;
    let deleteObjectMock: ReturnType<typeof vi.fn>;

    const uuidRegex =
        '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

    beforeEach(() => {
        createMock = vi.fn();
        findUniqueMock = vi.fn();
        findManyMock = vi.fn();
        updateMock = vi.fn();
        deleteMock = vi.fn();
        deleteManyMock = vi.fn();
        appointmentFindUniqueMock = vi.fn();
        getUploadUrlMock = vi.fn();
        getDownloadUrlMock = vi.fn();
        checkObjectExistsMock = vi.fn();
        deleteObjectMock = vi.fn();
        const prisma = {
            counselors: { findUnique: vi.fn().mockResolvedValue({ id: 8 }) },
            documents: {
                create: createMock,
                findUnique: findUniqueMock,
                findMany: findManyMock,
                update: updateMock,
                delete: deleteMock,
                deleteMany: deleteManyMock,
            },
            appointments: {
                findUnique: appointmentFindUniqueMock,
            },
            $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
                cb({
                    $queryRaw: vi.fn(),
                    documents: {
                        create: createMock,
                        findUnique: findUniqueMock,
                        findMany: findManyMock,
                        update: updateMock,
                        delete: deleteMock,
                        deleteMany: deleteManyMock,
                    },
                    appointments: {
                        findUnique: appointmentFindUniqueMock,
                    },
                }),
            ),
        } as unknown as PrismaService;
        const s3Service = {
            getUploadUrl: getUploadUrlMock,
            getDownloadUrl: getDownloadUrlMock,
            checkObjectExists: checkObjectExistsMock,
            checkProfilePicture: checkObjectExistsMock,
            deleteObject: deleteObjectMock,
        } as unknown as S3Service;
        service = new DocuemntsService(prisma, s3Service);
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    describe('RequestUploadUrlDto validation', () => {
        it('accepts valid documentType, fileType, and fileSize below 50 MB', async () => {
            const dto = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.PROFESSIONAL_LICENCE,
                fileType: 'application/pdf',
                fileSize: 1024 * 1024,
            });

            const errors = await validate(dto);
            expect(errors).toHaveLength(0);
        });

        it('rejects invalid Prisma document_type enum values', async () => {
            const dto = plainToInstance(RequestUploadUrlDto, {
                documentType: 'PASSPORT',
                fileType: 'application/pdf',
                fileSize: 1024,
            });

            const errors = await validate(dto);
            expect(errors.some((e) => e.property === 'documentType')).toBe(
                true,
            );
        });

        it('rejects unsupported MIME types', async () => {
            const dto = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.ID_CARD,
                fileType: 'text/plain',
                fileSize: 1024,
            });

            const errors = await validate(dto);
            expect(errors.some((e) => e.property === 'fileType')).toBe(true);
        });

        it('rejects fileSize equal to or exceeding 50 MB and non-positive values', async () => {
            const atLimit = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.BACKGROUND_CHECK,
                fileType: 'image/jpeg',
                fileSize: MAX_DOCUMENT_SIZE_BYTES,
            });
            const zeroSize = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.BACKGROUND_CHECK,
                fileType: 'image/png',
                fileSize: 0,
            });

            expect(
                (await validate(atLimit)).some(
                    (e) => e.property === 'fileSize',
                ),
            ).toBe(true);
            expect(
                (await validate(zeroSize)).some(
                    (e) => e.property === 'fileSize',
                ),
            ).toBe(true);
        });

        it('requires name when documentType is THERAPY_WORKSPACE', async () => {
            const missingName = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.THERAPY_WORKSPACE,
                fileType: 'application/pdf',
                fileSize: 1024,
            });
            const emptyName = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.THERAPY_WORKSPACE,
                name: '',
                fileType: 'application/pdf',
                fileSize: 1024,
            });
            const validWorkspace = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.THERAPY_WORKSPACE,
                name: 'Intake Worksheet',
                fileType: 'application/pdf',
                fileSize: 1024,
            });

            expect(
                (await validate(missingName)).some(
                    (e) => e.property === 'name',
                ),
            ).toBe(true);
            expect(
                (await validate(emptyName)).some((e) => e.property === 'name'),
            ).toBe(true);
            expect(await validate(validWorkspace)).toHaveLength(0);
        });

        it('validates name if provided for non-THERAPY_WORKSPACE documents', async () => {
            const invalidName = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.ID_CARD,
                name: 'A'.repeat(256),
                fileType: 'image/png',
                fileSize: 1024,
            });

            expect(
                (await validate(invalidName)).some(
                    (e) => e.property === 'name',
                ),
            ).toBe(true);
        });

        it('accepts valid positive integer appointmentId and rejects non-positive values', async () => {
            const validDto = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.THERAPY_WORKSPACE,
                name: 'Session Plan',
                appointmentId: 12,
                fileType: 'application/pdf',
                fileSize: 1024,
            });
            const invalidDto = plainToInstance(RequestUploadUrlDto, {
                documentType: document_type.THERAPY_WORKSPACE,
                name: 'Session Plan',
                appointmentId: 0,
                fileType: 'application/pdf',
                fileSize: 1024,
            });

            expect(await validate(validDto)).toHaveLength(0);
            expect(
                (await validate(invalidDto)).some(
                    (e) => e.property === 'appointmentId',
                ),
            ).toBe(true);
        });
    });

    describe('validateDocumentFile', () => {
        it('allows PDF, JPEG, and PNG files strictly below 50 MB', () => {
            expect(service.validateDocumentFile('application/pdf', 1)).toBe(
                'application/pdf',
            );
            expect(
                service.validateDocumentFile(
                    'IMAGE/JPEG',
                    MAX_DOCUMENT_SIZE_BYTES - 1,
                ),
            ).toBe('image/jpeg');
            expect(service.validateDocumentFile('image/png', 5_000_000)).toBe(
                'image/png',
            );
        });

        it('throws BadRequestException when fileSize is <= 0 or >= 50 MB', () => {
            expect(() =>
                service.validateDocumentFile('application/pdf', 0),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_SIZE,
                ),
            );
            expect(() =>
                service.validateDocumentFile('application/pdf', -100),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_SIZE,
                ),
            );
            expect(() =>
                service.validateDocumentFile(
                    'application/pdf',
                    MAX_DOCUMENT_SIZE_BYTES,
                ),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_SIZE,
                ),
            );
        });

        it('throws BadRequestException for disallowed file types', () => {
            expect(() =>
                service.validateDocumentFile('application/zip', 2048),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
                ),
            );
            expect(() =>
                service.validateDocumentFile('image/gif', 2048),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
                ),
            );
            expect(() =>
                service.validateDocumentFile(
                    'application/pdf',
                    2048,
                    document_type.PROFILE_PICTURE,
                ),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
                ),
            );
            expect(
                service.validateDocumentFile(
                    'image/png',
                    2048,
                    document_type.PROFILE_PICTURE,
                ),
            ).toBe('image/png');
        });
    });

    describe('generateDocumentObjectKey', () => {
        it('generates S3 object keys scoped by documentType and mapped extension', () => {
            const pdfKey = service.generateDocumentObjectKey(
                document_type.PROFESSIONAL_LICENCE,
                'application/pdf',
            );
            const jpegKey = service.generateDocumentObjectKey(
                document_type.ID_CARD,
                'image/jpeg',
            );
            const pngKey = service.generateDocumentObjectKey(
                document_type.THERAPY_WORKSPACE,
                'image/png',
            );

            expect(pdfKey).toMatch(
                new RegExp(
                    `^counselors/documents/PROFESSIONAL_LICENCE/${uuidRegex}\\.pdf$`,
                ),
            );
            expect(jpegKey).toMatch(
                new RegExp(
                    `^counselors/documents/ID_CARD/${uuidRegex}\\.jpeg$`,
                ),
            );
            expect(pngKey).toMatch(
                new RegExp(
                    `^counselors/documents/THERAPY_WORKSPACE/${uuidRegex}\\.png$`,
                ),
            );

            const profilePicKey = service.generateDocumentObjectKey(
                document_type.PROFILE_PICTURE,
                'image/jpeg',
            );
            expect(profilePicKey).toMatch(
                new RegExp(`^users/profile-pictures/${uuidRegex}\\.jpeg$`),
            );
        });

        it('generates unique keys on consecutive invocations', () => {
            const key1 = service.generateDocumentObjectKey(
                document_type.BACKGROUND_CHECK,
                'application/pdf',
            );
            const key2 = service.generateDocumentObjectKey(
                document_type.BACKGROUND_CHECK,
                'application/pdf',
            );

            expect(key1).not.toBe(key2);
        });

        it('throws BadRequestException if an unsupported fileType is passed', () => {
            expect(() =>
                service.generateDocumentObjectKey(
                    document_type.ID_CARD,
                    'application/octet-stream',
                ),
            ).toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
                ),
            );
        });
    });

    describe('createPendingDocument', () => {
        it('inserts a document record connected to the counselor user_id', async () => {
            const objectKey =
                'counselors/documents/ID_CARD/00000000-0000-4000-8000-000000000000.pdf';
            createMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                name: null,
                appointment_id: null,
            });

            const result = await service.createPendingDocument(
                document_type.ID_CARD,
                objectKey,
                42,
            );

            expect(createMock).toHaveBeenCalledWith({
                data: {
                    document_type: document_type.ID_CARD,
                    object_key: objectKey,
                    users: {
                        connect: { id: 42 },
                    },
                    counselors: {
                        connect: { user_id: 42 },
                    },
                },
                select: {
                    id: true,
                    document_type: true,
                    object_key: true,
                    name: true,
                    appointment_id: true,
                },
            });
            expect(result).toEqual({
                documentId: 7,
                documentType: document_type.ID_CARD,
                objectKey,
                name: null,
                appointmentId: null,
            });
        });

        it('stores the document name when provided (e.g. THERAPY_WORKSPACE)', async () => {
            const objectKey =
                'counselors/documents/THERAPY_WORKSPACE/00000000-0000-4000-8000-000000000000.pdf';
            createMock.mockResolvedValue({
                id: 8,
                document_type: document_type.THERAPY_WORKSPACE,
                object_key: objectKey,
                name: 'CBT Session Notes',
                appointment_id: null,
            });

            const result = await service.createPendingDocument(
                document_type.THERAPY_WORKSPACE,
                objectKey,
                42,
                'CBT Session Notes',
            );

            expect(createMock).toHaveBeenCalledWith({
                data: {
                    document_type: document_type.THERAPY_WORKSPACE,
                    object_key: objectKey,
                    name: 'CBT Session Notes',
                    users: {
                        connect: { id: 42 },
                    },
                    counselors: {
                        connect: { user_id: 42 },
                    },
                },
                select: {
                    id: true,
                    document_type: true,
                    object_key: true,
                    name: true,
                    appointment_id: true,
                },
            });
            expect(result).toEqual({
                documentId: 8,
                documentType: document_type.THERAPY_WORKSPACE,
                objectKey,
                name: 'CBT Session Notes',
                appointmentId: null,
            });
        });

        it('links THERAPY_WORKSPACE document to appointment when counselor belongs to that appointment', async () => {
            const objectKey =
                'counselors/documents/THERAPY_WORKSPACE/00000000-0000-4000-8000-000000000000.pdf';
            appointmentFindUniqueMock.mockResolvedValue({
                id: 15,
                counselors: { user_id: 42 },
            });
            createMock.mockResolvedValue({
                id: 9,
                document_type: document_type.THERAPY_WORKSPACE,
                object_key: objectKey,
                name: 'Session Plan',
                appointment_id: 15,
            });

            const result = await service.createPendingDocument(
                document_type.THERAPY_WORKSPACE,
                objectKey,
                42,
                'Session Plan',
                15,
            );

            expect(appointmentFindUniqueMock).toHaveBeenCalledWith({
                where: { id: 15 },
                select: {
                    id: true,
                    counselors: { select: { user_id: true } },
                },
            });
            expect(createMock).toHaveBeenCalledWith({
                data: {
                    document_type: document_type.THERAPY_WORKSPACE,
                    object_key: objectKey,
                    name: 'Session Plan',
                    users: {
                        connect: { id: 42 },
                    },
                    counselors: {
                        connect: { user_id: 42 },
                    },
                    appointments: {
                        connect: { id: 15 },
                    },
                },
                select: {
                    id: true,
                    document_type: true,
                    object_key: true,
                    name: true,
                    appointment_id: true,
                },
            });
            expect(result).toEqual({
                documentId: 9,
                documentType: document_type.THERAPY_WORKSPACE,
                objectKey,
                name: 'Session Plan',
                appointmentId: 15,
            });
        });

        it('throws BadRequestException if appointmentId is provided for non-THERAPY_WORKSPACE document', async () => {
            await expect(
                service.createPendingDocument(
                    document_type.ID_CARD,
                    'counselors/documents/ID_CARD/test.pdf',
                    42,
                    undefined,
                    15,
                ),
            ).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
                ),
            );

            expect(appointmentFindUniqueMock).not.toHaveBeenCalled();
            expect(createMock).not.toHaveBeenCalled();
        });

        it('throws NotFoundException when the target appointment does not exist', async () => {
            appointmentFindUniqueMock.mockResolvedValue(null);

            await expect(
                service.createPendingDocument(
                    document_type.THERAPY_WORKSPACE,
                    'counselors/documents/THERAPY_WORKSPACE/test.pdf',
                    42,
                    'Notes',
                    999,
                ),
            ).rejects.toThrow(
                new NotFoundException(ERROR_MESSAGES.APPOINTMENT.NOT_FOUND),
            );

            expect(createMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when the counselor does not belong to the target appointment', async () => {
            appointmentFindUniqueMock.mockResolvedValue({
                id: 15,
                counselors: { user_id: 77 },
            });

            await expect(
                service.createPendingDocument(
                    document_type.THERAPY_WORKSPACE,
                    'counselors/documents/THERAPY_WORKSPACE/test.pdf',
                    42,
                    'Notes',
                    15,
                ),
            ).rejects.toThrow(ForbiddenException);

            expect(createMock).not.toHaveBeenCalled();
        });

        it('throws BadRequestException when counselor record does not exist (P2025)', async () => {
            createMock.mockRejectedValue(
                new PrismaClientKnownRequestError('Record not found', {
                    code: 'P2025',
                    clientVersion: '7.10.1',
                }),
            );

            await expect(
                service.createPendingDocument(
                    document_type.BACKGROUND_CHECK,
                    'counselors/documents/BACKGROUND_CHECK/test.png',
                    999,
                ),
            ).rejects.toThrow(
                new BadRequestException(ERROR_MESSAGES.DB.FOREIGN_KEY_FAILED),
            );
        });

        it('throws InternalServerErrorException on unexpected database errors', async () => {
            createMock.mockRejectedValue(new Error('DB connection lost'));

            await expect(
                service.createPendingDocument(
                    document_type.BACKGROUND_CHECK,
                    'counselors/documents/BACKGROUND_CHECK/test.png',
                    42,
                ),
            ).rejects.toThrow(
                new InternalServerErrorException(ERROR_MESSAGES.DB.UNEXPECTED),
            );
        });
    });

    describe('requestUploadUrl', () => {
        it('validates metadata, creates pending document, generates presigned upload URL, and returns documentId + uploadUrl', async () => {
            createMock.mockImplementation(
                async ({ data }: { data: Record<string, unknown> }) => ({
                    id: 1,
                    document_type: data.document_type,
                    object_key: data.object_key,
                }),
            );
            const signedUrl =
                'https://bucket.s3.amazonaws.com/counselors/documents/PROFESSIONAL_LICENCE/mock.jpeg?X-Amz-Signature=123';
            getUploadUrlMock.mockResolvedValue(signedUrl);

            const result = await service.requestUploadUrl(
                {
                    documentType: document_type.PROFESSIONAL_LICENCE,
                    fileType: 'IMAGE/JPEG',
                    fileSize: MAX_DOCUMENT_SIZE_BYTES - 1,
                },
                42,
            );

            expect(getUploadUrlMock).toHaveBeenCalledWith(
                'image/jpeg',
                expect.stringMatching(
                    new RegExp(
                        `^counselors/documents/PROFESSIONAL_LICENCE/${uuidRegex}\\.jpeg$`,
                    ),
                ),
                MAX_DOCUMENT_SIZE_BYTES - 1,
            );
            expect(result).toEqual({
                documentId: 1,
                uploadUrl: signedUrl,
            });
        });

        it('stores trimmed document name for THERAPY_WORKSPACE uploads', async () => {
            createMock.mockImplementation(
                async ({ data }: { data: Record<string, unknown> }) => ({
                    id: 2,
                    document_type: data.document_type,
                    object_key: data.object_key,
                    name: data.name ?? null,
                }),
            );
            getUploadUrlMock.mockResolvedValue('https://signed-workspace-url');

            const result = await service.requestUploadUrl(
                {
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: '  Anxiety Guide  ',
                    fileType: 'application/pdf',
                    fileSize: 4096,
                },
                42,
            );

            expect(createMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        document_type: document_type.THERAPY_WORKSPACE,
                        name: 'Anxiety Guide',
                    }),
                }),
            );
            expect(result).toEqual({
                documentId: 2,
                uploadUrl: 'https://signed-workspace-url',
            });
        });

        it('rejects THERAPY_WORKSPACE uploads missing or blank name before querying DB or S3', async () => {
            await expect(
                service.requestUploadUrl(
                    {
                        documentType: document_type.THERAPY_WORKSPACE,
                        name: '   ',
                        fileType: 'application/pdf',
                        fileSize: 2048,
                    },
                    42,
                ),
            ).rejects.toThrow(
                new BadRequestException(ERROR_MESSAGES.DOCUMENT.NAME_REQUIRED),
            );

            expect(createMock).not.toHaveBeenCalled();
            expect(getUploadUrlMock).not.toHaveBeenCalled();
        });

        it('rejects linking a non-THERAPY_WORKSPACE document to an appointment before querying DB or S3', async () => {
            await expect(
                service.requestUploadUrl(
                    {
                        documentType: document_type.PROFESSIONAL_LICENCE,
                        appointmentId: 10,
                        fileType: 'application/pdf',
                        fileSize: 2048,
                    },
                    42,
                ),
            ).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
                ),
            );

            expect(appointmentFindUniqueMock).not.toHaveBeenCalled();
            expect(createMock).not.toHaveBeenCalled();
            expect(getUploadUrlMock).not.toHaveBeenCalled();
        });

        it('links THERAPY_WORKSPACE upload to the counselor appointment when appointmentId is supplied', async () => {
            appointmentFindUniqueMock.mockResolvedValue({
                id: 10,
                counselors: { user_id: 42 },
            });
            createMock.mockImplementation(
                async ({ data }: { data: Record<string, unknown> }) => ({
                    id: 3,
                    document_type: data.document_type,
                    object_key: data.object_key,
                    name: data.name ?? null,
                    appointment_id: 10,
                }),
            );
            getUploadUrlMock.mockResolvedValue('https://signed-linked-url');

            const result = await service.requestUploadUrl(
                {
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: 'Homework Sheet',
                    appointmentId: 10,
                    fileType: 'application/pdf',
                    fileSize: 4096,
                },
                42,
            );

            expect(result).toEqual({
                documentId: 3,
                uploadUrl: 'https://signed-linked-url',
            });
        });

        it('allows a PATIENT to request an upload URL for PROFILE_PICTURE and rejects non-PROFILE_PICTURE types', async () => {
            createMock.mockResolvedValue({
                id: 11,
                document_type: document_type.PROFILE_PICTURE,
                object_key: 'users/profile-pictures/pic.png',
                name: null,
                appointment_id: null,
            });
            getUploadUrlMock.mockResolvedValue('https://signed-pic-upload');

            const result = await service.requestUploadUrl(
                {
                    documentType: document_type.PROFILE_PICTURE,
                    fileType: 'image/png',
                    fileSize: 1024,
                },
                88,
                UserType.PATIENT,
            );

            expect(createMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        document_type: document_type.PROFILE_PICTURE,
                        users: { connect: { id: 88 } },
                    }),
                }),
            );
            expect(result).toEqual({
                documentId: 11,
                uploadUrl: 'https://signed-pic-upload',
            });

            await expect(
                service.requestUploadUrl(
                    {
                        documentType: document_type.ID_CARD,
                        fileType: 'image/png',
                        fileSize: 1024,
                    },
                    88,
                    UserType.PATIENT,
                ),
            ).rejects.toThrow(ForbiddenException);
        });

        it('rejects invalid file metadata before querying the database or S3', async () => {
            await expect(
                service.requestUploadUrl(
                    {
                        documentType: document_type.ID_CARD,
                        fileType: 'application/zip',
                        fileSize: 2048,
                    },
                    42,
                ),
            ).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_FILE_TYPE,
                ),
            );

            expect(createMock).not.toHaveBeenCalled();
            expect(getUploadUrlMock).not.toHaveBeenCalled();
        });
    });

    describe('confirmFileUploaded', () => {
        const objectKey =
            'counselors/documents/ID_CARD/00000000-0000-4000-8000-000000000000.pdf';

        it('verifies existence in S3 via HeadObject and updates status to UPLOADED', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.PENDING,
                user_id: 42,
            });
            checkObjectExistsMock.mockResolvedValue(true);
            updateMock.mockResolvedValue({
                id: 7,
                status: document_status.UPLOADED,
            });

            const result = await service.confirmFileUploaded(7, 42);

            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { id: 7 },
                select: {
                    id: true,
                    document_type: true,
                    object_key: true,
                    status: true,
                    user_id: true,
                },
            });
            expect(checkObjectExistsMock).toHaveBeenCalledWith(objectKey);
            expect(updateMock).toHaveBeenCalledWith({
                where: { id: 7 },
                data: { status: document_status.UPLOADED },
                select: { id: true, status: true },
            });
            expect(result).toEqual({
                documentId: 7,
                status: document_status.UPLOADED,
            });
        });

        it('replaces previous PROFILE_PICTURE records in DB and S3 when confirming a new PROFILE_PICTURE', async () => {
            const newPicKey =
                'users/profile-pictures/00000000-0000-4000-8000-000000000002.png';
            const oldPicKey =
                'users/profile-pictures/00000000-0000-4000-8000-000000000001.jpeg';
            findUniqueMock.mockResolvedValue({
                id: 20,
                document_type: document_type.PROFILE_PICTURE,
                object_key: newPicKey,
                status: document_status.PENDING,
                user_id: 55,
            });
            checkObjectExistsMock.mockResolvedValue(true);
            findManyMock.mockResolvedValue([{ id: 10, object_key: oldPicKey }]);
            updateMock.mockResolvedValue({
                id: 20,
                status: document_status.UPLOADED,
            });
            deleteManyMock.mockResolvedValue({ count: 1 });
            deleteObjectMock.mockResolvedValue(undefined);

            const result = await service.confirmFileUploaded(20, 55);

            expect(findManyMock).toHaveBeenCalledWith({
                where: {
                    user_id: 55,
                    document_type: document_type.PROFILE_PICTURE,
                    status: document_status.UPLOADED,
                    id: { not: 20 },
                },
                select: { id: true, object_key: true },
            });
            expect(deleteManyMock).toHaveBeenCalledWith({
                where: { id: { in: [10] } },
            });
            expect(deleteObjectMock).toHaveBeenCalledWith(oldPicKey);
            expect(result).toEqual({
                documentId: 20,
                status: document_status.UPLOADED,
            });
        });

        it('returns idempotently when the document is already marked UPLOADED', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });

            const result = await service.confirmFileUploaded(7, 42);

            expect(checkObjectExistsMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
            expect(result).toEqual({
                documentId: 7,
                status: document_status.UPLOADED,
            });
        });

        it('throws NotFoundException when the document record does not exist', async () => {
            findUniqueMock.mockResolvedValue(null);

            await expect(service.confirmFileUploaded(999, 42)).rejects.toThrow(
                new NotFoundException(ERROR_MESSAGES.DOCUMENT.NOT_FOUND),
            );

            expect(checkObjectExistsMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when another counselor attempts to confirm the upload', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.PENDING,
                user_id: 42,
            });

            await expect(service.confirmFileUploaded(7, 99)).rejects.toThrow(
                ForbiddenException,
            );

            expect(checkObjectExistsMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it('throws ConflictException when the file has not been uploaded to S3 yet', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.PENDING,
                user_id: 42,
            });
            checkObjectExistsMock.mockResolvedValue(false);

            await expect(service.confirmFileUploaded(7, 42)).rejects.toThrow(
                new ConflictException(ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED),
            );

            expect(updateMock).not.toHaveBeenCalled();
        });
    });

    describe('getDownloadUrl', () => {
        const objectKey =
            'counselors/documents/ID_CARD/00000000-0000-4000-8000-000000000000.pdf';

        it('returns a presigned download URL for the owning counselor when UPLOADED', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });
            getDownloadUrlMock.mockResolvedValue('https://signed-download-url');

            const result = await service.getDownloadUrl(
                7,
                42,
                UserType.COUNSELOR,
            );

            expect(getDownloadUrlMock).toHaveBeenCalledWith(objectKey);
            expect(result).toEqual({
                documentId: 7,
                downloadUrl: 'https://signed-download-url',
            });
        });

        it('allows an INTERNAL user to get a download URL for any uploaded document', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });
            getDownloadUrlMock.mockResolvedValue('https://signed-download-url');

            const result = await service.getDownloadUrl(
                7,
                1,
                UserType.INTERNAL,
            );

            expect(getDownloadUrlMock).toHaveBeenCalledWith(objectKey);
            expect(result).toEqual({
                documentId: 7,
                downloadUrl: 'https://signed-download-url',
            });
        });

        it('allows a patient to download an approved counselor picture', async () => {
            const picKey =
                'users/profile-pictures/00000000-0000-4000-8000-000000000003.png';
            findUniqueMock.mockResolvedValue({
                id: 30,
                document_type: document_type.PROFILE_PICTURE,
                object_key: picKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });
            getDownloadUrlMock.mockResolvedValue('https://signed-pic-url');

            const result = await service.getDownloadUrl(
                30,
                99,
                UserType.PATIENT,
            );

            expect(getDownloadUrlMock).toHaveBeenCalledWith(picKey);
            expect(result).toEqual({
                documentId: 30,
                downloadUrl: 'https://signed-pic-url',
            });
        });

        it('throws NotFoundException when the document does not exist', async () => {
            findUniqueMock.mockResolvedValue(null);

            await expect(
                service.getDownloadUrl(999, 42, UserType.COUNSELOR),
            ).rejects.toThrow(
                new NotFoundException(ERROR_MESSAGES.DOCUMENT.NOT_FOUND),
            );

            expect(getDownloadUrlMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when another counselor requests the download URL', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });

            await expect(
                service.getDownloadUrl(7, 99, UserType.COUNSELOR),
            ).rejects.toThrow(ForbiddenException);

            expect(getDownloadUrlMock).not.toHaveBeenCalled();
        });

        it('throws ConflictException when the document is still PENDING (not yet uploaded)', async () => {
            findUniqueMock.mockResolvedValue({
                id: 7,
                document_type: document_type.ID_CARD,
                object_key: objectKey,
                status: document_status.PENDING,
                user_id: 42,
            });

            await expect(
                service.getDownloadUrl(7, 42, UserType.COUNSELOR),
            ).rejects.toThrow(
                new ConflictException(ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED),
            );

            expect(getDownloadUrlMock).not.toHaveBeenCalled();
        });
    });

    describe('deleteDocument', () => {
        const workspaceKey =
            'counselors/documents/THERAPY_WORKSPACE/00000000-0000-4000-8000-000000000000.pdf';

        it('deletes a THERAPY_WORKSPACE document owned by the counselor from DB and S3', async () => {
            findUniqueMock.mockResolvedValue({
                id: 12,
                document_type: document_type.THERAPY_WORKSPACE,
                object_key: workspaceKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });
            deleteMock.mockResolvedValue({ id: 12 });
            deleteObjectMock.mockResolvedValue(undefined);

            const result = await service.deleteDocument(12, 42);

            expect(deleteMock).toHaveBeenCalledWith({
                where: { id: 12 },
            });
            expect(deleteObjectMock).toHaveBeenCalledWith(workspaceKey);
            expect(result).toEqual({ documentId: 12 });
        });

        it('throws NotFoundException when the document does not exist', async () => {
            findUniqueMock.mockResolvedValue(null);

            await expect(service.deleteDocument(999, 42)).rejects.toThrow(
                new NotFoundException(ERROR_MESSAGES.DOCUMENT.NOT_FOUND),
            );

            expect(deleteMock).not.toHaveBeenCalled();
            expect(deleteObjectMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when another counselor attempts to delete the document', async () => {
            findUniqueMock.mockResolvedValue({
                id: 12,
                document_type: document_type.THERAPY_WORKSPACE,
                object_key: workspaceKey,
                status: document_status.UPLOADED,
                user_id: 42,
            });

            await expect(service.deleteDocument(12, 99)).rejects.toThrow(
                ForbiddenException,
            );

            expect(deleteMock).not.toHaveBeenCalled();
            expect(deleteObjectMock).not.toHaveBeenCalled();
        });

        it('throws BadRequestException when attempting to delete a non-THERAPY_WORKSPACE document', async () => {
            findUniqueMock.mockResolvedValue({
                id: 13,
                document_type: document_type.PROFESSIONAL_LICENCE,
                object_key:
                    'counselors/documents/PROFESSIONAL_LICENCE/00000000-0000-4000-8000-000000000000.pdf',
                status: document_status.UPLOADED,
                user_id: 42,
            });

            await expect(service.deleteDocument(13, 42)).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.DELETE_NOT_ALLOWED,
                ),
            );

            expect(deleteMock).not.toHaveBeenCalled();
            expect(deleteObjectMock).not.toHaveBeenCalled();
        });
    });

    describe('GetDocumentsQueryDto validation', () => {
        it('accepts APPROVAL docType with omitted appointmentId and skip', async () => {
            const dto = plainToInstance(GetDocumentsQueryDto, {
                docType: DocumentFilterType.APPROVAL,
            });
            const errors = await validate(dto);
            expect(errors).toHaveLength(0);
        });

        it('transforms numeric query strings for THERAPY_WORKSPACE appointmentId and skip', async () => {
            const dto = plainToInstance(GetDocumentsQueryDto, {
                docType: DocumentFilterType.THERAPY_WORKSPACE,
                appointmentId: '12',
                skip: '20',
            });
            const errors = await validate(dto);
            expect(errors).toHaveLength(0);
            expect(dto.appointmentId).toBe(12);
            expect(dto.skip).toBe(20);
        });

        it('rejects THERAPY_WORKSPACE docType when appointmentId is omitted', async () => {
            const dto = plainToInstance(GetDocumentsQueryDto, {
                docType: DocumentFilterType.THERAPY_WORKSPACE,
            });
            const errors = await validate(dto);
            expect(errors.some((e) => e.property === 'appointmentId')).toBe(
                true,
            );
        });

        it('rejects negative or non-integer skip values', async () => {
            const negativeDto = plainToInstance(GetDocumentsQueryDto, {
                docType: DocumentFilterType.APPROVAL,
                skip: '-1',
            });
            const negativeErrors = await validate(negativeDto);
            expect(negativeErrors.some((e) => e.property === 'skip')).toBe(
                true,
            );

            const floatDto = plainToInstance(GetDocumentsQueryDto, {
                docType: DocumentFilterType.APPROVAL,
                skip: '2.5',
            });
            const floatErrors = await validate(floatDto);
            expect(floatErrors.some((e) => e.property === 'skip')).toBe(true);
        });
    });

    describe('getDocuments', () => {
        const makeRow = (
            id: number,
            type: document_type,
            appointmentId: number | null,
        ) => ({
            id,
            name: type === document_type.THERAPY_WORKSPACE ? `Doc ${id}` : null,
            document_type: type,
            appointment_id: appointmentId,
        });

        it('returns up to 20 APPROVAL docs for counselor with default skip=0 and nextSkip=20 when more exist', async () => {
            const rows = Array.from(
                { length: MAX_DOCUMENTS_PAGE_SIZE + 1 },
                (_, idx) => makeRow(idx + 1, document_type.ID_CARD, null),
            );
            findManyMock.mockResolvedValue(rows);

            const result = await service.getDocuments(
                { docType: DocumentFilterType.APPROVAL },
                42,
                UserType.COUNSELOR,
            );

            expect(findManyMock).toHaveBeenCalledWith({
                where: {
                    status: document_status.UPLOADED,
                    document_type: { in: APPROVAL_DOCUMENT_TYPES },
                    counselors: { user_id: 42 },
                },
                orderBy: { id: 'asc' },
                skip: 0,
                take: MAX_DOCUMENTS_PAGE_SIZE + 1,
                select: {
                    id: true,
                    name: true,
                    document_type: true,
                    appointment_id: true,
                },
            });
            expect(result.documents).toHaveLength(MAX_DOCUMENTS_PAGE_SIZE);
            expect(result.documents[0]).toEqual({
                documentId: 1,
                name: null,
                documentType: document_type.ID_CARD,
                appointmentId: null,
            });
            expect(result.nextSkip).toBe(MAX_DOCUMENTS_PAGE_SIZE);
        });

        it('returns nextSkip=null when APPROVAL results fit within 20 items', async () => {
            findManyMock.mockResolvedValue([
                makeRow(5, document_type.PROFESSIONAL_LICENCE, null),
            ]);

            const result = await service.getDocuments(
                { docType: DocumentFilterType.APPROVAL, skip: 20 },
                42,
                UserType.COUNSELOR,
            );

            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    skip: 20,
                    take: MAX_DOCUMENTS_PAGE_SIZE + 1,
                }),
            );
            expect(result.documents).toHaveLength(1);
            expect(result.nextSkip).toBeNull();
        });

        it('throws BadRequestException when appointmentId is provided with APPROVAL docType', async () => {
            await expect(
                service.getDocuments(
                    { docType: DocumentFilterType.APPROVAL, appointmentId: 10 },
                    42,
                    UserType.COUNSELOR,
                ),
            ).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
                ),
            );

            expect(findManyMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when a patient requests APPROVAL docs', async () => {
            await expect(
                service.getDocuments(
                    { docType: DocumentFilterType.APPROVAL },
                    88,
                    UserType.PATIENT,
                ),
            ).rejects.toThrow(ForbiddenException);

            expect(findManyMock).not.toHaveBeenCalled();
        });

        it('returns uploaded PROFILE_PICTURE docs for the authenticated user', async () => {
            findManyMock.mockResolvedValue([
                makeRow(50, document_type.PROFILE_PICTURE, null),
            ]);

            const result = await service.getDocuments(
                { docType: DocumentFilterType.PROFILE_PICTURE },
                88,
                UserType.PATIENT,
            );

            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        status: document_status.UPLOADED,
                        document_type: document_type.PROFILE_PICTURE,
                        user_id: 88,
                    },
                }),
            );
            expect(result).toEqual({
                documents: [
                    {
                        documentId: 50,
                        name: null,
                        documentType: document_type.PROFILE_PICTURE,
                        appointmentId: null,
                    },
                ],
                nextSkip: null,
            });
        });

        it('returns paginated THERAPY_WORKSPACE docs for the owning counselor and calculates nextSkip from skip', async () => {
            appointmentFindUniqueMock.mockResolvedValue({
                id: 15,
                counselors: { user_id: 42 },
            });
            const rows = Array.from(
                { length: MAX_DOCUMENTS_PAGE_SIZE + 1 },
                (_, idx) =>
                    makeRow(idx + 21, document_type.THERAPY_WORKSPACE, 15),
            );
            findManyMock.mockResolvedValue(rows);

            const result = await service.getDocuments(
                {
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: 15,
                    skip: 20,
                },
                42,
                UserType.COUNSELOR,
            );

            expect(appointmentFindUniqueMock).toHaveBeenCalledWith({
                where: { id: 15 },
                select: {
                    id: true,
                    counselors: { select: { user_id: true } },
                },
            });
            expect(findManyMock).toHaveBeenCalledWith({
                where: {
                    status: document_status.UPLOADED,
                    document_type: document_type.THERAPY_WORKSPACE,
                    appointment_id: 15,
                },
                orderBy: { id: 'asc' },
                skip: 20,
                take: MAX_DOCUMENTS_PAGE_SIZE + 1,
                select: {
                    id: true,
                    name: true,
                    document_type: true,
                    appointment_id: true,
                },
            });
            expect(result.documents).toHaveLength(MAX_DOCUMENTS_PAGE_SIZE);
            expect(result.nextSkip).toBe(40);
        });

        it('returns THERAPY_WORKSPACE docs for the participating patient', async () => {
            appointmentFindUniqueMock.mockResolvedValue({
                id: 15,
                patients: { user_id: 88 },
            });
            findManyMock.mockResolvedValue([
                makeRow(3, document_type.THERAPY_WORKSPACE, 15),
            ]);

            const result = await service.getDocuments(
                {
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: 15,
                },
                88,
                UserType.PATIENT,
            );

            expect(appointmentFindUniqueMock).toHaveBeenCalledWith({
                where: { id: 15 },
                select: {
                    id: true,
                    patients: { select: { user_id: true } },
                },
            });
            expect(result).toEqual({
                documents: [
                    {
                        documentId: 3,
                        name: 'Doc 3',
                        documentType: document_type.THERAPY_WORKSPACE,
                        appointmentId: 15,
                    },
                ],
                nextSkip: null,
            });
        });

        it('throws BadRequestException when THERAPY_WORKSPACE is requested without appointmentId', async () => {
            await expect(
                service.getDocuments(
                    { docType: DocumentFilterType.THERAPY_WORKSPACE },
                    42,
                    UserType.COUNSELOR,
                ),
            ).rejects.toThrow(
                new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.APPOINTMENT_REQUIRED,
                ),
            );

            expect(appointmentFindUniqueMock).not.toHaveBeenCalled();
            expect(findManyMock).not.toHaveBeenCalled();
        });

        it('throws NotFoundException when the appointment does not exist', async () => {
            appointmentFindUniqueMock.mockResolvedValue(null);

            await expect(
                service.getDocuments(
                    {
                        docType: DocumentFilterType.THERAPY_WORKSPACE,
                        appointmentId: 999,
                    },
                    42,
                    UserType.COUNSELOR,
                ),
            ).rejects.toThrow(
                new NotFoundException(ERROR_MESSAGES.APPOINTMENT.NOT_FOUND),
            );

            expect(findManyMock).not.toHaveBeenCalled();
        });

        it('throws ForbiddenException when the user is not part of the appointment', async () => {
            appointmentFindUniqueMock.mockResolvedValue({
                id: 15,
                patients: { user_id: 88 },
            });

            await expect(
                service.getDocuments(
                    {
                        docType: DocumentFilterType.THERAPY_WORKSPACE,
                        appointmentId: 15,
                    },
                    99,
                    UserType.PATIENT,
                ),
            ).rejects.toThrow(ForbiddenException);

            expect(findManyMock).not.toHaveBeenCalled();
        });
    });
});
