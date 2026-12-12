import { Injectable, Logger } from '@nestjs/common';
import {
    ADMIN_ONLY_PERMISSION_KEYS,
    PERMISSION_GROUP_LABELS,
} from '../auth/constants/permissions.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PermissionDto, PermissionGroupDto } from './permissions.types.js';

export type ListPermissionsOptions = {
    /** Include permissions reserved for the admin system role. */
    includeAdminOnly?: boolean;
};

@Injectable()
export class PermissionsService {
    private readonly logger = new Logger(PermissionsService.name);

    constructor(private readonly prisma: PrismaService) {}

    async listPermissions(
        options: ListPermissionsOptions = {},
    ): Promise<PermissionDto[]> {
        const where: Prisma.permissionsWhereInput = {};
        if (!options.includeAdminOnly) {
            where.key = { notIn: ADMIN_ONLY_PERMISSION_KEYS };
        }

        const rows = await this.prisma.permissions.findMany({
            where,
            select: { id: true, key: true, description: true },
            orderBy: { key: 'asc' },
        });

        return rows.map((row) => ({
            id: row.id,
            key: row.key,
            description: row.description,
        }));
    }

    async listPermissionGroups(
        options: ListPermissionsOptions = {},
    ): Promise<PermissionGroupDto[]> {
        const permissions = await this.listPermissions(options);

        const byGroup = new Map<string, PermissionDto[]>();
        for (const permission of permissions) {
            const id = permission.key.split(':')[0];
            if (!(id in PERMISSION_GROUP_LABELS)) {
                this.logger.warn(
                    {
                        permissionId: permission.id,
                        key: permission.key,
                        group: id,
                    },
                    'Skipping permission with unregistered group label; add it to PERMISSION_GROUP_LABELS',
                );
                continue;
            }
            const list = byGroup.get(id) ?? [];
            list.push(permission);
            byGroup.set(id, list);
        }

        return Object.entries(PERMISSION_GROUP_LABELS)
            .filter(([id]) => byGroup.has(id))
            .map(([id, label]) => ({
                id,
                label,
                permissions: byGroup.get(id) ?? [],
            }));
    }
}
