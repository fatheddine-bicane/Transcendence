import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { GlobalExceptionFilterModule } from '../src/global-exception-filter/global-exception-filter.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProfilesModule } from '../src/profiles/profiles.module.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { RolesModule } from '../src/roles/roles.module.js';
import { UserType } from '../src/users/enums/user-type.enum.js';

describe('My profile (e2e)', () => {
    const path = '/profiles/me';
    let app: INestApplication;
    let prisma: PrismaService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                JwtModule.register({ global: true, secret: randomUUID() }),
                RedisModule,
                RolesModule,
                ProfilesModule,
                GlobalExceptionFilterModule,
            ],
            providers: [
                { provide: APP_GUARD, useClass: AuthenticationGuard },
                { provide: APP_GUARD, useClass: AuthorizationGuard },
            ],
        }).compile();
        prisma = moduleRef.get(PrismaService);
        app = moduleRef.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    async function account(userType: UserType) {
        const email = `profile-${randomUUID()}@example.com`;
        const { id } = await prisma.users.create({
            data: {
                email,
                first_name: 'Sam',
                last_name: 'Stone',
                [`${userType}s`]: { create: {} },
            },
            select: { id: true },
        });
        const token = app.get(JwtService).sign({
            sub: String(id),
            user_type: userType,
        });
        return { id, email, headers: { Authorization: `Bearer ${token}` } };
    }

    it('requires authentication for all operations', async () => {
        for (const method of ['get', 'post', 'patch'] as const) {
            await request(app.getHttpServer())[method](path).expect(401);
        }
    });

    it('allows staff to manage their own profile but not set a counselor price', async () => {
        const { headers } = await account(UserType.INTERNAL);
        const api = request(app.getHttpServer());
        await api.post(path).set(headers).send({}).expect(201);
        await api.patch(path).set(headers).send({ bio: 'Staff' }).expect(200);
        await api.patch(path).set(headers).send({ price: 200 }).expect(403);
        const { body } = await api.get(path).set(headers).expect(200);
        expect(body.profile).toMatchObject({ bio: 'Staff', counselor: null });
    });

    it('creates once and rolls back name changes on duplicate creation', async () => {
        const { email, headers } = await account(UserType.PATIENT);
        const api = request(app.getHttpServer());
        await api.get(path).set(headers).expect(404);
        await api
            .patch(path)
            .set(headers)
            .send({ firstName: 'Missing' })
            .expect(404);
        const profile = {
            email,
            phone: null,
            city: null,
            counselor: null,
            firstName: 'Alex',
            lastName: 'Stone',
            bio: 'Hello',
            gender: null,
            profilePictureId: null,
            languageIds: [],
        };
        await api
            .post(path)
            .set(headers)
            .send({ firstName: ' Alex ', bio: 'Hello' })
            .expect(201, { profile });
        await api
            .post(path)
            .set(headers)
            .send({ firstName: 'Duplicate' })
            .expect(409);
        await api.get(path).set(headers).expect(200, { profile });
    });

    it('creates a single blank profile when two requests arrive together', async () => {
        const { email, headers } = await account(UserType.COUNSELOR);
        const api = request(app.getHttpServer());
        const results = await Promise.all([
            api.post(path).set(headers).send({}),
            api.post(path).set(headers).send({}),
        ]);
        expect(results.map((response) => response.status).sort()).toEqual([
            201, 409,
        ]);
        await api
            .get(path)
            .set(headers)
            .expect(200, {
                profile: {
                    phone: null,
                    city: null,
                    counselor: {
                        reviewStatus: 'DRAFT',
                        professionalTitle: null,
                        price: null,
                        licenseNumber: null,
                        expYears: null,
                        specialties: [],
                    },
                    firstName: 'Sam',
                    lastName: 'Stone',
                    email,
                    bio: null,
                    gender: null,
                    profilePictureId: null,
                    languageIds: [],
                },
            });
    });

    it('keeps edits scoped to the owner and preserves existing language links', async () => {
        const owner = await account(UserType.COUNSELOR);
        const other = await account(UserType.PATIENT);
        const picture = await prisma.documents.create({
            data: {
                user_id: owner.id,
                document_type: 'PROFILE_PICTURE',
                object_key: 'users/profile-pictures/owner.jpeg',
                status: 'UPLOADED',
            },
        });
        const language =
            (await prisma.languages.findFirst()) ??
            (await prisma.languages.create({ data: { name: 'English' } }));
        await prisma.profiles.create({
            data: {
                user_id: owner.id,
                bio: 'Before',
                gender: 'OTHER',
                languages: { create: { language_id: language.id } },
            },
        });
        const api = request(app.getHttpServer());
        await api
            .post(path)
            .set(other.headers)
            .send({ bio: 'Separate' })
            .expect(201);
        await api
            .patch(path)
            .set(other.headers)
            .send({ userId: owner.id, bio: 'Wrong' })
            .expect(400);
        await api.patch(path).set(owner.headers).send({}).expect(400);
        await api
            .patch(path)
            .set(other.headers)
            .send({ profilePictureId: picture.id })
            .expect(400);
        await api
            .patch(path)
            .set(owner.headers)
            .send({ lastName: 'Jones', bio: null })
            .expect(200, {
                profile: {
                    phone: null,
                    city: null,
                    counselor: {
                        reviewStatus: 'DRAFT',
                        professionalTitle: null,
                        price: null,
                        licenseNumber: null,
                        expYears: null,
                        specialties: [],
                    },
                    email: owner.email,
                    firstName: 'Sam',
                    lastName: 'Jones',
                    gender: 'OTHER',
                    bio: null,
                    profilePictureId: picture.id,
                    languageIds: [language.id],
                },
            });
        const result = await api
            .get(path)
            .query({ userId: owner.id })
            .set(other.headers)
            .expect(200);
        expect(result.body.profile).toMatchObject({
            email: other.email,
            lastName: 'Stone',
            bio: 'Separate',
            profilePictureId: null,
        });
    });

    it('reserves professional fields for approved counselors and enforces the identity lock on creation', async () => {
        const api = request(app.getHttpServer());
        const patient = await account(UserType.PATIENT);
        const counselor = await account(UserType.COUNSELOR);
        for (const { headers } of [patient, counselor]) {
            await api.post(path).set(headers).send({ price: 50 }).expect(403);
        }
        await prisma.counselors.update({
            where: { user_id: counselor.id },
            data: { review_status: 'APPROVED' },
        });
        await api
            .post(path)
            .set(counselor.headers)
            .send({ firstName: 'No' })
            .expect(403);
        await api.post(path).set(counselor.headers).send({}).expect(201);
        for (const fields of [
            { firstName: 'No' },
            { lastName: 'No' },
            { gender: null },
        ]) {
            await api
                .patch(path)
                .set(counselor.headers)
                .send({ ...fields, price: 350 })
                .expect(403);
        }
        const { body } = await api.get(path).set(counselor.headers).expect(200);
        expect(body.profile).toMatchObject({
            firstName: 'Sam',
            lastName: 'Stone',
            counselor: { price: null },
        });
    });
});
