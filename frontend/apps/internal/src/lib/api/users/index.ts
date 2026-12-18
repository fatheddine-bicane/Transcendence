import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';

const USERS_BASE = '/api/v1/users';

export type UserDto = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    userType: 'internal' | 'counselor' | 'patient';
    role: string | null;
    roleId: number | null;
    mustChangePassword: boolean;
    createdAt: string;
    updatedAt: string;
};

export type InviteUserInput = {
    email: string;
    firstName: string;
    lastName: string;
    roleId: number;
};

export type UpdateUserInput = {
    firstName?: string;
    lastName?: string;
    email?: string;
    roleId?: number;
};

export type ListUsersParams = {
    page?: number;
    pageSize?: number;
    q?: string;
    userType?: UserDto['userType'];
    roleId?: number;
    sortBy?: 'name' | 'email' | 'updatedAt' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
};

export type ListUsersResult = {
    users: UserDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

const component = 'internal.users';

async function listUsers(accessToken: string, params: ListUsersParams = {}) {
    return apiFetchAuth<ListUsersResult>(
        withQuery(USERS_BASE, params),
        { method: 'GET', logger, caller: `${component}.list` },
        accessToken,
    );
}

async function getUser(accessToken: string, userId: number) {
    return apiFetchAuth<{ user: UserDto }>(
        `${USERS_BASE}/${userId}`,
        { method: 'GET', logger, caller: `${component}.get` },
        accessToken,
    );
}

async function inviteUser(accessToken: string, input: InviteUserInput) {
    return apiFetchAuth<{ user: UserDto }>(
        `${USERS_BASE}/invite`,
        { method: 'POST', logger, caller: `${component}.invite`, body: input },
        accessToken,
    );
}

async function updateUser(accessToken: string, userId: number, input: UpdateUserInput) {
    return apiFetchAuth<{ user: UserDto }>(
        `${USERS_BASE}/${userId}`,
        { method: 'PATCH', logger, caller: `${component}.update`, body: input },
        accessToken,
    );
}

async function deleteUser(accessToken: string, userId: number) {
    return apiFetchAuth<undefined>(
        `${USERS_BASE}/${userId}`,
        { method: 'DELETE', logger, caller: `${component}.delete` },
        accessToken,
    );
}

async function resendInvite(accessToken: string, userId: number) {
    return apiFetchAuth<{ user: UserDto }>(
        `${USERS_BASE}/${userId}/resend-invite`,
        { method: 'POST', logger, caller: `${component}.resendInvite` },
        accessToken,
    );
}

export { listUsers, getUser, inviteUser, updateUser, deleteUser, resendInvite };
