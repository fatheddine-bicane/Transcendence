import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import { Permission, SystemRole } from '../src/auth/constants/permissions.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { RolesModule } from '../src/roles/roles.module.js';
import { RolesService } from '../src/roles/roles.service.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { UserType } from '../src/users/enums/user-type.enum.js';
import { UsersModule } from '../src/users/users.module.js';

describe('Users (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let rolesService: RolesService;

    const sendInviteEmail = vi.fn().mockResolvedValue(undefined);
    const sendConfirmEmail = vi.fn().mockResolvedValue(undefined);

    async function signUp(
        userType: UserType,
        email: string,
    ): Promise<{ accessToken: string; userId: number }> {
        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send({
                type: userType,
                firstName: 'User',
                lastName: 'Tester',
                email,
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const user = await prisma.users.findUniqueOrThrow({
            where: { email },
            select: { id: true },
        });

        return {
            accessToken: res.body.accessToken as string,
            userId: user.id,
        };
    }

    async function promoteToAdmin(userId: number) {
        const admin = await prisma.roles.findUniqueOrThrow({
            where: { name: SystemRole.ADMIN },
            select: { id: true },
        });
        const previous = await prisma.user_roles.findUnique({
            where: { user_id: userId },
            select: { role_id: true },
        });
        await prisma.user_roles.update({
            where: { user_id: userId },
            data: { role_id: admin.id },
        });
        await rolesService.onUserRoleChanged(userId, previous?.role_id);
    }

    async function roleIdByName(name: string) {
        const role = await prisma.roles.findUniqueOrThrow({
            where: { name },
            select: { id: true },
        });
        return role.id;
    }

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                RolesModule,
                UsersModule,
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
            .overrideProvider(MailService)
            .useValue({ sendInviteEmail, sendConfirmEmail })
            .compile();

        prisma = moduleRef.get(PrismaService);
        rolesService = moduleRef.get(RolesService);
        await seedSystemRoles(prisma);
        app = moduleRef.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        sendInviteEmail.mockClear();
        sendConfirmEmail.mockClear();
        await prisma.user_roles.deleteMany({});
        await prisma.role_permissions.deleteMany({
            where: { roles: { is_system: false } },
        });
        await prisma.roles.deleteMany({ where: { is_system: false } });
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
        await seedSystemRoles(prisma);
    });

    it('invites a user, forces password change, then issues a full session', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'users-admin-invite@test.com',
        );
        await promoteToAdmin(userId);

        const staffRoleId = await roleIdByName(SystemRole.STAFF);
        const inviteEmail = 'invitee@test.com';

        const invited = await request(app.getHttpServer())
            .post('/api/v1/users/invite')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                email: inviteEmail,
                firstName: 'Invited',
                lastName: 'User',
                roleId: staffRoleId,
            })
            .expect(HttpStatus.CREATED);

        expect(invited.body.user).toEqual(
            expect.objectContaining({
                email: inviteEmail,
                firstName: 'Invited',
                lastName: 'User',
                userType: UserType.INTERNAL,
                role: SystemRole.STAFF,
                mustChangePassword: true,
            }),
        );
        expect(sendInviteEmail).toHaveBeenCalledTimes(1);
        expect(sendConfirmEmail).not.toHaveBeenCalled();

        const invitedRow = await prisma.users.findUnique({
            where: { email: inviteEmail },
            select: { email_verified_at: true },
        });
        expect(invitedRow?.email_verified_at).toEqual(expect.any(Date));

        const temporaryPassword = sendInviteEmail.mock.calls[0]?.[0]
            ?.temporaryPassword as string;
        expect(temporaryPassword).toEqual(expect.any(String));

        const forced = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({ email: inviteEmail, password: temporaryPassword })
            .expect(HttpStatus.OK);

        expect(forced.body).toEqual({
            mustChangePassword: true,
            changePasswordToken: expect.any(String),
        });
        expect(forced.headers['set-cookie']).toBeUndefined();

        await request(app.getHttpServer())
            .post('/auth/change-password')
            .set('Authorization', `Bearer ${forced.body.changePasswordToken}`)
            .send({ newPassword: 'ChangedPassword@2026' })
            .expect(HttpStatus.NO_CONTENT);

        const session = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({ email: inviteEmail, password: 'ChangedPassword@2026' })
            .expect(HttpStatus.OK);

        expect(session.body).toEqual({
            accessToken: expect.any(String),
        });
        expect(session.headers['set-cookie']).toBeDefined();
        expect(session.headers['set-cookie'][0]).toContain('refreshToken=');
    });

    it('lists and gets users for an admin', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'users-admin-list@test.com',
        );
        await promoteToAdmin(userId);

        const list = await request(app.getHttpServer())
            .get('/api/v1/users')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(list.body.users.length).toBeGreaterThanOrEqual(1);
        expect(list.body).toEqual(
            expect.objectContaining({
                page: 1,
                pageSize: expect.any(Number),
                total: expect.any(Number),
                totalPages: expect.any(Number),
            }),
        );

        const detail = await request(app.getHttpServer())
            .get(`/api/v1/users/${userId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(detail.body.user).toEqual(
            expect.objectContaining({
                id: userId,
                email: 'users-admin-list@test.com',
                userType: UserType.INTERNAL,
                role: SystemRole.ADMIN,
            }),
        );
    });

    it('filters users by search query', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'users-admin-search@test.com',
        );
        await promoteToAdmin(userId);

        await signUp(UserType.INTERNAL, 'users-search-alpha@test.com');
        await signUp(UserType.INTERNAL, 'users-search-beta@test.com');

        const filtered = await request(app.getHttpServer())
            .get('/api/v1/users')
            .query({ q: 'search-alpha', sortBy: 'email', sortOrder: 'asc' })
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(filtered.body.users).toHaveLength(1);
        expect(filtered.body.users[0].email).toBe(
            'users-search-alpha@test.com',
        );
        expect(filtered.body.total).toBe(1);
    });

    it('forbids self-delete and blocks deleting the last admin', async () => {
        const adminA = await signUp(
            UserType.INTERNAL,
            'users-admin-a@test.com',
        );
        await promoteToAdmin(adminA.userId);

        const adminB = await signUp(
            UserType.INTERNAL,
            'users-admin-b@test.com',
        );
        await promoteToAdmin(adminB.userId);

        await request(app.getHttpServer())
            .delete(`/api/v1/users/${adminA.userId}`)
            .set('Authorization', `Bearer ${adminA.accessToken}`)
            .expect(HttpStatus.FORBIDDEN);

        const deleterRole = await request(app.getHttpServer())
            .post('/api/v1/roles')
            .set('Authorization', `Bearer ${adminA.accessToken}`)
            .send({
                name: 'user-deleter',
                permissionKeys: [
                    Permission.USERS_READ,
                    Permission.USERS_DELETE,
                ],
            })
            .expect(HttpStatus.CREATED);

        const staff = await signUp(UserType.INTERNAL, 'users-deleter@test.com');
        const previous = await prisma.user_roles.findUnique({
            where: { user_id: staff.userId },
            select: { role_id: true },
        });
        await prisma.user_roles.update({
            where: { user_id: staff.userId },
            data: { role_id: deleterRole.body.role.id },
        });
        await rolesService.onUserRoleChanged(staff.userId, previous?.role_id);

        const deleterSignIn = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'users-deleter@test.com',
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.OK);

        await request(app.getHttpServer())
            .delete(`/api/v1/users/${adminB.userId}`)
            .set('Authorization', `Bearer ${adminA.accessToken}`)
            .expect(HttpStatus.NO_CONTENT);

        await request(app.getHttpServer())
            .delete(`/api/v1/users/${adminA.userId}`)
            .set(
                'Authorization',
                `Bearer ${deleterSignIn.body.accessToken as string}`,
            )
            .expect(HttpStatus.CONFLICT);
    });

    it('deletes another non-admin user', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'users-admin-delete@test.com',
        );
        await promoteToAdmin(userId);

        const staff = await signUp(
            UserType.INTERNAL,
            'users-staff-delete@test.com',
        );

        await request(app.getHttpServer())
            .delete(`/api/v1/users/${staff.userId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.NO_CONTENT);

        await request(app.getHttpServer())
            .get(`/api/v1/users/${staff.userId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.NOT_FOUND);
    });

    it('resends invite for a pending internal user', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'users-admin-resend@test.com',
        );
        await promoteToAdmin(userId);

        const staffRoleId = await roleIdByName(SystemRole.STAFF);
        const inviteEmail = 'resend-invitee@test.com';

        const invited = await request(app.getHttpServer())
            .post('/api/v1/users/invite')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                email: inviteEmail,
                firstName: 'Resend',
                lastName: 'Me',
                roleId: staffRoleId,
            })
            .expect(HttpStatus.CREATED);

        const firstPassword = sendInviteEmail.mock.calls[0]?.[0]
            ?.temporaryPassword as string;

        await request(app.getHttpServer())
            .post(`/api/v1/users/${invited.body.user.id}/resend-invite`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.CREATED);

        expect(sendInviteEmail).toHaveBeenCalledTimes(2);
        const secondPassword = sendInviteEmail.mock.calls[1]?.[0]
            ?.temporaryPassword as string;
        expect(secondPassword).not.toBe(firstPassword);

        await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({ email: inviteEmail, password: firstPassword })
            .expect(HttpStatus.UNAUTHORIZED);

        const forced = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({ email: inviteEmail, password: secondPassword })
            .expect(HttpStatus.OK);

        expect(forced.body.mustChangePassword).toBe(true);
    });
});
