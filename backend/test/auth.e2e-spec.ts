import { Controller, Get, HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import { RequiredUserTypes } from '../src/auth/decorators/auth.decorator.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hash } from 'argon2';
import { UserType } from '../src/users/enums/user-type.enum.js';
import { MailService } from '../src/mail/mail.service.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

@Controller('probe')
@RequiredUserTypes()
class EmailGateProbeController {
    @Get()
    probe() {
        return { ok: true };
    }
}

describe('Auth', () => {
    let authController: INestApplication;
    let prisma: PrismaService;

    const sendConfirmEmail = vi.fn().mockResolvedValue(undefined);
    const sendPasswordResetEmail = vi.fn().mockResolvedValue(undefined);
    const buildWebMailLink = vi
        .fn()
        .mockImplementation(
            (_locale: string, _path: string, token: string) =>
                `http://localhost:3001/en/confirm-email?token=${token}`,
        );

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                JwtModule.register({
                    global: true,
                    secret: process.env.JWT_SECRET_KEY || 'secret-key-test',
                    signOptions: { expiresIn: '15m' },
                }),
            ],
            controllers: [EmailGateProbeController],
            providers: [
                { provide: APP_GUARD, useClass: AuthenticationGuard },
                { provide: APP_GUARD, useClass: AuthorizationGuard },
            ],
        })
            .overrideProvider(MailService)
            .useValue({
                sendConfirmEmail,
                sendPasswordResetEmail,
                buildWebMailLink,
            })
            .compile();

        prisma = moduleRef.get(PrismaService);
        await seedSystemRoles(prisma);
        authController = moduleRef.createNestApplication();
        await authController.init();
    });

    afterAll(async () => {
        await authController.close();
    });

    beforeEach(async () => {
        sendConfirmEmail.mockClear();
        sendPasswordResetEmail.mockClear();
        buildWebMailLink.mockClear();
        await prisma.mail_tokens.deleteMany({});
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
    });

    // TEST: /auth/sign-in
    // -------------------------------------------------------
    async function signIn(obj: any) {
        const email = 'test-email@service.com';
        const plainPassword = 'Testing@2026';
        const hashedPassword = await hash(plainPassword);

        await prisma.users.create({
            data: {
                first_name: 'testFirstName',
                last_name: 'testLastName',
                email,
                hashed_password: hashedPassword,
                ...obj,
            },
        });

        const response = await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({ email, password: plainPassword })
            .expect(HttpStatus.OK);

        const cookies = response.headers['set-cookie'];
        expect(cookies).toBeDefined();
        expect(cookies[0]).toContain('refreshToken=');
        expect(cookies[0]).toContain('HttpOnly');
        expect(cookies[0]).toContain('Path=/auth');

        expect(response.body).toEqual({
            accessToken: expect.any(String),
        });
    }

    it('should successfully sign in an internal user', async () => {
        await signIn({ internals: { create: {} } });
    });

    it('should successfully sign in a counselor user', async () => {
        await signIn({ counselors: { create: {} } });
    });

    it('should successfully sign in a patient user', async () => {
        await signIn({ patients: { create: {} } });
    });
    // -------------------------------------------------------

    // TEST: /auth/sign-up/:user_type
    // -------------------------------------------------------
    async function signUp(userType: UserType) {
        const requestPayload = {
            type: userType,
            firstName: 'testFirstName',
            lastName: 'testLastName',
            email: 'test-email@service.com',
            password: 'TestPassword@2026',
        };

        const response = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send(requestPayload)
            .expect(HttpStatus.CREATED);

        const cookies = response.headers['set-cookie'];
        expect(cookies).toBeDefined();
        expect(cookies[0]).toContain('refreshToken=');
        expect(cookies[0]).toContain('HttpOnly');
        expect(cookies[0]).toContain('Path=/auth');

        expect(response.body).toEqual({
            accessToken: expect.any(String),
        });

        const user = await prisma.users.findUnique({
            where: { email: requestPayload.email },
            select: {
                user_roles: {
                    select: { roles: { select: { name: true } } },
                },
            },
        });
        expect(user?.user_roles?.roles.name).toBe(
            userType === UserType.INTERNAL ? 'staff' : userType,
        );
    }

    it('should successfully sign up an internal user', async () => {
        await signUp(UserType.INTERNAL);
    });

    it('should successfully sign up a counselor user', async () => {
        await signUp(UserType.COUNSELOR);
    });

    it('should successfully sign up a patient user', async () => {
        await signUp(UserType.PATIENT);
    });

    // -------------------------------------------------------

    // TEST: /auth/me
    // -------------------------------------------------------
    it('should return the authenticated user role and permissions', async () => {
        const email = 'me-user@service.com';
        const password = 'TestPassword@2026';

        const signUpResponse = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Me',
                lastName: 'User',
                email,
                password,
            })
            .expect(HttpStatus.CREATED);

        const response = await request(authController.getHttpServer())
            .get('/auth/me')
            .set('Authorization', `Bearer ${signUpResponse.body.accessToken}`)
            .expect(HttpStatus.OK);

        expect(response.body).toEqual({
            id: expect.any(Number),
            userType: UserType.PATIENT,
            role: 'patient',
            permissions: expect.arrayContaining(['slots:read']),
            emailVerified: false,
        });
    });

    // TEST: /auth/refresh
    // -------------------------------------------------------
    it('should successfully create a new access refresh pair of tokens', async () => {
        const email = 'test-email@service.com';
        const plainPassword = 'Testing@2026';
        const hashedPassword = await hash(plainPassword);

        // create the user
        await prisma.users.create({
            data: {
                first_name: 'testFirstName',
                last_name: 'testLastName',
                email,
                hashed_password: hashedPassword,
                patients: { create: {} },
            },
        });

        // singIn and get the refresh token
        const { headers } = await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({ email, password: plainPassword });
        let signInCookies = headers['set-cookie'] as any as string[];
        let refreshToken = signInCookies
            .find((cookie) => cookie.startsWith('refreshToken='))
            ?.split(';')[0]
            .split('=')[1];

        // act and assert the refresh endpoint
        const response = await request(authController.getHttpServer())
            .post('/auth/refresh')
            .set('Cookie', `refreshToken=${refreshToken}`)
            .expect(HttpStatus.OK);

        const cookies = response.headers['set-cookie'];
        expect(cookies).toBeDefined();
        expect(cookies[0]).toContain('refreshToken=');
        expect(cookies[0]).toContain('HttpOnly');
        expect(cookies[0]).toContain('Path=/auth');

        expect(response.body).toEqual({
            accessToken: expect.any(String),
        });
    });
    // -------------------------------------------------------

    // TEST: /auth/logout
    // -------------------------------------------------------
    it('should revoke the refresh token family, clear the cookie, and block subsequent refreshes on logout', async () => {
        const email = 'logout-email@service.com';
        const plainPassword = 'Testing@2026';
        const hashedPassword = await hash(plainPassword);

        await prisma.users.create({
            data: {
                first_name: 'testFirstName',
                last_name: 'testLastName',
                email,
                hashed_password: hashedPassword,
                patients: { create: {} },
            },
        });

        const signInRes = await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({ email, password: plainPassword })
            .expect(HttpStatus.OK);

        const signInCookies = signInRes.headers[
            'set-cookie'
        ] as unknown as string[];
        expect(signInCookies[0]).toContain('Path=/auth');
        const initialRefreshToken = signInCookies
            .find((cookie) => cookie.startsWith('refreshToken='))
            ?.split(';')[0]
            .split('=')[1];

        // Rotate once so the family contains multiple records (USED + ACTIVE)
        const refreshRes = await request(authController.getHttpServer())
            .post('/auth/refresh')
            .set('Cookie', `refreshToken=${initialRefreshToken}`)
            .expect(HttpStatus.OK);

        const refreshedCookies = refreshRes.headers[
            'set-cookie'
        ] as unknown as string[];
        const latestRefreshToken = refreshedCookies
            .find((cookie) => cookie.startsWith('refreshToken='))
            ?.split(';')[0]
            .split('=')[1];

        // Logout with the latest refresh token
        const logoutRes = await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${signInRes.body.accessToken}`)
            .set('Cookie', `refreshToken=${latestRefreshToken}`)
            .expect(HttpStatus.NO_CONTENT);

        const clearedCookies = logoutRes.headers[
            'set-cookie'
        ] as unknown as string[];
        expect(clearedCookies).toBeDefined();
        expect(clearedCookies[0]).toContain('refreshToken=;');
        expect(clearedCookies[0]).toContain('Path=/auth');

        const familyTokens = await prisma.refresh_tokens.findMany();
        expect(familyTokens).toHaveLength(2);
        expect(familyTokens.every((t) => t.status === 'REVOKED')).toBe(true);

        // Subsequent refresh with the revoked token fails with 401
        await request(authController.getHttpServer())
            .post('/auth/refresh')
            .set('Cookie', `refreshToken=${latestRefreshToken}`)
            .expect(HttpStatus.UNAUTHORIZED);
    });

    it('should reject logout when refreshToken cookie is missing or body is non-empty', async () => {
        const email = 'logout-validation@service.com';
        const plainPassword = 'Testing@2026';
        const hashedPassword = await hash(plainPassword);

        await prisma.users.create({
            data: {
                first_name: 'testFirstName',
                last_name: 'testLastName',
                email,
                hashed_password: hashedPassword,
                patients: { create: {} },
            },
        });

        const signInRes = await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({ email, password: plainPassword })
            .expect(HttpStatus.OK);

        await request(authController.getHttpServer())
            .post('/auth/logout')
            .expect(HttpStatus.UNAUTHORIZED);

        await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${signInRes.body.accessToken}`)
            .expect(HttpStatus.UNAUTHORIZED);

        await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${signInRes.body.accessToken}`)
            .send({ unexpected: true })
            .expect(HttpStatus.BAD_REQUEST);
    });
    // -------------------------------------------------------

    // TEST: email confirmation and password reset mail flows
    // -------------------------------------------------------
    function confirmTokenFromLastSignup(): string {
        const call = buildWebMailLink.mock.calls.find(
            ([, path]) => path === 'confirm-email',
        );
        expect(call).toBeDefined();
        return call![2] as string;
    }

    it('sends confirmation mail on patient signup and leaves email unverified', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Pat',
                lastName: 'User',
                email: 'confirm-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        expect(sendConfirmEmail).toHaveBeenCalledTimes(1);

        const row = await prisma.users.findUnique({
            where: { email: 'confirm-patient@test.com' },
            select: { email_verified_at: true },
        });
        expect(row?.email_verified_at).toBeNull();
    });

    it('does not send confirmation mail on internal signup', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.INTERNAL}`)
            .send({
                type: UserType.INTERNAL,
                firstName: 'Internal',
                lastName: 'User',
                email: 'confirm-internal@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        expect(sendConfirmEmail).not.toHaveBeenCalled();
    });

    it('confirms email with a valid mail token', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.COUNSELOR}`)
            .send({
                type: UserType.COUNSELOR,
                firstName: 'Counselor',
                lastName: 'User',
                email: 'confirm-counselor@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const token = confirmTokenFromLastSignup();

        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token })
            .expect(HttpStatus.NO_CONTENT);

        const row = await prisma.users.findUnique({
            where: { email: 'confirm-counselor@test.com' },
            select: { email_verified_at: true },
        });
        expect(row?.email_verified_at).toEqual(expect.any(Date));
    });

    it('resends confirmation for an authenticated unverified patient', async () => {
        const signUpRes = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Resend',
                lastName: 'User',
                email: 'resend-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        sendConfirmEmail.mockClear();
        buildWebMailLink.mockClear();

        await prisma.mail_tokens.updateMany({
            where: { purpose: 'confirm_email' },
            data: { created_at: new Date(Date.now() - 61_000) },
        });

        await request(authController.getHttpServer())
            .post('/auth/resend-confirmation')
            .set('Authorization', `Bearer ${signUpRes.body.accessToken}`)
            .expect(HttpStatus.NO_CONTENT);

        expect(sendConfirmEmail).toHaveBeenCalledTimes(1);
    });

    it('forgot-password always returns 204 and emails only patients and counselors', async () => {
        const { hash } = await import('argon2');
        await prisma.users.create({
            data: {
                first_name: 'Internal',
                last_name: 'Staff',
                email: 'forgot-internal@test.com',
                hashed_password: await hash('TestPassword@2026'),
                email_verified_at: new Date(),
                internals: { create: {} },
            },
        });

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'forgot-internal@test.com' })
            .expect(HttpStatus.NO_CONTENT);
        expect(sendPasswordResetEmail).not.toHaveBeenCalled();

        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Forgot',
                lastName: 'User',
                email: 'forgot-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        sendPasswordResetEmail.mockClear();
        buildWebMailLink.mockImplementation(
            (_locale: string, _path: string, token: string) =>
                `http://localhost:3001/en/reset-password?token=${token}`,
        );

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'forgot-patient@test.com', locale: 'en' })
            .expect(HttpStatus.NO_CONTENT);

        expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'unknown@test.com' })
            .expect(HttpStatus.NO_CONTENT);
    });

    it('resets password with a valid reset token', async () => {
        const signUpRes = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Reset',
                lastName: 'User',
                email: 'reset-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const signUpCookies = signUpRes.headers[
            'set-cookie'
        ] as unknown as string[];
        const preResetRefreshToken = signUpCookies
            .find((cookie) => cookie.startsWith('refreshToken='))
            ?.split(';')[0]
            .split('=')[1];

        buildWebMailLink.mockImplementation(
            (_locale: string, _path: string, token: string) =>
                `http://localhost:3001/en/reset-password?token=${token}`,
        );

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'reset-patient@test.com' })
            .expect(HttpStatus.NO_CONTENT);

        const resetCall = buildWebMailLink.mock.calls.find(
            ([, path]) => path === 'reset-password',
        );
        const token = resetCall![2] as string;

        await request(authController.getHttpServer())
            .post('/auth/reset-password')
            .send({ token, newPassword: 'NewPassword@2026' })
            .expect(HttpStatus.NO_CONTENT);

        await request(authController.getHttpServer())
            .post('/auth/refresh')
            .set('Cookie', `refreshToken=${preResetRefreshToken}`)
            .expect(HttpStatus.UNAUTHORIZED);

        const user = await prisma.users.findUniqueOrThrow({
            where: { email: 'reset-patient@test.com' },
            select: { id: true },
        });
        const revoked = await prisma.refresh_tokens.findMany({
            where: { user_id: user.id },
        });
        expect(revoked.length).toBeGreaterThan(0);
        expect(revoked.every((row) => row.status === 'REVOKED')).toBe(true);

        await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'reset-patient@test.com',
                password: 'NewPassword@2026',
            })
            .expect(HttpStatus.OK);
    });

    it('rejects confirm and reset with invalid tokens', async () => {
        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token: 'not-a-real-token' })
            .expect(HttpStatus.BAD_REQUEST);

        await request(authController.getHttpServer())
            .post('/auth/reset-password')
            .send({
                token: 'not-a-real-token',
                newPassword: 'NewPassword@2026',
            })
            .expect(HttpStatus.BAD_REQUEST);
    });

    it('keeps me available and blocks other routes until the email is confirmed', async () => {
        const signUpRes = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Gated',
                lastName: 'User',
                email: 'gated-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const accessToken = signUpRes.body.accessToken as string;

        const me = await request(authController.getHttpServer())
            .get('/auth/me')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);
        expect(me.body.emailVerified).toBe(false);

        await request(authController.getHttpServer())
            .get('/probe')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.FORBIDDEN);

        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token: confirmTokenFromLastSignup() })
            .expect(HttpStatus.NO_CONTENT);

        const confirmed = await request(authController.getHttpServer())
            .get('/auth/me')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);
        expect(confirmed.body.emailVerified).toBe(true);

        await request(authController.getHttpServer())
            .get('/probe')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK)
            .expect({ ok: true });
    });

    it('does not send another confirmation email during the resend cooldown', async () => {
        const signUpRes = await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Cooldown',
                lastName: 'User',
                email: 'cooldown-patient@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        expect(sendConfirmEmail).toHaveBeenCalledTimes(1);

        await request(authController.getHttpServer())
            .post('/auth/resend-confirmation')
            .set('Authorization', `Bearer ${signUpRes.body.accessToken}`)
            .expect(HttpStatus.NO_CONTENT);

        expect(sendConfirmEmail).toHaveBeenCalledTimes(1);
        expect(await prisma.mail_tokens.count()).toBe(1);
    });

    it('treats a second confirm of an already-verified account as success', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Reuse',
                lastName: 'User',
                email: 'reuse-confirm@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const token = confirmTokenFromLastSignup();

        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token })
            .expect(HttpStatus.NO_CONTENT);

        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token })
            .expect(HttpStatus.NO_CONTENT);
    });

    it('rejects an expired confirmation token for an unverified account', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.COUNSELOR}`)
            .send({
                type: UserType.COUNSELOR,
                firstName: 'Expired',
                lastName: 'User',
                email: 'expired-confirm@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const expiredToken = confirmTokenFromLastSignup();
        await prisma.mail_tokens.updateMany({
            where: { used_at: null },
            data: { expires_at: new Date(Date.now() - 1000) },
        });

        await request(authController.getHttpServer())
            .post('/auth/confirm-email')
            .send({ token: expiredToken })
            .expect(HttpStatus.BAD_REQUEST);

        const row = await prisma.users.findUnique({
            where: { email: 'expired-confirm@test.com' },
            select: { email_verified_at: true },
        });
        expect(row?.email_verified_at).toBeNull();
    });

    it('resets a counselor password and rejects a reused or expired reset token', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.COUNSELOR}`)
            .send({
                type: UserType.COUNSELOR,
                firstName: 'Reset',
                lastName: 'Counselor',
                email: 'reset-counselor@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        buildWebMailLink.mockImplementation(
            (_locale: string, _path: string, token: string) =>
                `http://localhost:3001/en/reset-password?token=${token}`,
        );

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'reset-counselor@test.com', locale: 'fr' })
            .expect(HttpStatus.NO_CONTENT);

        const token = buildWebMailLink.mock.calls.find(
            ([, path]) => path === 'reset-password',
        )![2] as string;

        await request(authController.getHttpServer())
            .post('/auth/reset-password')
            .send({ token, newPassword: 'NewPassword@2026' })
            .expect(HttpStatus.NO_CONTENT);

        await request(authController.getHttpServer())
            .post('/auth/reset-password')
            .send({ token, newPassword: 'NewerPassword@2026' })
            .expect(HttpStatus.BAD_REQUEST);

        await request(authController.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'reset-counselor@test.com',
                password: 'NewPassword@2026',
            })
            .expect(HttpStatus.OK);

        await request(authController.getHttpServer())
            .post('/auth/forgot-password')
            .send({ email: 'reset-counselor@test.com' })
            .expect(HttpStatus.NO_CONTENT);

        const expiredToken = buildWebMailLink.mock.calls.findLast(
            ([, path]) => path === 'reset-password',
        )![2] as string;
        await prisma.mail_tokens.updateMany({
            where: { used_at: null, purpose: 'reset_password' },
            data: { expires_at: new Date(Date.now() - 1000) },
        });

        await request(authController.getHttpServer())
            .post('/auth/reset-password')
            .send({ token: expiredToken, newPassword: 'ExpiredPassword@2026' })
            .expect(HttpStatus.BAD_REQUEST);
    });
    // -------------------------------------------------------
});
