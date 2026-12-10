import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UserRole } from './roles.types.js';

@Injectable()
export class RolesService {
    private readonly logger = new Logger(RolesService.name);

    constructor(private readonly prisma: PrismaService) {}

    async getUserRole(userId: number): Promise<UserRole> {
        try {
            const assignment = await this.prisma.user_roles.findUnique({
                where: { user_id: userId },
                select: {
                    role_id: true,
                    roles: {
                        select: {
                            name: true,
                            role_permissions: {
                                select: {
                                    permissions: {
                                        select: { key: true },
                                    },
                                },
                            },
                        },
                    },
                },
            });

            if (!assignment) {
                return { role: null, roleId: null, permissions: [] };
            }

            return {
                role: assignment.roles.name,
                roleId: assignment.role_id,
                permissions: assignment.roles.role_permissions.map(
                    (entry) => entry.permissions.key,
                ),
            };
        } catch (error) {
            this.logger.error(
                { err: error, userId },
                'Failed to load user role from DB',
            );
            throw error;
        }
    }

    async listUserIdsByRole(roleId: number): Promise<number[]> {
        try {
            const rows = await this.prisma.user_roles.findMany({
                where: { role_id: roleId },
                select: { user_id: true },
            });
            return rows.map((row) => row.user_id);
        } catch (error) {
            this.logger.error(
                { err: error, roleId },
                'Failed to load user ids for role from DB',
            );
            throw error;
        }
    }
}
