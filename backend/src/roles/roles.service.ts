import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
    DEFAULT_ROLE_BY_USER_TYPE,
    isAdminOnlyPermissionKey,
    SystemRole,
} from '../auth/constants/permissions.js';
import { RolesCacheService } from '../auth/roles-cache/roles-cache.service.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { resolvePagination } from '../common/pagination/resolve-pagination.js';
import type { CreateRoleDto } from './dto/create-role.dto.js';
import type { ListRolesQueryDto } from './dto/list-roles-query.dto.js';
import type { UpdateRoleDto } from './dto/update-role.dto.js';
import type { ListRolesResult, RoleDto, UserRole } from './roles.types.js';

const INVITE_BLOCKED_ROLE_NAMES = new Set<string>([
    SystemRole.COUNSELOR,
    SystemRole.PATIENT,
]);

const roleListSelect = {
    id: true,
    name: true,
    description: true,
    is_system: true,
    created_at: true,
    updated_at: true,
    role_permissions: {
        select: {
            permissions: {
                select: { key: true },
            },
        },
    },
    _count: {
        select: { user_roles: true },
    },
} satisfies Prisma.rolesSelect;

type RoleRow = Prisma.rolesGetPayload<{ select: typeof roleListSelect }>;

@Injectable()
export class RolesService {
    private readonly logger = new Logger(RolesService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly rolesCache: RolesCacheService,
    ) {}

    async getUserRole(userId: number): Promise<UserRole> {
        const cached = await this.rolesCache.getUserRole(userId);
        if (cached) {
            return cached;
        }

        const userRole = await this.findUserRole(userId);
        await this.rolesCache.setUserRole(userId, userRole);
        return userRole;
    }

    async onUserRoleChanged(userId: number, previousRoleId?: number | null) {
        await this.rolesCache.invalidateUser(userId, previousRoleId);
    }

    private async onRoleChanged(roleId: number) {
        let userIds = await this.rolesCache.listCachedRoleUserIds(roleId);
        if (userIds == null || userIds.length === 0) {
            userIds = await this.listUserIdsByRole(roleId);
        }
        await this.rolesCache.invalidateRole(roleId, userIds);
    }

