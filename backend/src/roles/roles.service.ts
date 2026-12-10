import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_ROLE_BY_USER_TYPE } from '../auth/constants/permissions.js';
import { UserType } from '../users/enums/user-type.enum.js';
import type { UserRole } from './roles.types.js';

@Injectable()
export class RolesService {
    private readonly logger = new Logger(RolesService.name);

    constructor(private readonly prisma: PrismaService) {}

    async getUserRole(
        userId: number,
        client: Prisma.TransactionClient | PrismaService = this.prisma,
    ): Promise<UserRole> {
        try {
            const assignment = await client.user_roles.findUnique({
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

    async assignDefaultRole(
        userId: number,
        userType: UserType,
        client: Prisma.TransactionClient | PrismaService = this.prisma,
    ): Promise<void> {
        const roleName = DEFAULT_ROLE_BY_USER_TYPE[userType];

        try {
            const role = await client.roles.findUnique({
                where: { name: roleName },
                select: { id: true },
            });

            if (!role) {
                throw new Error(`Default role not found: ${roleName}`);
            }

            await client.user_roles.create({
                data: {
                    user_id: userId,
                    role_id: role.id,
                },
            });
        } catch (error) {
            this.logger.error(
                { err: error, userId, userType, roleName },
                'Failed to assign default role',
            );
            throw error;
        }
    }
}
