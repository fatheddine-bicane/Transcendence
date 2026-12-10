import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';

const PERMISSIONS_BASE = '/api/v1/permissions';

export type PermissionDto = {
    id: number;
    key: string;
    description: string | null;
};

export type PermissionGroupDto = {
    id: string;
    label: string;
    permissions: PermissionDto[];
};

async function listPermissions(accessToken: string) {
    return apiFetchAuth<{ permissions: PermissionDto[] }>(
        PERMISSIONS_BASE,
        { method: 'GET' },
        accessToken,
    );
}

async function listPermissionGroups(accessToken: string) {
    return apiFetchAuth<{ groups: PermissionGroupDto[] }>(
        `${PERMISSIONS_BASE}/groups`,
        { method: 'GET' },
        accessToken,
    );
}

export { listPermissions, listPermissionGroups };
