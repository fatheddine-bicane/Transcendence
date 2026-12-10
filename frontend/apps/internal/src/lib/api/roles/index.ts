import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';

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

async function listRoles(accessToken: string) {
    return apiFetchAuth<{ roles: RoleDto[] }>(ROLES_BASE, { method: 'GET' }, accessToken);
}

async function getRole(accessToken: string, roleId: number) {
    return apiFetchAuth<{ role: RoleDto }>(
        `${ROLES_BASE}/${roleId}`,
        { method: 'GET' },
        accessToken,
    );
}

async function createRole(accessToken: string, input: CreateRoleInput) {
    return apiFetchAuth<{ role: RoleDto }>(
        ROLES_BASE,
        { method: 'POST', body: input },
        accessToken,
    );
}

async function updateRole(accessToken: string, roleId: number, input: UpdateRoleInput) {
    return apiFetchAuth<{ role: RoleDto }>(
        `${ROLES_BASE}/${roleId}`,
        { method: 'PATCH', body: input },
        accessToken,
    );
}

async function deleteRole(accessToken: string, roleId: number) {
    return apiFetchAuth<undefined>(`${ROLES_BASE}/${roleId}`, { method: 'DELETE' }, accessToken);
}

export { listRoles, getRole, createRole, updateRole, deleteRole };
