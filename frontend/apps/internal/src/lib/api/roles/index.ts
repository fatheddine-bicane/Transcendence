import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';

const ROLES_BASE = '/api/v1/roles';

export type RoleDto = {
    id: number;
    name: string;
    description: string | null;
    isSystem: boolean;
    permissions: string[];
    userCount: number;
    createdAt: string;
    updatedAt: string;
};

export type CreateRoleInput = {
    name: string;
    description?: string;
    permissionKeys: string[];
};

export type UpdateRoleInput = {
    name?: string;
    description?: string;
    permissionKeys?: string[];
};

export type ListRolesParams = {
    page?: number;
    pageSize?: number;
};

export type ListRolesResult = {
    roles: RoleDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

const component = 'internal.role';

async function listRoles(accessToken: string, params: ListRolesParams = {}) {
    return apiFetchAuth<ListRolesResult>(
        withQuery(ROLES_BASE, params),
        { method: 'GET', logger, caller: `${component}.list` },
        accessToken,
    );
}

async function getRole(accessToken: string, roleId: number) {
    return apiFetchAuth<{ role: RoleDto }>(
        `${ROLES_BASE}/${roleId}`,
        { method: 'GET', logger, caller: `${component}.get` },
        accessToken,
    );
}

async function createRole(accessToken: string, input: CreateRoleInput) {
    return apiFetchAuth<{ role: RoleDto }>(
        ROLES_BASE,
        { method: 'POST', logger, caller: `${component}.create`, body: input },
        accessToken,
    );
}

async function updateRole(accessToken: string, roleId: number, input: UpdateRoleInput) {
    return apiFetchAuth<{ role: RoleDto }>(
        `${ROLES_BASE}/${roleId}`,
        { method: 'PATCH', logger, caller: `${component}.update`, body: input },
        accessToken,
    );
}

async function deleteRole(accessToken: string, roleId: number) {
    return apiFetchAuth<undefined>(
        `${ROLES_BASE}/${roleId}`,
        { method: 'DELETE', logger, caller: `${component}.delete` },
        accessToken,
    );
}

export { listRoles, getRole, createRole, updateRole, deleteRole };
