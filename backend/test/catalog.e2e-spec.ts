import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { CatalogModule } from '../src/catalog/catalog.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { UserType } from '../src/users/enums/user-type.enum.js';

describe('Catalog (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    async function signUp(
        userType: UserType,
        email: string,
    ): Promise<{ accessToken: string }> {
        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send({
                type: userType,
                ...(userType === UserType.COUNSELOR ? { gender: 'OTHER' } : {}),
                firstName: 'Catalog',
                lastName: 'Tester',
                email,
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        return { accessToken: res.body.accessToken as string };
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                CatalogModule,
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
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
        await prisma.specialties.deleteMany({});
        await prisma.languages.deleteMany({});
        await seedSystemRoles(prisma);
    });

    it('lists specialties for patients and counselors', async () => {
        await prisma.specialties.createMany({
            data: [{ name: 'PTSD' }, { name: 'Anxiety' }],
        });

        const patient = await signUp(
            UserType.PATIENT,
            'catalog-patient-specialties@test.com',
        );
        const counselor = await signUp(
            UserType.COUNSELOR,
            'catalog-counselor-specialties@test.com',
        );

        const patientRes = await request(app.getHttpServer())
            .get('/catalog/specialties')
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);

        const counselorRes = await request(app.getHttpServer())
            .get('/catalog/specialties')
            .set('Authorization', `Bearer ${counselor.accessToken}`)
            .expect(HttpStatus.OK);

        expect(patientRes.body.specialties).toEqual([
            { id: expect.any(Number), name: 'Anxiety' },
            { id: expect.any(Number), name: 'PTSD' },
        ]);
        expect(counselorRes.body.specialties).toEqual(
            patientRes.body.specialties,
        );
    });

    it('lists languages for patients and counselors', async () => {
        await prisma.languages.createMany({
            data: [{ name: 'French' }, { name: 'Arabic' }],
        });

        const patient = await signUp(
            UserType.PATIENT,
            'catalog-patient-languages@test.com',
        );
        const counselor = await signUp(
            UserType.COUNSELOR,
            'catalog-counselor-languages@test.com',
        );

        const patientRes = await request(app.getHttpServer())
            .get('/catalog/languages')
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);

        const counselorRes = await request(app.getHttpServer())
            .get('/catalog/languages')
            .set('Authorization', `Bearer ${counselor.accessToken}`)
            .expect(HttpStatus.OK);

        expect(patientRes.body.languages).toEqual([
            { id: expect.any(Number), name: 'Arabic' },
            { id: expect.any(Number), name: 'French' },
        ]);
        expect(counselorRes.body.languages).toEqual(patientRes.body.languages);
    });

    it('rejects internal users and unauthenticated requests', async () => {
        const internal = await signUp(
            UserType.INTERNAL,
            'catalog-internal@test.com',
        );

        await request(app.getHttpServer())
            .get('/catalog/specialties')
            .set('Authorization', `Bearer ${internal.accessToken}`)
            .expect(HttpStatus.FORBIDDEN);

        await request(app.getHttpServer())
            .get('/catalog/languages')
            .expect(HttpStatus.UNAUTHORIZED);
    });
});