    private async findUserRole(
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

            await this.assignRole(client, userId, role.id);
        } catch (error) {
            this.logger.error(
                { err: error, userId, userType, roleName },
                'Failed to assign default role',
            );
            throw error;
        }
    }

    /**
     * Upsert the user's role. Call `onUserRoleChanged` after the surrounding
     * transaction commits (with the returned `previousRoleId`).
     */
    async assignRole(
        client: Prisma.TransactionClient | PrismaService,
        userId: number,
        roleId: number,
    ) {
        const role = await client.roles.findUnique({
            where: { id: roleId },
            select: { id: true },
        });
        if (!role) {
            throw new NotFoundException(ERROR_MESSAGES.ROLE.NOT_FOUND);
        }

        const existing = await client.user_roles.findUnique({
            where: { user_id: userId },
            select: { role_id: true },
        });
        const previousRoleId = existing?.role_id ?? null;

        await client.user_roles.upsert({
            where: { user_id: userId },
            create: { user_id: userId, role_id: roleId },
            update: { role_id: roleId },
        });

        return { previousRoleId };
    }

    async countUsersWithRoleName(roleName: string): Promise<number> {
        return this.prisma.user_roles.count({
            where: { roles: { name: roleName } },
        });
    }

    async assertInviteAssignableRole(roleId: number): Promise<void> {
        const role = await this.prisma.roles.findUnique({
            where: { id: roleId },
            select: { id: true, name: true },
        });
        if (!role) {
            throw new NotFoundException(ERROR_MESSAGES.ROLE.NOT_FOUND);
        }
        if (INVITE_BLOCKED_ROLE_NAMES.has(role.name)) {
            throw new ForbiddenException(
                ERROR_MESSAGES.USER.ROLE_NOT_ASSIGNABLE,
            );
        }
    }

    async assertNotLastAdmin(): Promise<void> {
        const adminCount = await this.countUsersWithRoleName(SystemRole.ADMIN);
        if (adminCount <= 1) {
            throw new ConflictException(ERROR_MESSAGES.USER.LAST_ADMIN);
        }
    }

    async listRoles(query: ListRolesQueryDto = {}): Promise<ListRolesResult> {
        const total = await this.prisma.roles.count();
        const pagination = resolvePagination({
            page: query.page,
            pageSize: query.pageSize,
            total,
        });

        const rows = await this.prisma.roles.findMany({
            select: roleListSelect,
            orderBy: { name: 'asc' },
            skip: pagination.skip,
            take: pagination.take,
        });

        return {
            roles: rows.map(this.toRoleDto),
            page: pagination.page,
            pageSize: pagination.pageSize,
            totalPages: pagination.totalPages,
            total,
        };
    }

    async getRole(roleId: number): Promise<RoleDto> {
        const row = await this.prisma.roles.findUnique({
            where: { id: roleId },
            select: roleListSelect,
        });
        if (!row) {
            throw new NotFoundException(ERROR_MESSAGES.ROLE.NOT_FOUND);
        }
        return this.toRoleDto(row);
    }

    async createRole(dto: CreateRoleDto): Promise<RoleDto> {
        const permissionIds = await this.permissionIdsFromKeys(
            dto.permissionKeys,
        );

        try {
            const created = await this.prisma.roles.create({
                data: {
                    name: dto.name,
                    description: dto.description,
                    is_system: false,
                    role_permissions: {
                        create: permissionIds.map((permission_id) => ({
                            permission_id,
                        })),
                    },
                },
                select: roleListSelect,
            });

            return this.toRoleDto(created);
        } catch (error) {
            if (
                error instanceof PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(ERROR_MESSAGES.ROLE.NAME_TAKEN);
            }
            throw error;
        }
    }

    async updateRole(roleId: number, dto: UpdateRoleDto): Promise<RoleDto> {
        await this.requireMutableRole(roleId);
        const data = await this.buildRoleUpdateData(dto);

        try {
            const updated = await this.prisma.roles.update({
                where: { id: roleId },
                data,
                select: roleListSelect,
            });

            await this.onRoleChanged(roleId);
            return this.toRoleDto(updated);
        } catch (error) {
            if (
                error instanceof PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(ERROR_MESSAGES.ROLE.NAME_TAKEN);
            }
            throw error;
        }
    }

    async deleteRole(roleId: number): Promise<void> {
        const existing = await this.requireMutableRole(roleId);
        if (existing._count.user_roles > 0) {
            throw new ConflictException(ERROR_MESSAGES.ROLE.IN_USE);
        }

        await this.prisma.roles.delete({ where: { id: roleId } });
        await this.onRoleChanged(roleId);
    }

    private async buildRoleUpdateData(dto: UpdateRoleDto) {
        const data: Prisma.rolesUpdateInput = {};
        if (dto.name !== undefined) {
            data.name = dto.name;
        }
        if (dto.description !== undefined) {
            data.description = dto.description;
        }
        if (dto.permissionKeys !== undefined) {
            const permissionIds = await this.permissionIdsFromKeys(
                dto.permissionKeys,
            );
            data.role_permissions = {
                deleteMany: {},
                create: permissionIds.map((permission_id) => ({
                    permission_id,
                })),
            };
        }
        return data;
    }

    private async requireMutableRole(roleId: number) {
        const existing = await this.prisma.roles.findUnique({
            where: { id: roleId },
            select: {
                id: true,
                is_system: true,
                _count: { select: { user_roles: true } },
            },
        });
        if (!existing) {
            throw new NotFoundException(ERROR_MESSAGES.ROLE.NOT_FOUND);
        }
        if (existing.is_system) {
            throw new ForbiddenException(ERROR_MESSAGES.ROLE.SYSTEM_IMMUTABLE);
        }
        return existing;
    }

    private assertAssignablePermissionKeys(keys: string[]) {
        if (keys.some(isAdminOnlyPermissionKey)) {
            throw new ForbiddenException(
                ERROR_MESSAGES.ROLE.PERMISSIONS_ADMIN_ONLY,
            );
        }
    }

    private async permissionIdsFromKeys(keys: string[]) {
        if (keys.length === 0) {
            return [];
        }

        this.assertAssignablePermissionKeys(keys);

        const rows = await this.prisma.permissions.findMany({
            where: { key: { in: keys } },
            select: { id: true, key: true },
        });
        if (rows.length !== keys.length) {
            throw new BadRequestException(
                ERROR_MESSAGES.ROLE.PERMISSIONS_INVALID,
            );
        }
        return rows.map((row) => row.id);
    }

    private readonly toRoleDto = (row: RoleRow): RoleDto => ({
        id: row.id,
        name: row.name,
        description: row.description,
        isSystem: row.is_system,
        permissions: row.role_permissions.map((entry) => entry.permissions.key),
        userCount: row._count.user_roles,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    });
}
