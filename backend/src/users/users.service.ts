import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { hash } from 'argon2';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SystemRole } from '../auth/constants/permissions.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { resolvePagination } from '../common/pagination/resolve-pagination.js';
import { generateTemporaryPassword } from '../common/validation/generate-temporary-password.js';
import { MailService } from '../mail/mail.service.js';
import { RolesService } from '../roles/roles.service.js';
import type { InviteUserDto } from './dto/invite-user.dto.js';
import type { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { SortOrder, UserSortBy } from './enums/user-sort.enum.js';
import { UserType } from './enums/user-type.enum.js';
import type { ListUsersResult, UserDto } from './users.types.js';

const userSelect = {
    id: true,
    first_name: true,
    last_name: true,
    email: true,
    must_change_password: true,
    created_at: true,
    updated_at: true,
    internals: { select: { id: true } },
    counselors: { select: { id: true } },
    patients: { select: { id: true } },
    user_roles: {
        select: {
            role_id: true,
            roles: { select: { name: true } },
        },
    },
} satisfies Prisma.usersSelect;

type UserRow = Prisma.usersGetPayload<{ select: typeof userSelect }>;

@Injectable()
export class UsersService {
    private readonly logger = new Logger(UsersService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly roles: RolesService,
        private readonly mail: MailService,
    ) {}

    async invite(dto: InviteUserDto) {
        await this.roles.assertInviteAssignableRole(dto.roleId);

        const temporaryPassword = generateTemporaryPassword();
        const hashedPassword = await hash(temporaryPassword);

        const { user: created, previousRoleId } =
            await this.createInvitedInternalUser(dto, hashedPassword);

        await this.roles.onUserRoleChanged(created.id, previousRoleId);

        await this.sendInviteEmailOrThrow({
            userId: created.id,
            to: dto.email,
            firstName: dto.firstName,
            temporaryPassword,
            failureMessage: 'Invite created but email failed',
        });

        return this.toUserDto(created);
    }

    async resendInvite(userId: number) {
        const existing = await this.prisma.users.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                first_name: true,
                must_change_password: true,
                internals: { select: { id: true } },
            },
        });
        if (!existing) {
            throw new NotFoundException(ERROR_MESSAGES.USER.NOT_FOUND);
        }
        if (!existing.internals) {
            throw new BadRequestException(ERROR_MESSAGES.USER.NOT_INTERNAL);
        }
        if (!existing.must_change_password) {
            throw new BadRequestException(
                ERROR_MESSAGES.USER.INVITE_NOT_PENDING,
            );
        }

        const temporaryPassword = generateTemporaryPassword();
        const hashedPassword = await hash(temporaryPassword);

        await this.prisma.users.update({
            where: { id: userId },
            data: {
                hashed_password: hashedPassword,
                must_change_password: true,
            },
        });

        await this.sendInviteEmailOrThrow({
            userId,
            to: existing.email,
            firstName: existing.first_name,
            temporaryPassword,
            failureMessage: 'Invite password rotated but email failed',
        });

        return this.getUser(userId);
    }

    async listUsers(query: ListUsersQueryDto = {}): Promise<ListUsersResult> {
        const where = this.buildListWhere(query);
        const total = await this.prisma.users.count({ where });
        const pagination = resolvePagination({
            page: query.page,
            pageSize: query.pageSize,
            total,
        });

        const rows = await this.prisma.users.findMany({
            where,
            select: userSelect,
            orderBy: this.buildListOrderBy(query),
            skip: pagination.skip,
            take: pagination.take,
        });

        return {
            users: rows.map(this.toUserDto),
            page: pagination.page,
            pageSize: pagination.pageSize,
            totalPages: pagination.totalPages,
            total,
        };
    }

    async getUser(userId: number) {
        const row = await this.prisma.users.findUnique({
            where: { id: userId },
            select: userSelect,
        });
        if (!row) {
            throw new NotFoundException(ERROR_MESSAGES.USER.NOT_FOUND);
        }
        return this.toUserDto(row);
    }

    async updateUser(dto: UpdateUserDto, userId: number, actorId: number) {
        const existing = await this.prisma.users.findUnique({
            where: { id: userId },
            select: {
                id: true,
                user_roles: {
                    select: {
                        role_id: true,
                        roles: { select: { name: true } },
                    },
                },
            },
        });
        if (!existing) {
            throw new NotFoundException(ERROR_MESSAGES.USER.NOT_FOUND);
        }

        if (dto.roleId !== undefined) {
            await this.assertRoleUpdateAllowed(existing, dto.roleId, {
                userId,
                actorId,
            });
        }

        const result = await this.applyUserUpdate(dto, userId);

        if (result.roleChanged) {
            await this.roles.onUserRoleChanged(userId, result.previousRoleId);
        }

        return this.toUserDto(result.user);
    }

    async deleteUser(userId: number, actorId: number) {
        if (userId === actorId) {
            throw new ForbiddenException(ERROR_MESSAGES.USER.SELF_DELETE);
        }

        const existing = await this.prisma.users.findUnique({
            where: { id: userId },
            select: {
                id: true,
                counselors: { select: { id: true } },
                patients: { select: { id: true } },
                user_roles: {
                    select: {
                        role_id: true,
                        roles: { select: { name: true } },
                    },
                },
            },
        });
        if (!existing) {
            throw new NotFoundException(ERROR_MESSAGES.USER.NOT_FOUND);
        }

        if (existing.user_roles?.roles.name === SystemRole.ADMIN) {
            await this.roles.assertNotLastAdmin();
        }

        const previousRoleId = existing.user_roles?.role_id ?? null;

        await this.prisma.$transaction(async (tx) => {
            if (existing.counselors) {
                const counselorId = existing.counselors.id;
                await tx.appointments.deleteMany({
                    where: { counselor_id: counselorId },
                });
                await tx.slots.deleteMany({
                    where: { counselor_id: counselorId },
                });
            }

            if (existing.patients) {
                await tx.appointments.deleteMany({
                    where: { patient_id: existing.patients.id },
                });
            }

            await tx.users.delete({ where: { id: userId } });
        });

        await this.roles.onUserRoleChanged(userId, previousRoleId);
    }

    private async sendInviteEmailOrThrow(params: {
        userId: number;
        to: string;
        firstName: string;
        temporaryPassword: string;
        failureMessage: string;
    }) {
        try {
            await this.mail.sendInviteEmail({
                to: params.to,
                firstName: params.firstName,
                temporaryPassword: params.temporaryPassword,
            });
        } catch (error) {
            this.logger.error(
                { err: error, userId: params.userId, email: params.to },
                params.failureMessage,
            );
            throw error;
        }
    }

    private async createInvitedInternalUser(
        dto: InviteUserDto,
        hashedPassword: string,
    ): Promise<{ user: UserRow; previousRoleId: number | null }> {
        try {
            return await this.prisma.$transaction(async (tx) => {
                const created = await tx.users.create({
                    data: {
                        first_name: dto.firstName,
                        last_name: dto.lastName,
                        email: dto.email,
                        hashed_password: hashedPassword,
                        email_verified_at: new Date(),
                        must_change_password: true,
                        internals: { create: {} },
                    },
                    select: { id: true },
                });

                const assignment = await this.roles.assignRole(
                    tx,
                    created.id,
                    dto.roleId,
                );

                const user = await tx.users.findUniqueOrThrow({
                    where: { id: created.id },
                    select: userSelect,
                });

                return {
                    user,
                    previousRoleId: assignment.previousRoleId,
                };
            });
        } catch (error) {
            if (
                error instanceof PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(ERROR_MESSAGES.USER.EMAIL_TAKEN);
            }
            throw error;
        }
    }

    private buildListWhere(query: ListUsersQueryDto) {
        const where: Prisma.usersWhereInput = {};
        const search = query.q?.trim();

        if (search) {
            where.OR = [
                { first_name: { contains: search, mode: 'insensitive' } },
                { last_name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ];
        }

        if (query.roleId !== undefined) {
            where.user_roles = { role_id: query.roleId };
        }

        if (query.userType === UserType.INTERNAL) {
            where.internals = { isNot: null };
        } else if (query.userType === UserType.COUNSELOR) {
            where.counselors = { isNot: null };
        } else if (query.userType === UserType.PATIENT) {
            where.patients = { isNot: null };
        }

        return where;
    }

    private buildListOrderBy(
        query: ListUsersQueryDto,
    ): Prisma.usersOrderByWithRelationInput[] {
        const direction = query.sortOrder === SortOrder.DESC ? 'desc' : 'asc';

        switch (query.sortBy) {
            case UserSortBy.EMAIL:
                return [{ email: direction }];
            case UserSortBy.UPDATED_AT:
                return [{ updated_at: direction }];
            case UserSortBy.CREATED_AT:
                return [{ created_at: direction }];
            case UserSortBy.NAME:
            default:
                return [{ last_name: direction }, { first_name: direction }];
        }
    }

    private async applyUserUpdate(dto: UpdateUserDto, userId: number) {
        try {
            return await this.prisma.$transaction(async (tx) => {
                await tx.users.update({
                    where: { id: userId },
                    data: this.buildUserUpdateData(dto),
                });

                let previousRoleId: number | null = null;
                let roleChanged = false;

                if (dto.roleId !== undefined) {
                    const assignment = await this.roles.assignRole(
                        tx,
                        userId,
                        dto.roleId,
                    );
                    previousRoleId = assignment.previousRoleId;
                    roleChanged = previousRoleId !== dto.roleId;
                }

                const user = await tx.users.findUniqueOrThrow({
                    where: { id: userId },
                    select: userSelect,
                });

                return { user, previousRoleId, roleChanged };
            });
        } catch (error) {
            if (
                error instanceof PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(ERROR_MESSAGES.USER.EMAIL_TAKEN);
            }
            throw error;
        }
    }

    private buildUserUpdateData(dto: UpdateUserDto) {
        const data: Prisma.usersUpdateInput = {};
        if (dto.firstName !== undefined) {
            data.first_name = dto.firstName;
        }
        if (dto.lastName !== undefined) {
            data.last_name = dto.lastName;
        }
        if (dto.email !== undefined) {
            data.email = dto.email;
        }
        return data;
    }

    private async assertRoleUpdateAllowed(
        existing: {
            user_roles: { role_id: number; roles: { name: string } } | null;
        },
        roleId: number,
        ids: { userId: number; actorId: number },
    ): Promise<void> {
        if (ids.userId === ids.actorId) {
            throw new ForbiddenException(ERROR_MESSAGES.USER.SELF_ROLE_CHANGE);
        }

        await this.roles.assertInviteAssignableRole(roleId);

        const currentRole = existing.user_roles?.roles.name ?? null;
        if (
            currentRole !== SystemRole.ADMIN ||
            roleId === existing.user_roles?.role_id
        ) {
            return;
        }

        await this.roles.assertNotLastAdmin();
    }

    private resolveUserType(row: UserRow) {
        if (row.internals) {
            return UserType.INTERNAL;
        }
        if (row.patients) {
            return UserType.PATIENT;
        }
        return UserType.COUNSELOR;
    }

    private readonly toUserDto = (row: UserRow): UserDto => ({
        id: row.id,
        firstName: row.first_name,
        lastName: row.last_name,
        email: row.email,
        userType: this.resolveUserType(row),
        role: row.user_roles?.roles.name ?? null,
        roleId: row.user_roles?.role_id ?? null,
        mustChangePassword: row.must_change_password,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    });
}
