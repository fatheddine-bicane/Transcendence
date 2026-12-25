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
import { AppointmentsModule } from '../src/appointments/appointments.module.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { UserType } from '../src/users/enums/user-type.enum.js';
import {
    appointment_state,
    slot_state,
} from '../src/generated/prisma/enums.js';
import { ERROR_MESSAGES } from '../src/common/constants/error-messages.js';
import { AppointmentAccessUserType } from '../src/appointments/enum/user-types.enum.js';
import { GlobalExceptionFilterModule } from '../src/global-exception-filter/global-exception-filter.module.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

describe('Appointments (e2e)', () => {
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

    // =========================================================================
    // TEST ENTITY FACTORIES
    // =========================================================================
    async function createTestUser(
        userType: UserType,
        email: string,
    ): Promise<{
        accessToken: string;
        userId: number;
        counselorId?: number;
        patientId?: number;
    }> {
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
            include: { counselors: true, patients: true },
        });

        if (!user) {
            throw new Error(`Failed to create test user with email ${email}`);
        }

        return {
            accessToken,
            userId: user.id,
            counselorId: user.counselors?.id,
            patientId: user.patients?.id,
        };
    }

    const basicProfile = {
        firstName: 'TestFirst',
        lastName: 'TestLast',
        profilePictureId: null,
        bio: null,
        gender: null,
        languages: [],
    };
    const appointmentProfiles = {
        patient: { ...basicProfile, primaryConcern: null },
        counselor: {
            ...basicProfile,
            title: null,
            expYears: null,
            price: null,
            specialties: [],
        },
    };

    // Helper: Provision an open LIVE slot directly in DB for a counselor
    async function createLiveSlot(
        _counselorToken: string,
        counselorId: number,
        offsetHours = 24,
    ): Promise<{ slotId: number; startTime: string; endTime: string }> {
        const timeRange = createTimeRange(offsetHours, 60);

        const slot = await prisma.slots.create({
            data: {
                start_time: timeRange.startTime,
                end_time: timeRange.endTime,
                slot_state: slot_state.LIVE,
                counselor_id: counselorId,
            },
        });

        return {
            slotId: slot.id,
            startTime: timeRange.startTime,
            endTime: timeRange.endTime,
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
                AppointmentsModule,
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

    async function clearSchedule() {
        await prisma.appointments.deleteMany({});
        await prisma.slots.deleteMany({});
    }

    afterAll(async () => {
        // The next suite may delete users while a slot still references its counselor.
        await clearSchedule();
        await app.close();
    });

    beforeEach(async () => {
        await clearSchedule();
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
    });

    // =========================================================================
    // 1. END-TO-END APPOINTMENTS JOURNEY
    // =========================================================================
    describe('E2E Appointments Journey', () => {
        it('should complete the entire appointment lifecycle: slot creation -> patient booking -> dual listing -> cancellation -> verification', async () => {
            // Step 1: Onboard a Counselor and a Patient
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'journey-counselor@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'journey-patient@service.com',
            );

            const counselorId = counselor.counselorId!;
            const patientId = patient.patientId!;

            // Step 2: Counselor publishes an available LIVE slot
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselorId,
                24,
            );

            // Step 3: Patient books an appointment for this slot (patient resolved from token)
            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            expect(bookRes.body).toHaveProperty('appointement');
            expect(bookRes.body.appointement).toMatchObject({
                appointmentId: expect.any(Number),
            });
            const appointmentId: number =
                bookRes.body.appointement.appointmentId;

            // Step 4: Verify in DB that slot transitioned to BOOKED and appointment links to token's patient
            const bookedSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(bookedSlot?.slot_state).toBe(slot_state.BOOKED);

            // Step 5: Verify booking collision (same slot cannot be booked again)
            const secondPatient = await createTestUser(
                UserType.PATIENT,
                'journey-patient2@service.com',
            );
            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${secondPatient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CONFLICT);

            // Step 6: Patient views their pending appointments via query string
            const patientAppointmentsRes = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.PATIENT,
                    userId: patientId,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(patientAppointmentsRes.body.userAppointments).toHaveLength(
                1,
            );
            expect(patientAppointmentsRes.body.userAppointments[0]).toEqual({
                ...appointmentProfiles,
                id: appointmentId,
                startTime: slot.startTime,
                endTime: slot.endTime,
                couselorId: counselorId,
                patientId,
            });

            // Step 7: Counselor views their schedule via query string and sees the appointment
            const counselorAppointmentsRes = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.COUNSELOR,
                    userId: counselorId,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(counselorAppointmentsRes.body.userAppointments).toHaveLength(
                1,
            );
            expect(counselorAppointmentsRes.body.userAppointments[0].id).toBe(
                appointmentId,
            );

            // Step 8: Patient cancels the appointment with a reason
            const deleteRes = await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ cancelingReason: 'Schedule conflict' })
                .expect(HttpStatus.OK);

            expect(deleteRes.body).toEqual({
                appointement: { appointmentId },
            });

            // Step 9: Verify appointment state in DB is CANCELED and slot returned to LIVE
            const dbAppointment = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(dbAppointment?.state).toBe(appointment_state.CANCELED);
            expect(dbAppointment?.canceling_reason).toBe('Schedule conflict');

            const restoredSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(restoredSlot?.slot_state).toBe(slot_state.LIVE);

            // Step 10: Verify canceled appointments are excluded from active list
            const finalPatientRes = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.PATIENT,
                    userId: patientId,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(finalPatientRes.body.userAppointments).toEqual([]);

            // Step 11: Verify the restored LIVE slot can be booked again by another patient
            const rebookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${secondPatient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            expect(rebookRes.body.appointement.appointmentId).not.toBe(
                appointmentId,
            );
            const rebookedSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(rebookedSlot?.slot_state).toBe(slot_state.BOOKED);
        });
    });

    // =========================================================================
    // 2. AUTHENTICATION, RBAC GUARDS & OWNERSHIP SECURITY
    // =========================================================================
    describe('Authentication, RBAC Guards and Ownership Security', () => {
        it('should return 401 Unauthorized when Authorization header is missing', async () => {
            await request(app.getHttpServer())
                .post('/appointments')
                .send({ slotId: 1 })
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 401 Unauthorized when Bearer token is invalid or malformed', async () => {
            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', 'Bearer invalid.token.payload')
                .send({ slotId: 1 })
                .expect(HttpStatus.UNAUTHORIZED);
        });

        it('should return 403 Forbidden when a Counselor attempts to book an appointment (PATIENT only)', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-attempt@service.com',
            );

            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .send({ slotId: 1 })
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should return 403 Forbidden when an Internal user attempts to delete an appointment', async () => {
            const internal = await createTestUser(
                UserType.INTERNAL,
                'internal@service.com',
            );

            await request(app.getHttpServer())
                .delete('/appointments/1')
                .set('Authorization', `Bearer ${internal.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);
        });

        it('should allow the participating Counselor to delete the appointment', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-delauth@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-delauth@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            // Patient creates appointment
            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            // Participating counselor deletes it
            await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);
        });

        it('should return 403 Forbidden when another Patient tries to delete an appointment they do not belong to', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-idor-p@service.com',
            );
            const ownerPatient = await createTestUser(
                UserType.PATIENT,
                'owner-patient@service.com',
            );
            const otherPatient = await createTestUser(
                UserType.PATIENT,
                'other-patient@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${ownerPatient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${otherPatient.accessToken}`)
                .send({ cancelingReason: 'Malicious cancel' })
                .expect(HttpStatus.FORBIDDEN);

            // Ensure appointment state was NOT modified
            const dbAppointment = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(dbAppointment?.state).toBe(appointment_state.PENDING);
        });

        it('should return 403 Forbidden when another Counselor tries to delete an appointment they do not belong to', async () => {
            const ownerCounselor = await createTestUser(
                UserType.COUNSELOR,
                'owner-counselor@service.com',
            );
            const otherCounselor = await createTestUser(
                UserType.COUNSELOR,
                'other-counselor@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-idor-c@service.com',
            );
            const slot = await createLiveSlot(
                ownerCounselor.accessToken,
                ownerCounselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${otherCounselor.accessToken}`)
                .expect(HttpStatus.FORBIDDEN);

            // Ensure appointment state was NOT modified
            const dbAppointment = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(dbAppointment?.state).toBe(appointment_state.PENDING);
        });
    });

    // =========================================================================
    // 3. POST /appointments (BOOKING)
    // =========================================================================
    describe('POST /appointments', () => {
        it('should successfully book a live slot using the authenticated patient from JWT', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-book@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-book@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            expect(res.body.appointement).toMatchObject({
                appointmentId: expect.any(Number),
            });

            // Verify patient_id & counselor_id were securely connected on the server
            const dbAppointment = await prisma.appointments.findUnique({
                where: { id: res.body.appointement.appointmentId },
            });
            expect(dbAppointment?.patient_id).toBe(patient.patientId);
            expect(dbAppointment?.counselor_id).toBe(counselor.counselorId);
        });

        it('should return 404 Not Found when slotId does not exist', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-noslot@service.com',
            );

            const res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: 999999 })
                .expect(HttpStatus.NOT_FOUND);

            expect(res.body.detail).toBe(ERROR_MESSAGES.SLOT.NOT_FOUND.en);
        });

        it('should return 409 Conflict when attempting to book a slot that is already BOOKED', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-booked@service.com',
            );
            const patient1 = await createTestUser(
                UserType.PATIENT,
                'patient1-booked@service.com',
            );
            const patient2 = await createTestUser(
                UserType.PATIENT,
                'patient2-booked@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            // First booking
            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient1.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            // Second booking on the same slot
            const res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient2.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(ERROR_MESSAGES.SLOT.NOT_AVAILABLE.en);
        });

        it('should allow only one booking when two patients concurrently attempt to book the same LIVE slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-race@service.com',
            );
            const patient1 = await createTestUser(
                UserType.PATIENT,
                'patient1-race@service.com',
            );
            const patient2 = await createTestUser(
                UserType.PATIENT,
                'patient2-race@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const [res1, res2] = await Promise.all([
                request(app.getHttpServer())
                    .post('/appointments')
                    .set('Authorization', `Bearer ${patient1.accessToken}`)
                    .send({ slotId: slot.slotId }),
                request(app.getHttpServer())
                    .post('/appointments')
                    .set('Authorization', `Bearer ${patient2.accessToken}`)
                    .send({ slotId: slot.slotId }),
            ]);

            const statuses = [res1.status, res2.status].sort();
            expect(statuses).toEqual([HttpStatus.CREATED, HttpStatus.CONFLICT]);

            const createdCount = await prisma.appointments.count({
                where: { slot_id: slot.slotId },
            });
            expect(createdCount).toBe(1);
        });

        it('should allow only one booking when two patients concurrently attempt to book the same LIVE slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-race@service.com',
            );
            const patient1 = await createTestUser(
                UserType.PATIENT,
                'patient1-race@service.com',
            );
            const patient2 = await createTestUser(
                UserType.PATIENT,
                'patient2-race@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const [res1, res2] = await Promise.all([
                request(app.getHttpServer())
                    .post('/appointments')
                    .set('Authorization', `Bearer ${patient1.accessToken}`)
                    .send({ slotId: slot.slotId }),
                request(app.getHttpServer())
                    .post('/appointments')
                    .set('Authorization', `Bearer ${patient2.accessToken}`)
                    .send({ slotId: slot.slotId }),
            ]);

            const statuses = [res1.status, res2.status].sort();
            expect(statuses).toEqual([HttpStatus.CREATED, HttpStatus.CONFLICT]);

            const createdCount = await prisma.appointments.count({
                where: { slot_id: slot.slotId },
            });
            expect(createdCount).toBe(1);
        });

        it('should return 409 Conflict when attempting to book a CANCELED slot', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-cancelslot@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-cancelslot@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            // Cancel the slot
            await prisma.slots.update({
                where: { id: slot.slotId },
                data: { slot_state: slot_state.CANCELED },
            });

            // Attempt to book canceled slot
            const res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(ERROR_MESSAGES.SLOT.NOT_AVAILABLE.en);
        });

        it('should return 400 Bad Request when payload is missing slotId', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-missing@service.com',
            );

            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({})
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when client attempts to pass unexpected fields such as patientId (StrictValidationPipe)', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-strict@service.com',
            );

            await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({
                    slotId: 1,
                    patientId: 999,
                })
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 4. DELETE /appointments/:appointmentId (CANCEL)
    // =========================================================================
    describe('DELETE /appointments/:appointmentId', () => {
        it('should cancel an appointment with a canceling reason', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-cancelr@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-cancelr@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            const res = await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ cancelingReason: 'Personal emergency' })
                .expect(HttpStatus.OK);

            expect(res.body).toEqual({
                appointement: { appointmentId },
            });

            const updated = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(updated?.state).toBe(appointment_state.CANCELED);
            expect(updated?.canceling_reason).toBe('Personal emergency');
        });

        it('should cancel an appointment without providing a canceling reason', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-cancelnr@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-cancelnr@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            const res = await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({})
                .expect(HttpStatus.OK);

            expect(res.body).toEqual({
                appointement: { appointmentId },
            });

            const updated = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(updated?.state).toBe(appointment_state.CANCELED);
            expect(updated?.canceling_reason).toBeNull();

            const restoredSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(restoredSlot?.slot_state).toBe(slot_state.LIVE);
        });

        it('should cancel an appointment when no request body is sent at all', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-cancelnobody@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-cancelnobody@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            const res = await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body).toEqual({
                appointement: { appointmentId },
            });

            const updated = await prisma.appointments.findUnique({
                where: { id: appointmentId },
            });
            expect(updated?.state).toBe(appointment_state.CANCELED);
            expect(updated?.canceling_reason).toBeNull();

            const restoredSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(restoredSlot?.slot_state).toBe(slot_state.LIVE);
        });

        it('should restore the slot to LIVE and allow another patient to book it after cancellation', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-rebook@service.com',
            );
            const patient1 = await createTestUser(
                UserType.PATIENT,
                'patient1-rebook@service.com',
            );
            const patient2 = await createTestUser(
                UserType.PATIENT,
                'patient2-rebook@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            // Patient 1 books then cancels
            const firstBookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient1.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            await request(app.getHttpServer())
                .delete(
                    `/appointments/${firstBookRes.body.appointement.appointmentId}`,
                )
                .set('Authorization', `Bearer ${patient1.accessToken}`)
                .expect(HttpStatus.OK);

            // Patient 2 can now book the restored LIVE slot
            const secondBookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient2.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            expect(secondBookRes.body.appointement.appointmentId).not.toBe(
                firstBookRes.body.appointement.appointmentId,
            );

            const dbSlot = await prisma.slots.findUnique({
                where: { id: slot.slotId },
            });
            expect(dbSlot?.slot_state).toBe(slot_state.BOOKED);
        });

        it('should return 409 Conflict when attempting to re-cancel an already CANCELED appointment', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-recancel@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-recancel@service.com',
            );
            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const appointmentId = bookRes.body.appointement.appointmentId;

            await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            const res = await request(app.getHttpServer())
                .delete(`/appointments/${appointmentId}`)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.CONFLICT);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.APPOINTMENT.ALREADY_CANCELED.en,
            );
        });

        it('should return 404 Not Found when canceling a non-existent appointment', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-cancel404@service.com',
            );

            const res = await request(app.getHttpServer())
                .delete('/appointments/999999')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({})
                .expect(HttpStatus.NOT_FOUND);

            expect(res.body.detail).toBe(
                ERROR_MESSAGES.APPOINTMENT.NOT_FOUND.en,
            );
        });

        it('should return 400 Bad Request when appointmentId is not numeric', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-badid@service.com',
            );

            await request(app.getHttpServer())
                .delete('/appointments/invalid-id')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when cancelingReason exceeds 200 characters', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-longreason@service.com',
            );

            await request(app.getHttpServer())
                .delete('/appointments/1')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ cancelingReason: 'A'.repeat(201) })
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when unrecognized body parameters are provided', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-extrafield@service.com',
            );

            await request(app.getHttpServer())
                .delete('/appointments/1')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ extra: 'field' })
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 5. GET /appointments (LIST USER APPOINTMENTS VIA QUERY STRING)
    // =========================================================================
    describe('GET /appointments', () => {
        it('should return only PENDING appointments for a Patient', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-getp@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-getp@service.com',
            );

            const slot1 = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );
            const slot2 = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                28,
            );

            // Book Appointment 1 (remains PENDING)
            const appt1Res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot1.slotId })
                .expect(HttpStatus.CREATED);

            // Book Appointment 2 (will be CANCELED)
            const appt2Res = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot2.slotId })
                .expect(HttpStatus.CREATED);

            // Cancel Appointment 2
            await request(app.getHttpServer())
                .delete(
                    `/appointments/${appt2Res.body.appointement.appointmentId}`,
                )
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            // Query Patient appointments via query string
            const res = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.PATIENT,
                    userId: patient.patientId!,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.userAppointments).toHaveLength(1);
            expect(res.body.userAppointments[0]).toEqual({
                ...appointmentProfiles,
                id: appt1Res.body.appointement.appointmentId,
                startTime: slot1.startTime,
                endTime: slot1.endTime,
                couselorId: counselor.counselorId!,
                patientId: patient.patientId!,
            });
        });

        it('should return only PENDING appointments for a Counselor', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-getc@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-getc@service.com',
            );

            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const res = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.COUNSELOR,
                    userId: counselor.counselorId!,
                })
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.userAppointments).toHaveLength(1);
            expect(res.body.userAppointments[0].id).toBe(
                bookRes.body.appointement.appointmentId,
            );
        });

        it('should return an empty array if the user has no pending appointments', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-empty@service.com',
            );

            const res = await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.PATIENT,
                    userId: patient.patientId!,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.userAppointments).toEqual([]);
        });

        it('should return 400 Bad Request when userType query parameter is missing', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-missingtype@service.com',
            );

            await request(app.getHttpServer())
                .get('/appointments')
                .query({ userId: patient.patientId! })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when userType query parameter is not a valid enum value', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-invalidtype@service.com',
            );

            await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: 'INVALID_ROLE',
                    userId: patient.patientId!,
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when userId query parameter is missing', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-missingid@service.com',
            );

            await request(app.getHttpServer())
                .get('/appointments')
                .query({ userType: AppointmentAccessUserType.PATIENT })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });

        it('should return 400 Bad Request when userId query parameter is not numeric', async () => {
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-badparamid@service.com',
            );

            await request(app.getHttpServer())
                .get('/appointments')
                .query({
                    userType: AppointmentAccessUserType.PATIENT,
                    userId: 'not-a-number',
                })
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.BAD_REQUEST);
        });
    });

    // =========================================================================
    // 6. GET /appointments/me
    // =========================================================================
    describe('GET /appointments/me', () => {
        it('should return PENDING appointments for the authenticated counselor', async () => {
            const counselor = await createTestUser(
                UserType.COUNSELOR,
                'counselor-me-appts@service.com',
            );
            const patient = await createTestUser(
                UserType.PATIENT,
                'patient-me-appts@service.com',
            );

            const slot = await createLiveSlot(
                counselor.accessToken,
                counselor.counselorId!,
                24,
            );

            const bookRes = await request(app.getHttpServer())
                .post('/appointments')
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .send({ slotId: slot.slotId })
                .expect(HttpStatus.CREATED);

            const res = await request(app.getHttpServer())
                .get('/appointments/me')
                .set('Authorization', `Bearer ${counselor.accessToken}`)
                .expect(HttpStatus.OK);

            expect(res.body.userAppointments).toEqual([
                {
                    ...appointmentProfiles,
                    id: bookRes.body.appointement.appointmentId,
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                    couselorId: counselor.counselorId!,
                    patientId: patient.patientId!,
                },
            ]);
        });
    });
});
