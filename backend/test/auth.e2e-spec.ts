import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { hash } from 'argon2';
import { UserType } from '../src/users/enums/user-type.enum.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

describe('Auth', () => {
    let authController: INestApplication;
    let prisma: PrismaService;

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
            providers: [
                { provide: APP_GUARD, useClass: AuthenticationGuard },
                { provide: APP_GUARD, useClass: AuthorizationGuard },
            ],
        }).compile();

        prisma = moduleRef.get(PrismaService);
        await seedSystemRoles(prisma);
        authController = moduleRef.createNestApplication();
        await authController.init();
    });

    afterAll(async () => {
        await authController.close();
    });

    beforeEach(async () => {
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
            ...(userType === UserType.PATIENT ? { gender: 'OTHER' } : {}),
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

    it('rejects patient signup without gender', async () => {
        await request(authController.getHttpServer())
            .post(`/auth/sign-up/${UserType.PATIENT}`)
            .send({
                type: UserType.PATIENT,
                firstName: 'Test',
                lastName: 'Patient',
                email: 'missing-gender@example.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.BAD_REQUEST);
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
                gender: 'OTHER',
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
        const accessToken = refreshRes.body.accessToken as string;

        // Logout requires Bearer access + refresh cookie
        const logoutRes = await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${accessToken}`)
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

    it('should reject logout when access token or refreshToken cookie is missing, or body is non-empty', async () => {
        await request(authController.getHttpServer())
            .post('/auth/logout')
            .expect(HttpStatus.UNAUTHORIZED);

        const email = 'logout-reject@service.com';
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

        const accessToken = signInRes.body.accessToken as string;
        const refreshToken = (
            signInRes.headers['set-cookie'] as unknown as string[]
        )
            .find((cookie) => cookie.startsWith('refreshToken='))
            ?.split(';')[0]
            .split('=')[1];

        await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.UNAUTHORIZED);

        await request(authController.getHttpServer())
            .post('/auth/logout')
            .set('Authorization', `Bearer ${accessToken}`)
            .set('Cookie', `refreshToken=${refreshToken}`)
            .send({ unexpected: true })
            .expect(HttpStatus.BAD_REQUEST);
    });
    // -------------------------------------------------------
});
