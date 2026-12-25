import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { CounselorsModule } from '../src/counselors/counselors.module.js';
import { counselors_review_status } from '../src/generated/prisma/enums.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProfilesModule } from '../src/profiles/profiles.module.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { UserType } from '../src/users/enums/user-type.enum.js';

describe('Counselors (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    async function signUp(
        userType: UserType,
        email: string,
        names: { firstName?: string; lastName?: string } = {},
    ): Promise<{
        accessToken: string;
        userId: number;
        counselorId?: number;
    }> {
        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send({
                type: userType,
                ...(userType === UserType.COUNSELOR ? { gender: 'OTHER' } : {}),
                firstName: names.firstName ?? 'Test',
                lastName: names.lastName ?? 'User',
                email,
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const user = await prisma.users.findUniqueOrThrow({
            where: { email },
            include: { counselors: true },
        });

        return {
            accessToken: res.body.accessToken as string,
            userId: user.id,
            counselorId: user.counselors?.id,
        };
    }

    async function provisionCounselor(input: {
        email: string;
        firstName: string;
        lastName: string;
        reviewStatus?: counselors_review_status;
        price?: number | null;
        expYears?: number | null;
        title?: string;
        city?: string;
        bio?: string;
        specialtyIds?: number[];
        languageIds?: number[];
    }) {
        const created = await signUp(UserType.COUNSELOR, input.email, {
            firstName: input.firstName,
            lastName: input.lastName,
        });

        await prisma.counselors.update({
            where: { id: created.counselorId! },
            data: {
                review_status:
                    input.reviewStatus ?? counselors_review_status.APPROVED,
                price: input.price ?? null,
                exp_years: input.expYears ?? null,
                professional_title: input.title,
                users: input.city
                    ? { update: { city: input.city } }
                    : undefined,
                ...(input.specialtyIds?.length
                    ? {
                          specialties: {
                              create: input.specialtyIds.map(
                                  (specialty_id) => ({
                                      specialty_id,
                                  }),
                              ),
                          },
                      }
                    : {}),
            },
        });

        if (input.bio || input.languageIds?.length) {
            await prisma.profiles.update({
                where: { user_id: created.userId },
                data: {
                    bio: input.bio ?? null,
                    ...(input.languageIds?.length
                        ? {
                              languages: {
                                  create: input.languageIds.map(
                                      (language_id) => ({ language_id }),
                                  ),
                              },
                          }
                        : {}),
                },
            });
        }

        return created;
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                CounselorsModule,
                ProfilesModule,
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
        await prisma.slots.deleteMany({});
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
        await prisma.specialties.deleteMany({});
        await prisma.languages.deleteMany({});
        await seedSystemRoles(prisma);
    });

    it('lists only APPROVED counselors with pagination for patients', async () => {
        const anxiety = await prisma.specialties.create({
            data: { name: 'Anxiety' },
        });
        const arabic = await prisma.languages.create({
            data: { name: 'Arabic' },
        });

        await provisionCounselor({
            email: 'approved-a@test.com',
            firstName: 'Ada',
            lastName: 'Approved',
            price: 120,
            expYears: 8,
            bio: 'Helps with anxiety',
            specialtyIds: [anxiety.id],
            languageIds: [arabic.id],
        });
        await provisionCounselor({
            email: 'pending-b@test.com',
            firstName: 'Pat',
            lastName: 'Pending',
            reviewStatus: counselors_review_status.PENDING,
            price: 90,
        });

        const patient = await signUp(
            UserType.PATIENT,
            'counselors-list-patient@test.com',
        );

        const res = await request(app.getHttpServer())
            .get('/counselors')
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);

        expect(res.body).toEqual(
            expect.objectContaining({
                page: 1,
                pageSize: expect.any(Number),
                total: 1,
                totalPages: 1,
            }),
        );
        expect(res.body.counselors).toHaveLength(1);
        expect(res.body.counselors[0]).toEqual(
            expect.objectContaining({
                firstName: 'Ada',
                lastName: 'Approved',
                bio: 'Helps with anxiety',
                expYears: 8,
                price: 120,
                specialties: ['Anxiety'],
                languages: ['Arabic'],
                openSlotCount: 0,
            }),
        );
    });

    it('returns only patient-facing details for the counselor ID from the directory', async () => {
        const patient = await signUp(UserType.PATIENT, 'viewer@test.com');
        const specialty = await prisma.specialties.create({
            data: { name: 'Stress' },
        });
        const language = await prisma.languages.create({
            data: { name: 'Arabic' },
        });
        const approved = await provisionCounselor({
            email: 'private@test.com',
            firstName: 'Aya',
            lastName: 'Salim',
            title: 'Counselor',
            city: 'Rabat',
            expYears: 6,
            price: 250,
            bio: 'I help with stress.',
            specialtyIds: [specialty.id],
            languageIds: [language.id],
        });
        const picture = await prisma.documents.create({
            data: {
                document_type: 'PROFILE_PICTURE',
                object_key: 'users/profile-pictures/current.png',
                user_id: approved.userId,
                status: 'UPLOADED',
            },
        });
        await prisma.documents.createMany({
            data: [
                {
                    user_id: approved.userId,
                    document_type: 'PROFILE_PICTURE',
                    object_key: 'pending.jpeg',
                },
                {
                    user_id: approved.userId,
                    document_type: 'ID_CARD',
                    object_key: 'private.pdf',
                    status: 'UPLOADED',
                },
            ],
        });
        const token = `Bearer ${patient.accessToken}`;
        const list = await request(app.getHttpServer())
            .get('/counselors')
            .set('Authorization', token)
            .expect(HttpStatus.OK);
        const { counselorId } = list.body.counselors[0];
        expect(counselorId).toBe(approved.counselorId);
        expect(list.body.counselors[0].profilePictureId).toBe(picture.id);
        expect(list.body.counselors[0]).not.toHaveProperty('city');
        const detail = await request(app.getHttpServer())
            .get(`/counselors/${counselorId}`)
            .set('Authorization', token)
            .expect(HttpStatus.OK);
        expect(detail.body).toEqual({
            counselor: {
                counselorId,
                profilePictureId: picture.id,
                firstName: 'Aya',
                lastName: 'Salim',
                title: 'Counselor',
                city: 'Rabat',
                expYears: 6,
                price: 250,
                bio: 'I help with stress.',
                gender: null,
                specialties: ['Stress'],
                languages: ['Arabic'],
                openSlotCount: 0,
            },
        });
    });

    it('publishes biography edits without letting an approved counselor change credentials', async () => {
        const patient = await signUp(UserType.PATIENT, 'viewer@test.com');
        const approved = await provisionCounselor({
            email: 'author@test.com',
            firstName: 'Aya',
            lastName: 'Salim',
            title: 'Counselor',
            bio: 'Original biography',
        });
        const api = request(app.getHttpServer());
        const edit = (body: object) =>
            api
                .patch('/profiles/me')
                .set('Authorization', `Bearer ${approved.accessToken}`)
                .send(body);
        await edit({ bio: 'New biography' }).expect(HttpStatus.OK);
        await edit({ bio: 'Rejected', licenseNumber: 'ABC' }).expect(
            HttpStatus.BAD_REQUEST,
        );
        const { body } = await api
            .get(`/counselors/${approved.counselorId}`)
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(body.counselor).toMatchObject({
            bio: 'New biography',
            title: 'Counselor',
            city: null,
        });
    });

    it('publishes professional edits together and rolls back invalid language replacements', async () => {
        const patient = await signUp(UserType.PATIENT, 'viewer@test.com');
        const language = await prisma.languages.create({
            data: { name: 'Arabic' },
        });
        const second = await prisma.languages.create({
            data: { name: 'English' },
        });
        const owner = await provisionCounselor({
            email: 'author@test.com',
            firstName: 'Maya',
            lastName: 'Salim',
            bio: 'Before',
            languageIds: [language.id],
        });
        const api = request(app.getHttpServer());
        const edit = (body: object) =>
            api
                .patch('/profiles/me')
                .set('Authorization', 'Bearer ' + owner.accessToken)
                .send(body);
        const { body } = await edit({
            city: ' Rabat ',
            professionalTitle: 'Counselor',
            languageIds: [second.id],
            price: 235.5,
            bio: 'After',
        }).expect(200);
        expect(body.profile).toMatchObject({
            city: 'Rabat',
            languageIds: [second.id],
            counselor: { price: 235.5, professionalTitle: 'Counselor' },
        });
        await edit({
            city: 'Fes',
            price: 400,
            bio: 'Invalid',
            languageIds: [2147483647],
        }).expect(400);
        const result = await api
            .get('/counselors/' + owner.counselorId)
            .set('Authorization', 'Bearer ' + patient.accessToken)
            .expect(200);
        expect(result.body.counselor).toMatchObject({
            city: 'Rabat',
            price: 235.5,
            bio: 'After',
            title: 'Counselor',
            languages: ['English'],
        });
        expect(result.body.counselor).not.toHaveProperty('licenseNumber');
    });

    it('handles a missing profile and the private city choice', async () => {
        const patient = await signUp(UserType.PATIENT, 'viewer@test.com');
        const approved = await provisionCounselor({
            email: 'minimal@test.com',
            firstName: 'Aya',
            lastName: 'Salim',
            city: 'other',
        });
        const { body } = await request(app.getHttpServer())
            .get(`/counselors/${approved.counselorId}`)
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(body.counselor).toMatchObject({
            title: null,
            profilePictureId: null,
            city: null,
            bio: null,
            languages: [],
            specialties: [],
        });
    });

    it('checks approval and patient access even when opening a direct link', async () => {
        const patient = await signUp(UserType.PATIENT, 'viewer@test.com');
        const pending = await provisionCounselor({
            email: 'pending@test.com',
            firstName: 'Pending',
            lastName: 'Review',
            reviewStatus: counselors_review_status.PENDING,
        });
        const url = `/counselors/${pending.counselorId}`;
        await request(app.getHttpServer())
            .get(url)
            .expect(HttpStatus.UNAUTHORIZED);
        await request(app.getHttpServer())
            .get(url)
            .set('Authorization', `Bearer ${pending.accessToken}`)
            .expect(HttpStatus.FORBIDDEN);
        for (const path of [url, '/counselors/0']) {
            await request(app.getHttpServer())
                .get(path)
                .set('Authorization', `Bearer ${patient.accessToken}`)
                .expect(HttpStatus.NOT_FOUND);
        }
        await request(app.getHttpServer())
            .get('/counselors/invalid')
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.BAD_REQUEST);
    });

    it('filters by q, specialtyId, languageId, and price range', async () => {
        const [anxiety, depression] = await Promise.all([
            prisma.specialties.create({ data: { name: 'Anxiety' } }),
            prisma.specialties.create({ data: { name: 'Depression' } }),
        ]);
        const [arabic, english] = await Promise.all([
            prisma.languages.create({ data: { name: 'Arabic' } }),
            prisma.languages.create({ data: { name: 'English' } }),
        ]);

        await provisionCounselor({
            email: 'filter-salma@test.com',
            firstName: 'Salma',
            lastName: 'ElFassi',
            price: 300,
            specialtyIds: [anxiety.id],
            languageIds: [arabic.id],
        });
        await provisionCounselor({
            email: 'filter-karim@test.com',
            firstName: 'Karim',
            lastName: 'Tazi',
            price: 450,
            specialtyIds: [depression.id],
            languageIds: [english.id],
        });

        const patient = await signUp(
            UserType.PATIENT,
            'counselors-filter-patient@test.com',
        );

        const byName = await request(app.getHttpServer())
            .get('/counselors')
            .query({ q: 'Salma' })
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(
            byName.body.counselors.map(
                (c: { firstName: string }) => c.firstName,
            ),
        ).toEqual(['Salma']);

        const bySpecialty = await request(app.getHttpServer())
            .get('/counselors')
            .query({ specialtyId: depression.id })
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(
            bySpecialty.body.counselors.map(
                (c: { firstName: string }) => c.firstName,
            ),
        ).toEqual(['Karim']);

        const byLanguage = await request(app.getHttpServer())
            .get('/counselors')
            .query({ languageId: arabic.id })
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(
            byLanguage.body.counselors.map(
                (c: { firstName: string }) => c.firstName,
            ),
        ).toEqual(['Salma']);

        const byPrice = await request(app.getHttpServer())
            .get('/counselors')
            .query({ minPrice: 400, maxPrice: 500 })
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);
        expect(
            byPrice.body.counselors.map(
                (c: { firstName: string }) => c.firstName,
            ),
        ).toEqual(['Karim']);
    });

    it('sorts by price and rejects non-patient callers', async () => {
        await provisionCounselor({
            email: 'sort-high@test.com',
            firstName: 'High',
            lastName: 'Price',
            price: 500,
        });
        await provisionCounselor({
            email: 'sort-low@test.com',
            firstName: 'Low',
            lastName: 'Price',
            price: 200,
        });

        const patient = await signUp(
            UserType.PATIENT,
            'counselors-sort-patient@test.com',
        );
        const counselor = await signUp(
            UserType.COUNSELOR,
            'counselors-sort-counselor@test.com',
        );

        const sorted = await request(app.getHttpServer())
            .get('/counselors')
            .query({ sortBy: 'price', sortOrder: 'asc' })
            .set('Authorization', `Bearer ${patient.accessToken}`)
            .expect(HttpStatus.OK);

        expect(
            sorted.body.counselors.map(
                (c: { firstName: string }) => c.firstName,
            ),
        ).toEqual(['Low', 'High']);

        await request(app.getHttpServer())
            .get('/counselors')
            .set('Authorization', `Bearer ${counselor.accessToken}`)
            .expect(HttpStatus.FORBIDDEN);

        await request(app.getHttpServer())
            .get('/counselors')
            .expect(HttpStatus.UNAUTHORIZED);
    });
});
