import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PermissionDto } from './permissions.types.js';

@Injectable()
export class PermissionsService {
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
}
