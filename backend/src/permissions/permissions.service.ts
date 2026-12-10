import { Injectable, Logger } from '@nestjs/common';
import { PERMISSION_GROUP_LABELS } from '../auth/constants/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PermissionDto, PermissionGroupDto } from './permissions.types.js';

@Injectable()
export class PermissionsService {
    private readonly logger = new Logger(PermissionsService.name);

    constructor(private readonly prisma: PrismaService) {}

    async listPermissions(): Promise<PermissionDto[]> {
        const rows = await this.prisma.permissions.findMany({
            select: { id: true, key: true, description: true },
            orderBy: { key: 'asc' },
        });
        return rows.map((row) => ({
            id: row.id,
            key: row.key,
            description: row.description,
        }));
    }

    async listPermissionGroups(): Promise<PermissionGroupDto[]> {
        const permissions = await this.listPermissions();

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
