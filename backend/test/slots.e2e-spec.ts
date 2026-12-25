import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { SlotsModule } from '../src/slots/slots.module.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { UserType } from '../src/users/enums/user-type.enum.js';
import { slot_state } from '../src/generated/prisma/enums.js';
import { ERROR_MESSAGES } from '../src/common/constants/error-messages.js';
import { GlobalExceptionFilterModule } from '../src/global-exception-filter/global-exception-filter.module.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

describe('Slots (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    // =========================================================================
    // DYNAMIC DATE UTILITIES
    // =========================================================================
    function getFutureDate(offsetHours: number): Date {
        const date = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
        date.setMinutes(0, 0, 0);
        return date;
    }

    function createTimeRange(startOffsetHours: number, durationMinutes = 60) {
        const start = getFutureDate(startOffsetHours);
        const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
        return {
            startTime: start.toISOString(),
            endTime: end.toISOString(),
        };
    }

    function createOverlappingRange(
        baseRange: { startTime: string; endTime: string },
        shiftMinutes = 30,
        durationMinutes = 60,
    ) {
        const start = new Date(
            new Date(baseRange.startTime).getTime() + shiftMinutes * 60 * 1000,
        );
        const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
        return {
            startTime: start.toISOString(),
            endTime: end.toISOString(),
        };
    }

    // Helper: Register a user and retrieve their access token and optional counselor ID
    async function createTestUser(
        userType: UserType,
        email: string,
    ): Promise<{ accessToken: string; userId: number; counselorId?: number }> {
        const payload = {
            type: userType,
            ...(userType === UserType.COUNSELOR ? { gender: 'OTHER' } : {}),
            firstName: 'TestFirst',
            lastName: 'TestLast',
            email,
            password: 'TestPassword@2026',
        };

        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send(payload)
            .expect(HttpStatus.CREATED);

        const accessToken: string = res.body.accessToken;

        const user = await prisma.users.findUnique({
            where: { email },
            include: { counselors: true },
        });

        if (!user) {
            throw new Error(`Failed to create test user with email ${email}`);
        }

        return {
            accessToken,
            userId: user.id,
            counselorId: user.counselors?.id,
        };
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                SlotsModule,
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
        }).compile();

        prisma = moduleRef.get(PrismaService);
        await seedSystemRoles(prisma);
        app = moduleRef.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        // Clean up database tables in order of relational dependencies
        await prisma.appointments.deleteMany({});
        await prisma.slots.deleteMany({});
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
    });

    // =========================================================================
    // 1. END-TO-END SLOTS JOURNEY
    // =========================================================================
    describe('E2E Slots Journey', () => {
        it('should complete the entire slot lifecycle: create -> list -> update -> delete -> verify cancellation', async () => {
            // Step 1: Counselor onboarding and authentication
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-journey@service.com',
            );
            const counselorId = counselor.counselorId!;
            const token = counselor.accessToken;

            // Step 2: Counselor creates a new available slot (counselor resolved from token)
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${token}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            expect(createRes.body).toHaveProperty('slot');
            expect(createRes.body.slot).toMatchObject({
                slotId: expect.any(Number),
                startTime: initialSlot.startTime,
                endTime: initialSlot.endTime,
            });
            const slotId: number = createRes.body.slot.slotId;

            // Step 3: Fetch active slots for this counselor
            const listRes = await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId })
                .set('Authorization', `Bearer ${token}`)
                .expect(HttpStatus.OK);

            expect(listRes.body).toHaveProperty('counselorSlots');
            expect(listRes.body.counselorSlots).toEqual([
                {
                    slotId,
                    startTime: initialSlot.startTime,
                    endTime: initialSlot.endTime,
                },
            ]);

            // Step 4: Counselor updates slot to a new non-conflicting timeframe
            const updatedSlot = createTimeRange(28, 60);

            const updateRes = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    slotId,
                    ...updatedSlot,
                })
                .expect(HttpStatus.OK);

            expect(updateRes.body.slot).toMatchObject({
                slotId,
                startTime: updatedSlot.startTime,
                endTime: updatedSlot.endTime,
            });

            // Step 5: Counselor cancels / deletes the slot
            const deleteRes = await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${token}`)
                .expect(HttpStatus.OK);

            expect(deleteRes.body).toEqual({
                slot: { slotId },
            });

            // Step 6: Verify in DB that state is CANCELED (soft delete)
            const dbSlot = await prisma.slots.findUnique({
                where: { id: slotId },
            });
            expect(dbSlot?.slot_state).toBe(slot_state.CANCELED);

            // Step 7: Verify that GET /slots excludes canceled slots
            const finalListRes = await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId })
                .set('Authorization', `Bearer ${token}`)
                .expect(HttpStatus.OK);

            expect(finalListRes.body.counselorSlots).toEqual([]);
        });
    });

    // =========================================================================
    // 2. AUTHENTICATION, RBAC GUARDS & OWNERSHIP SECURITY
    // =========================================================================
    describe('Authentication, RBAC Guards and Ownership Security', () => {
        it('should return 401 Unauthorized when Authorization header is missing', async () => {
            const timeRange = createTimeRange(24, 60);
            await request(app.getHttpServer())
                .post('/slots')
                .send(timeRange)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 Unauthorized when token is invalid or malformed', async () => {
            const timeRange = createTimeRange(24, 60);
            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', 'Bearer invalid.token.string')
                .send(timeRange)
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 403 Forbidden when a Patient attempts to POST /slots', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send(timeRange)
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should return 403 Forbidden when a Patient attempts to PUT /slots', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient2@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    slotId: 1,
                    ...timeRange,
                })
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should return 403 Forbidden when a Patient attempts to DELETE /slots/:id', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient3@service.com',
            );

            await request(app.getHttpServer())
                .delete('/slots/1')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should allow a Patient to call GET /slots (allowed for any authenticated user)', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient4@service.com',
            );

            const res = await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId: 999 })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body).toEqual({ counselorSlots: [] });
        });

        it('should return 403 Forbidden when another Counselor attempts to PUT /slots they do not own', async () => {
            const ownerCounselor = await createTestUser(
                UserType.COUNSELOR,
                'owner-put@service.com',
            );
            const otherCounselor = await createTestUser(
                UserType.COUNSELOR,
                'other-put@service.com',
            );

            const initialSlot = createTimeRange(24, 60);
            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${ownerCounselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;
            const newRange = createTimeRange(30, 60);

            await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${otherCounselor.accessToken}`)
                .send({
                    slotId,
                    ...newRange,
                })
                .expect(HttpStatus.FORBIDDEN);

            // Verify slot was NOT modified in DB
            const dbSlot = await prisma.slots.findUnique({
                where: { id: slotId },
            });
            expect(dbSlot?.start_time.toISOString()).toBe(
                initialSlot.startTime,
            );
        });

        it('should return 403 Forbidden when another Counselor attempts to DELETE /slots/:id they do not own', async () => {
            const ownerCounselor = await createTestUser(
                UserType.COUNSELOR,
                'owner-del@service.com',
            );
            const otherCounselor = await createTestUser(
                UserType.COUNSELOR,
                'other-del@service.com',
            );

            const initialSlot = createTimeRange(24, 60);
            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${ownerCounselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;

            await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${otherCounselor.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Verify slot state remained LIVE in DB
            const dbSlot = await prisma.slots.findUnique({
                where: { id: slotId },
            });
            expect(dbSlot?.slot_state).toBe(slot_state.LIVE);
        });
    });

    // =========================================================================
    // 3. POST /slots (CREATE)
    // =========================================================================
    describe('POST /slots', () => {
        it('should create a slot connected to the authenticated counselor even when users.id !== counselors.id', async () => {
            // Create a patient first so the counselor's user.id differs from counselor.id
            await createTestUser(
                UserType.PATIENT,
                'offset-patient@service.com',
            );
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-create@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            const res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(timeRange)
                .expect(HttpStatus.CREATED);

            expect(res.body.slot).toMatchObject({
                slotId: expect.any(Number),
                startTime: timeRange.startTime,
                endTime: timeRange.endTime,
            });

            // Verify relational link points to the authenticated counselor
            const dbSlot = await prisma.slots.findUnique({
                where: { id: res.body.slot.slotId },
            });
            expect(dbSlot?.counselor_id).toBe(counselor.counselorId);
        });

        it('should return 409 Conflict when slot duration is less than 1 hour', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-short@service.com',
            );
            const shortRange = createTimeRange(24, 30); // 30 minutes duration

            const res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(shortRange)
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_DURATION.en,
            );
        });

        it('should return 409 Conflict when the time range collides with an existing slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-collide@service.com',
            );
            const baseSlot = createTimeRange(24, 60);

            // Create initial slot
            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(baseSlot)
                .expect(HttpStatus.CREATED);

            // Create overlapping slot shifted by 30 minutes
            const overlappingSlot = createOverlappingRange(baseSlot, 30, 60);

            const res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(overlappingSlot)
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(ERROR_MESSAGES.SLOT.TIME_CONFLICT.en);
        });

        it('should return 409 Conflict when startTime is in the past', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-paststart@service.com',
            );
            const pastStart = new Date(Date.now() - 60 * 60 * 1000);
            const pastEnd = new Date(pastStart.getTime() + 60 * 60 * 1000);

            const res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    startTime: pastStart.toISOString(),
                    endTime: pastEnd.toISOString(),
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_START_TIME.en,
            );
        });

        it('should return 409 Conflict when startTime is less than 30 minutes in the future', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-toosoon@service.com',
            );
            const nearStart = new Date(Date.now() + 15 * 60 * 1000);
            const nearEnd = new Date(nearStart.getTime() + 60 * 60 * 1000);

            const res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    startTime: nearStart.toISOString(),
                    endTime: nearEnd.toISOString(),
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_START_TIME.en,
            );
        });

        it('should return 400 Bad Request when body has missing or invalid date fields', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-badfields@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    startTime: 'not-a-valid-date',
                    endTime: timeRange.endTime,
                })
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when client attempts to pass unexpected fields such as counselorId (StrictValidationPipe)', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-extra@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    ...timeRange,
                    counselorId: 999,
                })
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 4. PUT /slots (UPDATE)
    // =========================================================================
    describe('PUT /slots', () => {
        it('should update an existing slot successfully', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-update@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            // Create initial slot
            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;

            // Update to a new non-conflicting time slot
            const updatedSlot = createTimeRange(30, 60);
            const updateRes = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId,
                    ...updatedSlot,
                })
                .expect(HttpStatus.OK);

            expect(updateRes.body.slot).toMatchObject({
                slotId,
                startTime: updatedSlot.startTime,
                endTime: updatedSlot.endTime,
            });
        });

        it('should allow updating a slot to a timeframe overlapping its own previous timeframe', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-selfshift@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;
            const shiftedSlot = createOverlappingRange(initialSlot, 30, 60);

            const updateRes = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId,
                    ...shiftedSlot,
                })
                .expect(HttpStatus.OK);

            expect(updateRes.body.slot).toMatchObject({
                slotId,
                startTime: shiftedSlot.startTime,
                endTime: shiftedSlot.endTime,
            });
        });

        it('should return 404 Not Found when updating non-existent slotId', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updatenotfound@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: 999999,
                    ...timeRange,
                })
                .expect(HttpStatus.NOT_FOUND);

            expect(res.body.detail).toBe(ERROR_MESSAGES.DB.NOT_FOUND().en);
        });

        it('should return 409 Conflict when updating slot to a time overlapping another slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updatecollide@service.com',
            );

            // Slot A
            const slotA = createTimeRange(24, 60);
            const slotARes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slotA)
                .expect(HttpStatus.CREATED);

            // Slot B (non-overlapping initially)
            const slotB = createTimeRange(30, 60);
            await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slotB)
                .expect(HttpStatus.CREATED);

            // Try to update Slot A to overlap with Slot B
            const overlappingSlotB = createOverlappingRange(slotB, 30, 60);

            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: slotARes.body.slot.slotId,
                    ...overlappingSlotB,
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(ERROR_MESSAGES.SLOT.TIME_CONFLICT.en);
        });

        it('should return 409 Conflict when updated duration is less than 1 hour', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updateshort@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const shortSlot = createTimeRange(30, 20); // 20 minutes
            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: createRes.body.slot.slotId,
                    ...shortSlot,
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_DURATION.en,
            );
        });

        it('should return 400 Bad Request when client attempts to pass unexpected fields such as counselorId (StrictValidationPipe)', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updateextra@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: 1,
                    ...timeRange,
                    counselorId: 999,
                })
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 409 Conflict when attempting to update a CANCELED slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updatecanceled@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;

            // Cancel the slot first
            await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            // Attempt to update the canceled slot
            const updatedSlot = createTimeRange(30, 60);
            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId,
                    ...updatedSlot,
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.ALREADY_CANCELED.en,
            );

            // Verify slot remained unchanged in DB
            const dbSlot = await prisma.slots.findUnique({
                where: { id: slotId },
            });
            expect(dbSlot?.start_time.toISOString()).toBe(
                initialSlot.startTime,
            );
        });

        it('should return 409 Conflict when updated startTime is in the past', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updatepast@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const pastStart = new Date(Date.now() - 60 * 60 * 1000);
            const pastEnd = new Date(pastStart.getTime() + 60 * 60 * 1000);

            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: createRes.body.slot.slotId,
                    startTime: pastStart.toISOString(),
                    endTime: pastEnd.toISOString(),
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_START_TIME.en,
            );
        });

        it('should return 409 Conflict when updated startTime is less than 30 minutes in the future', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-updatetoosoon@service.com',
            );
            const initialSlot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(initialSlot)
                .expect(HttpStatus.CREATED);

            const nearStart = new Date(Date.now() + 15 * 60 * 1000);
            const nearEnd = new Date(nearStart.getTime() + 60 * 60 * 1000);

            const res = await request(app.getHttpServer())
                .put('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({
                    slotId: createRes.body.slot.slotId,
                    startTime: nearStart.toISOString(),
                    endTime: nearEnd.toISOString(),
                })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.INVALID_START_TIME.en,
            );
        });
    });

    // =========================================================================
    // 5. DELETE /slots/:slotId (CANCEL)
    // =========================================================================
    describe('DELETE /slots/:slotId', () => {
        it('should soft-delete (cancel) an existing slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-del@service.com',
            );
            const slot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;

            const deleteRes = await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(deleteRes.body).toEqual({
                slot: { slotId },
            });

            const dbSlot = await prisma.slots.findUnique({
                where: { id: slotId },
            });
            expect(dbSlot?.slot_state).toBe(slot_state.CANCELED);
        });

        it('should return 409 Conflict when attempting to re-cancel an already CANCELED slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-recancel@service.com',
            );
            const slot = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slot)
                .expect(HttpStatus.CREATED);

            const slotId = createRes.body.slot.slotId;

            await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            const res = await request(app.getHttpServer())
                .delete(`/slots/${slotId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.SLOT.ALREADY_CANCELED.en,
            );
        });

        it('should return 404 Not Found when deleting a non-existent slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-delnotfound@service.com',
            );

            const res = await request(app.getHttpServer())
                .delete('/slots/999999')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);

            expect(res.body.detail).toBe(ERROR_MESSAGES.DB.NOT_FOUND().en);
        });

        it('should return 400 Bad Request when slotId is not a valid integer', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-delbadid@service.com',
            );

            await request(app.getHttpServer())
                .delete('/slots/invalid-id')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when request body is not empty (EmptyBodyDto)', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-delbody@service.com',
            );

            await request(app.getHttpServer())
                .delete('/slots/1')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({ unexpected: 'body-content' })
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 6. GET /slots (LIST COUNSELOR SLOTS)
    // =========================================================================
    describe('GET /slots', () => {
        it('should return only LIVE slots for the specified counselor', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-get@service.com',
            );
            const counselorId = counselor.counselorId!;

            // Create Slot 1 (LIVE)
            const slot1 = createTimeRange(24, 60);
            const slot1Res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slot1)
                .expect(HttpStatus.CREATED);

            // Create Slot 2 (LIVE then CANCELED)
            const slot2 = createTimeRange(28, 60);
            const slot2Res = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(slot2)
                .expect(HttpStatus.CREATED);

            // Cancel Slot 2
            await request(app.getHttpServer())
                .delete(`/slots/${slot2Res.body.slot.slotId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            // Query slots
            const res = await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.counselorSlots).toHaveLength(1);
            expect(res.body.counselorSlots[0]).toMatchObject({
                slotId: slot1Res.body.slot.slotId,
                startTime: slot1.startTime,
                endTime: slot1.endTime,
            });
        });

        it('should return empty list if counselor has no slots', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-noslots@service.com',
            );

            const res = await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId: counselor.counselorId! })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.counselorSlots).toEqual([]);
        });

        it('should return 400 Bad Request when counselorId query parameter is missing', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-missingquery@service.com',
            );

            await request(app.getHttpServer())
                .get('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when counselorId query parameter is not numeric', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-nanquery@service.com',
            );

            await request(app.getHttpServer())
                .get('/slots')
                .query({ counselorId: 'abc' })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 7. GET /slots/me (LIST OWN SLOTS)
    // =========================================================================
    describe('GET /slots/me', () => {
        it('should return LIVE slots for the authenticated counselor', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-me@service.com',
            );
            const timeRange = createTimeRange(24, 60);

            const createRes = await request(app.getHttpServer())
                .post('/slots')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send(timeRange)
                .expect(HttpStatus.CREATED);

            const res = await request(app.getHttpServer())
                .get('/slots/me')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.counselorSlots).toEqual([
                {
                    slotId: createRes.body.slot.slotId,
                    startTime: timeRange.startTime,
                    endTime: timeRange.endTime,
                },
            ]);
        });

        it('should return 403 Forbidden when a Patient attempts to call GET /slots/me', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-me-slots@service.com',
            );

            await request(app.getHttpServer())
                .get('/slots/me')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
        });
    });
});
