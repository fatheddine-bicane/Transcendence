import {
    ALL_PERMISSION_KEYS,
    PERMISSION_DESCRIPTIONS,
    SYSTEM_ROLE_DESCRIPTIONS,
    SYSTEM_ROLE_PERMISSIONS,
    type SystemRoleName,
} from '../auth/constants/permissions.js';
import type { PrismaClient } from '../generated/prisma/client.js';

type SystemRolesPrisma = Pick<
    PrismaClient,
    'permissions' | 'roles' | 'role_permissions'
>;

/** Upsert permission catalog + system roles (idempotent). */
export async function seedSystemRoles(
    prisma: SystemRolesPrisma,
): Promise<void> {
    for (const key of ALL_PERMISSION_KEYS) {
        await prisma.permissions.upsert({
            where: { key },
            update: { description: PERMISSION_DESCRIPTIONS[key] },
            create: {
                key,
                description: PERMISSION_DESCRIPTIONS[key],
            },
        });
    }

    const permissions = await prisma.permissions.findMany({
        select: { id: true, key: true },
    });
    const permissionIdByKey = new Map(
        permissions.map((permission) => [permission.key, permission.id]),
    );

    for (const [roleName, permissionKeys] of Object.entries(
        SYSTEM_ROLE_PERMISSIONS,
    ) as Array<[SystemRoleName, string[]]>) {
        const role = await prisma.roles.upsert({
            where: { name: roleName },
            update: {
                description: SYSTEM_ROLE_DESCRIPTIONS[roleName],
                is_system: true,
            },
            create: {
                name: roleName,
                description: SYSTEM_ROLE_DESCRIPTIONS[roleName],
                is_system: true,
            },
        });

        await prisma.role_permissions.deleteMany({
            where: { role_id: role.id },
        });

        await prisma.role_permissions.createMany({
            data: permissionKeys.map((key) => {
                const permissionId = permissionIdByKey.get(key);
                if (!permissionId) {
                    throw new Error(`Missing permission key in DB: ${key}`);
                }
                return {
                    role_id: role.id,
                    permission_id: permissionId,
                };
            }),
        });
    }
}
