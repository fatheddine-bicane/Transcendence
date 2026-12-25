import {
    HttpStatus,
    INestApplication,
    InternalServerErrorException,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { ERROR_MESSAGES } from '../src/common/constants/error-messages.js';
import {
    DocumentFilterType,
    MAX_DOCUMENT_SIZE_BYTES,
    MAX_DOCUMENTS_PAGE_SIZE,
} from '../src/docuemnts/constants/documents.constants.js';
import { DocuemntsModule } from '../src/docuemnts/docuemnts.module.js';
import {
    document_status,
    document_type,
    slot_state,
} from '../src/generated/prisma/enums.js';
import { GlobalExceptionFilterModule } from '../src/global-exception-filter/global-exception-filter.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { S3Service } from '../src/s3/s3.service.js';
import { UserType } from '../src/users/enums/user-type.enum.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

interface CreatedTestUser {
    accessToken: string;
    userId: number;
    counselorId?: number;
    patientId?: number;
}

describe('Documents (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    const mockS3Service = {
        getUploadUrl: vi.fn(
            async (
                _contentType: string,
                objectKey: string,
                _fileSize: number,
            ) => `https://mock-s3.local/upload/${objectKey}`,
        ),
        getDownloadUrl: vi.fn(
            async (objectKey: string) =>
                `https://mock-s3.local/download/${objectKey}`,
        ),
        checkObjectExists: vi.fn(async (_objectKey: string) => true),
        checkProfilePicture: vi.fn(async (_objectKey: string) => true),
        deleteObject: vi.fn(async (_objectKey: string) => undefined),
    };

    async function createTestUser(
        userType: UserType,
        email: string,
    ): Promise<CreatedTestUser> {
        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send({
                type: userType,
                ...(userType === UserType.COUNSELOR ? { gender: 'OTHER' } : {}),
                firstName: 'TestFirst',
                lastName: 'TestLast',
                email,
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const user = await prisma.users.findUnique({
            where: { email },
            include: { counselors: true, patients: true },
        });

        if (!user) {
            throw new Error(`Failed to create test user with email ${email}`);
        }

        return {
            accessToken: res.body.accessToken,
            userId: user.id,
            counselorId: user.counselors?.id,
            patientId: user.patients?.id,
        };
    }

    async function createTestAppointment(
        counselorId: number,
        patientId: number,
        offsetHours = 24,
    ): Promise<number> {
        const startTime = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
        startTime.setMinutes(0, 0, 0);
        const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);

        const slot = await prisma.slots.create({
            data: {
                start_time: startTime,
                end_time: endTime,
                slot_state: slot_state.BOOKED,
                counselor_id: counselorId,
            },
        });

        const appointment = await prisma.appointments.create({
            data: {
                slot_id: slot.id,
                counselor_id: counselorId,
                patient_id: patientId,
            },
        });

        return appointment.id;
    }

    async function seedDocument(params: {
        counselorId?: number;
        userId?: number;
        documentType: document_type;
        status?: document_status;
        name?: string | null;
        appointmentId?: number | null;
        objectKey?: string;
    }) {
        let resolvedUserId = params.userId;
        if (resolvedUserId === undefined && params.counselorId !== undefined) {
            const counselor = await prisma.counselors.findUniqueOrThrow({
                where: { id: params.counselorId },
                select: { user_id: true },
            });
            resolvedUserId = counselor.user_id;
        }
        if (resolvedUserId === undefined) {
            throw new Error('seedDocument requires userId or counselorId');
        }

        const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        return await prisma.documents.create({
            data: {
                user_id: resolvedUserId,
                counselor_id: params.counselorId ?? null,
                document_type: params.documentType,
                status: params.status ?? document_status.UPLOADED,
                name: params.name ?? null,
                appointment_id: params.appointmentId ?? null,
                object_key:
                    params.objectKey ??
                    `counselors/documents/${params.documentType}/${uniqueSuffix}.pdf`,
            },
        });
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                DocuemntsModule,
                GlobalExceptionFilterModule,
                JwtModule.register({
                    global: true,
                    secret: process.env.JWT_SECRET_KEY || 'secret-key-test',
                    signOptions: { expiresIn: '15m' },
                }),
            ],
            providers: [
                { provide: APP_GUARD, useClass: AuthenticationGuard },
                { provide: APP_GUARD, useClass: AuthorizationGuard },
            ],
        })
            .overrideProvider(S3Service)
            .useValue(mockS3Service)
            .compile();

        prisma = moduleRef.get(PrismaService);
        await seedSystemRoles(prisma);
        app = moduleRef.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        vi.clearAllMocks();
        await prisma.documents.deleteMany({});
        await prisma.appointments.deleteMany({});
        await prisma.slots.deleteMany({});
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
    });

    // =========================================================================
    // 1. END-TO-END DOCUMENTS LIFECYCLE JOURNEY
    // =========================================================================
    describe('E2E Documents Journey', () => {
        it('completes upload URL request -> S3 confirm -> download -> filtered listing -> deletion -> verification', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'doc-journey-counselor@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'doc-journey-patient@service.com',
            );
            const internal = await createTestUser(
                UserType.INTERNAL,
                'doc-journey-internal@service.com',
            );

            const appointmentId = await createTestAppointment(
                counselor.counselorId!,
                patient.patientId!,
            );

            // Step 1: Request upload URL for counselor approval document (ID_CARD)
            const idCardRes = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'application/pdf',
                    fileSize: 2048,
                })
                .expect(HttpStatus.CREATED);

            expect(idCardRes.body).toEqual({
                documentId: expect.any(Number),
                uploadUrl: expect.stringMatching(
                    /^https:\/\/mock-s3\.local\/upload\/counselors\/documents\/ID_CARD\/.+\.pdf$/,
                ),
            });
            const idCardId: number = idCardRes.body.documentId;

            // Step 2: Request upload URL for THERAPY_WORKSPACE document linked to appointment
            const workspaceRes = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: '  Session 1 Intake Notes  ',
                    appointmentId,
                    fileType: 'image/png',
                    fileSize: 4096,
                })
                .expect(HttpStatus.CREATED);

            const workspaceDocId: number = workspaceRes.body.documentId;

            // Both documents start PENDING and are excluded from listing until confirmed
            const preConfirmList = await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);
            expect(preConfirmList.body).toEqual({
                documents: [],
                nextSkip: null,
            });

            // Step 3: Confirm both uploads
            await request(app.getHttpServer())
                .post(`/documents/${idCardId}/uploaded`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({
                    documentId: idCardId,
                    status: document_status.UPLOADED,
                });

            await request(app.getHttpServer())
                .post(`/documents/${workspaceDocId}/uploaded`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({
                    documentId: workspaceDocId,
                    status: document_status.UPLOADED,
                });

            // Step 4: Internal reviewer downloads counselor approval doc; counselor downloads workspace doc
            const internalDownload = await request(app.getHttpServer())
                .get(`/documents/${idCardId}/download`)
                .set('Authorization', `Bearer ${internal.accessToken}`)
                .expect(HttpStatus.OK);
            expect(internalDownload.body).toEqual({
                documentId: idCardId,
                downloadUrl: expect.stringMatching(
                    /^https:\/\/mock-s3\.local\/download\/counselors\/documents\/ID_CARD\/.+\.pdf$/,
                ),
            });

            const counselorDownload = await request(app.getHttpServer())
                .get(`/documents/${workspaceDocId}/download`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);
            expect(counselorDownload.body.documentId).toBe(workspaceDocId);

            // Step 5: Both counselor and patient list the appointment's THERAPY_WORKSPACE docs
            const expectedWorkspaceItem = {
                documentId: workspaceDocId,
                name: 'Session 1 Intake Notes',
                documentType: document_type.THERAPY_WORKSPACE,
                appointmentId,
            };

            const patientList = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);
            expect(patientList.body).toEqual({
                documents: [expectedWorkspaceItem],
                nextSkip: null,
            });

            // Step 6: Counselor lists their APPROVAL docs (excludes workspace docs)
            const approvalList = await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);
            expect(approvalList.body).toEqual({
                documents: [
                    {
                        documentId: idCardId,
                        name: null,
                        documentType: document_type.ID_CARD,
                        appointmentId: null,
                    },
                ],
                nextSkip: null,
            });

            // Step 7: Counselor deletes workspace document; DB & S3 delete are performed
            await request(app.getHttpServer())
                .delete(`/documents/${workspaceDocId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({ documentId: workspaceDocId });

            expect(mockS3Service.deleteObject).toHaveBeenCalledTimes(1);

            const dbDeletedDoc = await prisma.documents.findUnique({
                where: { id: workspaceDocId },
            });
            expect(dbDeletedDoc).toBeNull();

            // Workspace listing is now empty
            const afterDeleteList = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);
            expect(afterDeleteList.body).toEqual({
                documents: [],
                nextSkip: null,
            });
        });
    });

    // =========================================================================
    // 2. AUTHENTICATION & AUTHORIZATION GUARDS
    // =========================================================================
    describe('Authentication and Role Guards', () => {
        it('rejects unauthenticated requests on every documents route with 401', async () => {
            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .expect(HttpStatus.UNAUTHORIZED);

            await request(app.getHttpServer())
                .post('/documents')
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'application/pdf',
                    fileSize: 100,
                })
                .expect(HttpStatus.UNAUTHORIZED);

            await request(app.getHttpServer())
                .post('/documents/1/uploaded')
                .expect(HttpStatus.UNAUTHORIZED);

            await request(app.getHttpServer())
                .get('/documents/1/download')
                .expect(HttpStatus.UNAUTHORIZED);

            await request(app.getHttpServer())
                .delete('/documents/1')
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('enforces @RequiredUserTypes across upload, confirm, download, list, and delete', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'guards-counselor@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'guards-patient@service.com',
            );
            const internal = await createTestUser(
                UserType.INTERNAL,
                'guards-internal@service.com',
            );

            const appointmentId = await createTestAppointment(
                counselor.counselorId!,
                patient.patientId!,
            );
            const doc = await seedDocument({
                counselorId: counselor.counselorId!,
                documentType: document_type.THERAPY_WORKSPACE,
                name: 'Shared Notes',
                appointmentId,
            });

            // Only COUNSELOR can upload, confirm upload, and delete
            for (const token of [patient.accessToken, internal.accessToken]) {
                await request(app.getHttpServer())
                    .post('/documents')
                    .set('Authorization', `Bearer ${token}`)
                    .send({
                        documentType: document_type.ID_CARD,
                        fileType: 'application/pdf',
                        fileSize: 1024,
                    })
                    .expect(HttpStatus.FORBIDDEN);

                await request(app.getHttpServer())
                    .post(`/documents/${doc.id}/uploaded`)
                    .set('Authorization', `Bearer ${token}`)
                    .expect(HttpStatus.FORBIDDEN);

                await request(app.getHttpServer())
                    .delete(`/documents/${doc.id}`)
                    .set('Authorization', `Bearer ${token}`)
                    .expect(HttpStatus.FORBIDDEN);
            }

            // PATIENT cannot download documents via GET /documents/:fileId/download
            await request(app.getHttpServer())
                .get(`/documents/${doc.id}/download`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // INTERNAL cannot list documents via GET /documents
            await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId,
                })
                .set('Authorization', `Bearer ${internal.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // PATIENT cannot list APPROVAL documents
            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
        });
    });

    // =========================================================================
    // 3. POST /documents (UPLOAD URL REQUEST & VALIDATION)
    // =========================================================================
    describe('POST /documents', () => {
        it('rejects THERAPY_WORKSPACE without name, whitespace-only name, or invalid MIME/size/extra fields', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'upload-val-counselor@service.com',
            );

            // Missing name on THERAPY_WORKSPACE
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.THERAPY_WORKSPACE,
                    fileType: 'application/pdf',
                    fileSize: 1024,
                })
                .expect(HttpStatus.BAD_REQUEST);

            // Whitespace-only name rejected in service
            const wsNameRes = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: '   ',
                    fileType: 'application/pdf',
                    fileSize: 1024,
                })
                .expect(HttpStatus.BAD_REQUEST);
            expect(wsNameRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.NAME_REQUIRED,
            );

            // appointmentId with approval document type rejected
            const apptRuleRes = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.BACKGROUND_CHECK,
                    appointmentId: 1,
                    fileType: 'application/pdf',
                    fileSize: 1024,
                })
                .expect(HttpStatus.BAD_REQUEST);
            expect(apptRuleRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
            );

            // Invalid fileType
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'text/plain',
                    fileSize: 1024,
                })
                .expect(HttpStatus.BAD_REQUEST);

            // fileSize === 0 and fileSize >= 50 MB
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'application/pdf',
                    fileSize: 0,
                })
                .expect(HttpStatus.BAD_REQUEST);

            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'application/pdf',
                    fileSize: MAX_DOCUMENT_SIZE_BYTES,
                })
                .expect(HttpStatus.BAD_REQUEST);

            // Non-whitelisted field
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'application/pdf',
                    fileSize: 1024,
                    extraField: 'not-allowed',
                })
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('returns 404 for nonexistent appointmentId and 403 when linking to another counselor appointment', async () => {
            const counselorA = await createTestUser(
                UserType.COUNSELOR,
                'upload-owner-a@service.com',
            );
            const counselorB = await createTestUser(
                UserType.COUNSELOR,
                'upload-owner-b@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'upload-owner-p@service.com',
            );
            const appointmentA = await createTestAppointment(
                counselorA.counselorId!,
                patient.patientId!,
            );

            // Nonexistent appointment
            const missingApptRes = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselorA.accessToken}`)
                .send({
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: 'Plan',
                    appointmentId: 999999,
                    fileType: 'application/pdf',
                    fileSize: 512,
                })
                .expect(HttpStatus.NOT_FOUND);
            expect(missingApptRes.body.detail).toBe(
                ERROR_MESSAGES.APPOINTMENT.NOT_FOUND.en,
            );

            // Appointment owned by another counselor
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${counselorB.accessToken}`)
                .send({
                    documentType: document_type.THERAPY_WORKSPACE,
                    name: 'Hijack Attempt',
                    appointmentId: appointmentA,
                    fileType: 'application/pdf',
                    fileSize: 512,
                })
                .expect(HttpStatus.FORBIDDEN);

            expect(await prisma.documents.count()).toBe(0);
        });
    });

    // =========================================================================
    // 4. POST /documents/:fileId/uploaded (CONFIRM UPLOAD)
    // =========================================================================
    describe('POST /documents/:fileId/uploaded', () => {
        it('returns 409 when file is absent in S3, succeeds idempotently when present, and enforces ownership & empty body', async () => {
            const owner = await createTestUser(
                UserType.COUNSELOR,
                'confirm-owner@service.com',
            );
            const other = await createTestUser(
                UserType.COUNSELOR,
                'confirm-other@service.com',
            );
            const pendingDoc = await seedDocument({
                counselorId: owner.counselorId!,
                documentType: document_type.PROFESSIONAL_LICENCE,
                status: document_status.PENDING,
            });

            // Non-empty body rejected
            await request(app.getHttpServer())
                .post(`/documents/${pendingDoc.id}/uploaded`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .send({ unexpected: true })
                .expect(HttpStatus.BAD_REQUEST);

            // Another counselor forbidden
            await request(app.getHttpServer())
                .post(`/documents/${pendingDoc.id}/uploaded`)
                .set('Authorization', `Bearer ${other.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Missing document -> 404
            await request(app.getHttpServer())
                .post('/documents/999999/uploaded')
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);

            // Absent in S3 -> 409 Conflict
            mockS3Service.checkObjectExists.mockResolvedValueOnce(false);
            const conflictRes = await request(app.getHttpServer())
                .post(`/documents/${pendingDoc.id}/uploaded`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.CONFLICT);
            expect(conflictRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED,
            );

            // Present in S3 -> transitions PENDING -> UPLOADED
            mockS3Service.checkObjectExists.mockResolvedValueOnce(true);
            await request(app.getHttpServer())
                .post(`/documents/${pendingDoc.id}/uploaded`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({
                    documentId: pendingDoc.id,
                    status: document_status.UPLOADED,
                });

            // Idempotent second confirmation skips S3 check
            mockS3Service.checkObjectExists.mockClear();
            await request(app.getHttpServer())
                .post(`/documents/${pendingDoc.id}/uploaded`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({
                    documentId: pendingDoc.id,
                    status: document_status.UPLOADED,
                });
            expect(mockS3Service.checkObjectExists).not.toHaveBeenCalled();
        });
    });

    // =========================================================================
    // 5. GET /documents/:fileId/download
    // =========================================================================
    describe('GET /documents/:fileId/download', () => {
        it('rejects PENDING documents (409), cross-counselor access (403), missing doc (404), and allows owner or internal', async () => {
            const owner = await createTestUser(
                UserType.COUNSELOR,
                'dl-owner@service.com',
            );
            const other = await createTestUser(
                UserType.COUNSELOR,
                'dl-other@service.com',
            );
            const internal = await createTestUser(
                UserType.INTERNAL,
                'dl-internal@service.com',
            );

            const pendingDoc = await seedDocument({
                counselorId: owner.counselorId!,
                documentType: document_type.ID_CARD,
                status: document_status.PENDING,
            });
            const uploadedDoc = await seedDocument({
                counselorId: owner.counselorId!,
                documentType: document_type.ID_CARD,
                status: document_status.UPLOADED,
            });

            // Not found
            await request(app.getHttpServer())
                .get('/documents/999999/download')
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);

            // PENDING -> 409 Conflict
            const pendingRes = await request(app.getHttpServer())
                .get(`/documents/${pendingDoc.id}/download`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.CONFLICT);
            expect(pendingRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.NOT_UPLOADED,
            );

            // Another counselor -> 403 Forbidden
            await request(app.getHttpServer())
                .get(`/documents/${uploadedDoc.id}/download`)
                .set('Authorization', `Bearer ${other.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Non-empty body -> 400
            await request(app.getHttpServer())
                .get(`/documents/${uploadedDoc.id}/download`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .send({ bad: 'body' })
                .expect(HttpStatus.BAD_REQUEST);

            // Owner & internal both succeed
            const ownerRes = await request(app.getHttpServer())
                .get(`/documents/${uploadedDoc.id}/download`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.OK);
            expect(ownerRes.body.documentId).toBe(uploadedDoc.id);

            const internalRes = await request(app.getHttpServer())
                .get(`/documents/${uploadedDoc.id}/download`)
                .set('Authorization', `Bearer ${internal.accessToken}`)
                .expect(HttpStatus.OK);
            expect(internalRes.body.documentId).toBe(uploadedDoc.id);
        });
    });

    // =========================================================================
    // 6. GET /documents (FILTERING & OFFSET PAGINATION)
    // =========================================================================
    describe('GET /documents', () => {
        it('validates query params including required appointmentId for workspace and forbidden appointmentId for approval', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'list-val-counselor@service.com',
            );

            // Missing docType
            await request(app.getHttpServer())
                .get('/documents')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);

            // THERAPY_WORKSPACE without appointmentId
            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.THERAPY_WORKSPACE })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);

            // APPROVAL with appointmentId -> 400 APPOINTMENT_NOT_ALLOWED
            const approvalWithApptRes = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.APPROVAL,
                    appointmentId: 5,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
            expect(approvalWithApptRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.APPOINTMENT_NOT_ALLOWED,
            );

            // Negative or non-integer skip
            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL, skip: -1 })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);

            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL, skip: 'abc' })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);

            // Unknown query parameter rejected
            await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.APPROVAL,
                    unknownParam: '123',
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);

            // Non-empty body rejected
            await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({ extra: 'body' })
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('paginates APPROVAL docs at max 20 items per page with nextSkip and excludes PENDING/other counselors/workspace docs', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'list-approval-c1@service.com',
            );
            const otherCounselor = await createTestUser(
                UserType.COUNSELOR,
                'list-approval-c2@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'list-approval-p@service.com',
            );
            const appointmentId = await createTestAppointment(
                counselor.counselorId!,
                patient.patientId!,
            );

            // Seed 25 UPLOADED approval docs across all 3 approval types for counselor
            const approvalTypes = [
                document_type.ID_CARD,
                document_type.PROFESSIONAL_LICENCE,
                document_type.BACKGROUND_CHECK,
            ];
            for (let i = 0; i < 25; i++) {
                await seedDocument({
                    counselorId: counselor.counselorId!,
                    documentType: approvalTypes[i % approvalTypes.length],
                    status: document_status.UPLOADED,
                });
            }

            // Noise records that MUST be excluded
            await seedDocument({
                counselorId: counselor.counselorId!,
                documentType: document_type.ID_CARD,
                status: document_status.PENDING,
            });
            await seedDocument({
                counselorId: counselor.counselorId!,
                documentType: document_type.THERAPY_WORKSPACE,
                status: document_status.UPLOADED,
                name: 'Workspace Note',
                appointmentId,
            });
            await seedDocument({
                counselorId: otherCounselor.counselorId!,
                documentType: document_type.ID_CARD,
                status: document_status.UPLOADED,
            });

            // Page 1 (skip omitted -> defaults to 0)
            const page1 = await request(app.getHttpServer())
                .get('/documents')
                .query({ docType: DocumentFilterType.APPROVAL })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(page1.body.documents).toHaveLength(MAX_DOCUMENTS_PAGE_SIZE);
            expect(page1.body.nextSkip).toBe(MAX_DOCUMENTS_PAGE_SIZE);

            // Page 2 (skip = 20 -> remaining 5 items, nextSkip = null)
            const page2 = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.APPROVAL,
                    skip: page1.body.nextSkip,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(page2.body.documents).toHaveLength(5);
            expect(page2.body.nextSkip).toBeNull();

            // Verify pages are strictly disjoint and ordered
            const page1Ids = page1.body.documents.map(
                (d: { documentId: number }) => d.documentId,
            );
            const page2Ids = page2.body.documents.map(
                (d: { documentId: number }) => d.documentId,
            );
            expect(Math.max(...page1Ids)).toBeLessThan(Math.min(...page2Ids));
        });

        it('scopes THERAPY_WORKSPACE docs to appointment participants, supports skip/take pagination, and denies non-participants', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'list-ws-c1@service.com',
            );
            const otherCounselor = await createTestUser(
                UserType.COUNSELOR,
                'list-ws-c2@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'list-ws-p1@service.com',
            );
            const otherPatient = await createTestUser(
                UserType.PATIENT,
                'list-ws-p2@service.com',
            );

            const appointment1 = await createTestAppointment(
                counselor.counselorId!,
                patient.patientId!,
                24,
            );
            const appointment2 = await createTestAppointment(
                counselor.counselorId!,
                otherPatient.patientId!,
                48,
            );

            // 21 UPLOADED docs in appointment1 -> 2 pages (20 + 1)
            for (let i = 1; i <= 21; i++) {
                await seedDocument({
                    counselorId: counselor.counselorId!,
                    documentType: document_type.THERAPY_WORKSPACE,
                    status: document_status.UPLOADED,
                    name: `Session Doc ${i}`,
                    appointmentId: appointment1,
                });
            }

            // Noise: PENDING doc in appointment1 & UPLOADED doc in appointment2
            await seedDocument({
                counselorId: counselor.counselorId!,
                documentType: document_type.THERAPY_WORKSPACE,
                status: document_status.PENDING,
                name: 'Pending Doc',
                appointmentId: appointment1,
            });
            await seedDocument({
                counselorId: counselor.counselorId!,
                documentType: document_type.THERAPY_WORKSPACE,
                status: document_status.UPLOADED,
                name: 'Other Appointment Doc',
                appointmentId: appointment2,
            });

            // Nonexistent appointment -> 404
            const notFoundRes = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: 999999,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);
            expect(notFoundRes.body.detail).toBe(
                ERROR_MESSAGES.APPOINTMENT.NOT_FOUND.en,
            );

            // Unrelated counselor & unrelated patient -> 403
            await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: appointment1,
                })
                .set('Authorization', `Bearer ${otherCounselor.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: appointment1,
                })
                .set('Authorization', `Bearer ${otherPatient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Participating patient retrieves page 1 (20 docs) and page 2 (1 doc)
            const wsPage1 = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: appointment1,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);
            expect(wsPage1.body.documents).toHaveLength(
                MAX_DOCUMENTS_PAGE_SIZE,
            );
            expect(wsPage1.body.nextSkip).toBe(20);

            const wsPage2 = await request(app.getHttpServer())
                .get('/documents')
                .query({
                    docType: DocumentFilterType.THERAPY_WORKSPACE,
                    appointmentId: appointment1,
                    skip: 20,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);
            expect(wsPage2.body.documents).toHaveLength(1);
            expect(wsPage2.body.documents[0].name).toBe('Session Doc 21');
            expect(wsPage2.body.nextSkip).toBeNull();
        });
    });

    // =========================================================================
    // 7. DELETE /documents/:fileId
    // =========================================================================
    describe('DELETE /documents/:fileId', () => {
        it('enforces ownership, rejects approval docs, validates empty body, and rolls back DB if S3 deletion fails', async () => {
            const owner = await createTestUser(
                UserType.COUNSELOR,
                'del-owner@service.com',
            );
            const other = await createTestUser(
                UserType.COUNSELOR,
                'del-other@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'del-patient@service.com',
            );
            const appointmentId = await createTestAppointment(
                owner.counselorId!,
                patient.patientId!,
            );

            const approvalDoc = await seedDocument({
                counselorId: owner.counselorId!,
                documentType: document_type.ID_CARD,
            });
            const workspaceDoc = await seedDocument({
                counselorId: owner.counselorId!,
                documentType: document_type.THERAPY_WORKSPACE,
                name: 'Removable Plan',
                appointmentId,
            });

            // Non-empty body -> 400
            await request(app.getHttpServer())
                .delete(`/documents/${workspaceDoc.id}`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .send({ reason: 'not allowed' })
                .expect(HttpStatus.BAD_REQUEST);

            // Missing doc -> 404
            await request(app.getHttpServer())
                .delete('/documents/999999')
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);

            // Another counselor -> 403
            await request(app.getHttpServer())
                .delete(`/documents/${workspaceDoc.id}`)
                .set('Authorization', `Bearer ${other.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Approval doc cannot be deleted -> 400
            const approvalDeleteRes = await request(app.getHttpServer())
                .delete(`/documents/${approvalDoc.id}`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
            expect(approvalDeleteRes.body.detail).toBe(
                ERROR_MESSAGES.DOCUMENT.DELETE_NOT_ALLOWED,
            );
            expect(mockS3Service.deleteObject).not.toHaveBeenCalled();

            // S3 error triggers transaction rollback so DB record stays intact
            mockS3Service.deleteObject.mockRejectedValueOnce(
                new InternalServerErrorException(ERROR_MESSAGES.S3.UNEXPECTED),
            );
            await request(app.getHttpServer())
                .delete(`/documents/${workspaceDoc.id}`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.INTERNAL_SERVER_ERROR);

            expect(
                await prisma.documents.findUnique({
                    where: { id: workspaceDoc.id },
                }),
            ).not.toBeNull();

            // Successful delete removes DB row and calls S3 deleteObject
            await request(app.getHttpServer())
                .delete(`/documents/${workspaceDoc.id}`)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.OK)
                .expect({ documentId: workspaceDoc.id });

            expect(mockS3Service.deleteObject).toHaveBeenCalledWith(
                workspaceDoc.object_key,
            );
            expect(
                await prisma.documents.findUnique({
                    where: { id: workspaceDoc.id },
                }),
            ).toBeNull();
        });
    });

    // =========================================================================
    // 6. PROFILE_PICTURE UPLOAD, REPLACEMENT & DOWNLOAD
    // =========================================================================
    describe('PROFILE_PICTURE flow', () => {
        it('validates, replaces and removes a patient picture without sharing it with other accounts', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'pic-patient@service.com',
            );
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'pic-counselor@service.com',
            );

            // Reject PDF for PROFILE_PICTURE
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    documentType: document_type.PROFILE_PICTURE,
                    fileType: 'application/pdf',
                    fileSize: 2048,
                })
                .expect(HttpStatus.BAD_REQUEST);

            // Reject non-PROFILE_PICTURE upload by PATIENT
            await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    documentType: document_type.ID_CARD,
                    fileType: 'image/png',
                    fileSize: 2048,
                })
                .expect(HttpStatus.FORBIDDEN);

            // Patient uploads first profile picture
            const firstUpload = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    documentType: document_type.PROFILE_PICTURE,
                    fileType: 'image/jpeg',
                    fileSize: 4096,
                })
                .expect(HttpStatus.CREATED);

            const firstDocId = firstUpload.body.documentId as number;
            const firstDoc = await prisma.documents.findUniqueOrThrow({
                where: { id: firstDocId },
            });

            mockS3Service.checkProfilePicture.mockResolvedValue(true);
            await request(app.getHttpServer())
                .post(`/documents/${firstDocId}/uploaded`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            // Patient uploads second profile picture -> replaces first on confirm
            const secondUpload = await request(app.getHttpServer())
                .post('/documents')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    documentType: document_type.PROFILE_PICTURE,
                    fileType: 'image/png',
                    fileSize: 2048,
                })
                .expect(HttpStatus.CREATED);

            const secondDocId = secondUpload.body.documentId as number;
            mockS3Service.checkProfilePicture.mockResolvedValueOnce(false);
            await request(app.getHttpServer())
                .post(`/documents/${secondDocId}/uploaded`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.CONFLICT);
            const current = await request(app.getHttpServer())
                .get('/documents?docType=PROFILE_PICTURE')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);
            expect(current.body.documents).toMatchObject([
                { documentId: firstDocId },
            ]);
            expect(mockS3Service.deleteObject).not.toHaveBeenCalled();

            await request(app.getHttpServer())
                .post(`/documents/${secondDocId}/uploaded`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(mockS3Service.deleteObject).toHaveBeenCalledWith(
                firstDoc.object_key,
            );
            expect(
                await prisma.documents.findUnique({
                    where: { id: firstDocId },
                }),
            ).toBeNull();

            // A patient's picture stays private even when another user knows its ID.
            await request(app.getHttpServer())
                .get(`/documents/${secondDocId}/download`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
            const downloadRes = await request(app.getHttpServer())
                .get(`/documents/${secondDocId}/download`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(downloadRes.body).toEqual({
                documentId: secondDocId,
                downloadUrl: expect.any(String),
            });
            await request(app.getHttpServer())
                .delete(`/documents/${secondDocId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);
        });

        it('keeps one picture when two tabs confirm different uploads at once', async () => {
            const owner = await createTestUser(
                UserType.COUNSELOR,
                'tabs@example.com',
            );
            const pictures = await Promise.all(
                ['a', 'b'].map((name) =>
                    seedDocument({
                        userId: owner.userId,
                        documentType: document_type.PROFILE_PICTURE,
                        status: document_status.PENDING,
                        objectKey: `users/profile-pictures/${name}.png`,
                    }),
                ),
            );
            await Promise.all(
                pictures.map((picture) =>
                    request(app.getHttpServer())
                        .post(`/documents/${picture.id}/uploaded`)
                        .set('Authorization', `Bearer ${owner.accessToken}`)
                        .expect(HttpStatus.OK),
                ),
            );
            const remaining = await prisma.documents.findMany({
                where: {
                    user_id: owner.userId,
                    document_type: document_type.PROFILE_PICTURE,
                },
            });
            expect(remaining).toHaveLength(1);
            expect(remaining[0].status).toBe(document_status.UPLOADED);
            expect(mockS3Service.deleteObject).toHaveBeenCalledTimes(1);
            expect(mockS3Service.deleteObject).not.toHaveBeenCalledWith(
                remaining[0].object_key,
            );
        });

        it('only shares confirmed counselor pictures with patients while the counselor is approved', async () => {
            const api = request(app.getHttpServer());
            const owner = await createTestUser(
                UserType.COUNSELOR,
                'picture-owner@example.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'viewer@example.com',
            );
            const picture = await prisma.documents.create({
                data: {
                    document_type: 'PROFILE_PICTURE',
                    object_key: 'users/profile-pictures/example.png',
                    user_id: owner.userId,
                    status: 'UPLOADED',
                },
            });
            const path = `/documents/${picture.id}`;
            const view = () =>
                api
                    .get(path + '/download')
                    .set('Authorization', `Bearer ${patient.accessToken}`);
            await view().expect(HttpStatus.FORBIDDEN);
            await prisma.counselors.update({
                where: { user_id: owner.userId },
                data: { review_status: 'APPROVED' },
            });
            await view().expect(HttpStatus.OK);
            await api
                .delete(path)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
            await api
                .delete(path)
                .set('Authorization', `Bearer ${owner.accessToken}`)
                .expect(HttpStatus.OK);
            await view().expect(HttpStatus.NOT_FOUND);
        });
    });
});
