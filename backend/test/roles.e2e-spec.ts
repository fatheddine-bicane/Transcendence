import { HttpStatus, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module.js';
import {
    ADMIN_ONLY_PERMISSION_KEYS,
    Permission,
    SystemRole,
} from '../src/auth/constants/permissions.js';
import { AuthenticationGuard } from '../src/auth/guards/authentication.guard.js';
import { AuthorizationGuard } from '../src/auth/guards/authorization.guard.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisModule } from '../src/redis/redis.module.js';
import { PermissionsModule } from '../src/permissions/permissions.module.js';
import { RolesModule } from '../src/roles/roles.module.js';
import { RolesService } from '../src/roles/roles.service.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { UserType } from '../src/users/enums/user-type.enum.js';

describe('Roles (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let rolesService: RolesService;

    async function signUp(
        userType: UserType,
        email: string,
    ): Promise<{ accessToken: string; userId: number }> {
        const res = await request(app.getHttpServer())
            .post(`/auth/sign-up/${userType}`)
            .send({
                type: userType,
                firstName: 'Role',
                lastName: 'Tester',
                email,
                password: 'TestPassword@2026',
            })
            .expect(HttpStatus.CREATED);

        const user = await prisma.users.findUniqueOrThrow({
            where: { email },
            select: { id: true },
        });

        if (userType !== UserType.INTERNAL) {
            await prisma.users.update({
                where: { id: user.id },
                data: { email_verified_at: new Date() },
            });
        }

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

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({ isGlobal: true }),
                PrismaModule,
                RedisModule,
                AuthModule,
                RolesModule,
                PermissionsModule,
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
        rolesService = moduleRef.get(RolesService);
        await seedSystemRoles(prisma);
        app = moduleRef.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        await prisma.user_roles.deleteMany({});
        await prisma.role_permissions.deleteMany({
            where: { roles: { is_system: false } },
        });
        await prisma.roles.deleteMany({ where: { is_system: false } });
        await prisma.users.deleteMany({});
        await prisma.refresh_tokens.deleteMany({});
        await seedSystemRoles(prisma);
    });

    it('lists permission catalog for an admin', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-permissions@test.com',
        );
        await promoteToAdmin(userId);

        const flat = await request(app.getHttpServer())
            .get('/api/v1/permissions')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(flat.body.permissions.length).toBeGreaterThanOrEqual(1);
        expect(flat.body.permissions[0]).toEqual(
            expect.objectContaining({
                id: expect.any(Number),
                key: expect.any(String),
                description: expect.any(String),
            }),
        );
        const flatKeys = flat.body.permissions.map(
            (p: { key: string }) => p.key,
        );
        expect(flatKeys).toEqual(
            expect.arrayContaining([
                Permission.ROLES_READ,
                Permission.USERS_READ,
                ...ADMIN_ONLY_PERMISSION_KEYS,
            ]),
        );

        const grouped = await request(app.getHttpServer())
            .get('/api/v1/permissions/groups')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(grouped.body.groups.length).toBeGreaterThanOrEqual(1);
        expect(grouped.body.groups[0]).toEqual(
            expect.objectContaining({
                id: expect.any(String),
                label: expect.any(String),
                permissions: expect.any(Array),
            }),
        );
        const groupedKeys = grouped.body.groups.flatMap(
            (group: { permissions: { key: string }[] }) =>
                group.permissions.map((p) => p.key),
        );
        for (const key of ADMIN_ONLY_PERMISSION_KEYS) {
            expect(groupedKeys).toContain(key);
        }
    });

    it('lists roles for an admin', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-list@test.com',
        );
        await promoteToAdmin(userId);

        const res = await request(app.getHttpServer())
            .get('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(res.body.roles.length).toBeGreaterThanOrEqual(5);
        expect(res.body).toEqual(
            expect.objectContaining({
                page: 1,
                pageSize: 20,
                total: expect.any(Number),
                totalPages: expect.any(Number),
            }),
        );
        expect(res.body.total).toBeGreaterThanOrEqual(res.body.roles.length);
        expect(res.body.roles[0]).toEqual(
            expect.objectContaining({
                id: expect.any(Number),
                name: expect.any(String),
                isSystem: expect.any(Boolean),
                permissions: expect.any(Array),
                userCount: expect.any(Number),
                createdAt: expect.any(String),
                updatedAt: expect.any(String),
            }),
        );
    });

    it('paginates roles with page and pageSize', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-list-page@test.com',
        );
        await promoteToAdmin(userId);

        const page1 = await request(app.getHttpServer())
            .get('/api/v1/roles')
            .query({ page: 1, pageSize: 2 })
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(page1.body.roles).toHaveLength(2);
        expect(page1.body.page).toBe(1);
        expect(page1.body.pageSize).toBe(2);
        expect(page1.body.totalPages).toBeGreaterThanOrEqual(2);

        const page2 = await request(app.getHttpServer())
            .get('/api/v1/roles')
            .query({ page: 2, pageSize: 2 })
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.OK);

        expect(page2.body.page).toBe(2);
        expect(page2.body.roles[0]?.id).not.toBe(page1.body.roles[0]?.id);
    });

    it('forbids listing roles without roles:read', async () => {
        const { accessToken } = await signUp(
            UserType.PATIENT,
            'roles-patient-list@test.com',
        );

        await request(app.getHttpServer())
            .get('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.FORBIDDEN);
    });

    it('creates, updates, and deletes a custom role', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-crud@test.com',
        );
        await promoteToAdmin(userId);

        const created = await request(app.getHttpServer())
            .post('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'custom-ops',
                description: 'Custom ops role',
                permissionKeys: [Permission.USERS_READ, Permission.ROLES_READ],
            })
            .expect(HttpStatus.CREATED);

        expect(created.body.role).toEqual(
            expect.objectContaining({
                name: 'custom-ops',
                description: 'Custom ops role',
                isSystem: false,
                permissions: expect.arrayContaining([
                    Permission.USERS_READ,
                    Permission.ROLES_READ,
                ]),
                userCount: 0,
                createdAt: expect.any(String),
                updatedAt: expect.any(String),
            }),
        );

        const roleId = created.body.role.id as number;

        const updated = await request(app.getHttpServer())
            .patch(`/api/v1/roles/${roleId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'custom-ops-v2',
                permissionKeys: [Permission.USERS_READ],
            })
            .expect(HttpStatus.OK);

        expect(updated.body.role.name).toBe('custom-ops-v2');
        expect(updated.body.role.permissions).toEqual([Permission.USERS_READ]);

        await request(app.getHttpServer())
            .delete(`/api/v1/roles/${roleId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.NO_CONTENT);

        await request(app.getHttpServer())
            .get(`/api/v1/roles/${roleId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.NOT_FOUND);
    });

    it('rejects granting admin-only role management permissions', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-only-perms@test.com',
        );
        await promoteToAdmin(userId);

        await request(app.getHttpServer())
            .post('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'almost-admin',
                permissionKeys: [
                    Permission.USERS_READ,
                    Permission.ROLES_CREATE,
                ],
            })
            .expect(HttpStatus.FORBIDDEN);

        const created = await request(app.getHttpServer())
            .post('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'scoped-ops',
                permissionKeys: [Permission.USERS_READ],
            })
            .expect(HttpStatus.CREATED);

        await request(app.getHttpServer())
            .patch(`/api/v1/roles/${created.body.role.id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                permissionKeys: [
                    Permission.USERS_READ,
                    Permission.ROLES_UPDATE,
                ],
            })
            .expect(HttpStatus.FORBIDDEN);
    });

    it('blocks mutating or deleting system roles', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-system@test.com',
        );
        await promoteToAdmin(userId);

        const adminRole = await prisma.roles.findUniqueOrThrow({
            where: { name: SystemRole.ADMIN },
            select: { id: true },
        });

        await request(app.getHttpServer())
            .patch(`/api/v1/roles/${adminRole.id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ description: 'nope' })
            .expect(HttpStatus.FORBIDDEN);

        await request(app.getHttpServer())
            .delete(`/api/v1/roles/${adminRole.id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.FORBIDDEN);
    });

    it('blocks deleting a role that still has users', async () => {
        const { accessToken, userId } = await signUp(
            UserType.INTERNAL,
            'roles-admin-inuse@test.com',
        );
        await promoteToAdmin(userId);

        const created = await request(app.getHttpServer())
            .post('/api/v1/roles')
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'assigned-role',
                permissionKeys: [Permission.ROLES_READ],
            })
            .expect(HttpStatus.CREATED);

        const roleId = created.body.role.id as number;
        const previous = await prisma.user_roles.findUnique({
            where: { user_id: userId },
            select: { role_id: true },
        });
        await prisma.user_roles.update({
            where: { user_id: userId },
            data: { role_id: roleId },
        });
        // Keep cached admin permissions so delete is still authorized; only
        // the role's user_count / assignment check should fail.
        expect(previous?.role_id).toBeDefined();

        await request(app.getHttpServer())
            .delete(`/api/v1/roles/${roleId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .expect(HttpStatus.CONFLICT);
    });
});
