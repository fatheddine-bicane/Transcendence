import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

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

const component = 'internal.permissions';

async function listPermissions(accessToken: string) {
    return apiFetchAuth<{ permissions: PermissionDto[] }>(
        PERMISSIONS_BASE,
        { method: 'GET', logger, caller: `${component}.list` },
        accessToken,
    );
}

async function listPermissionGroups(accessToken: string) {
    return apiFetchAuth<{ groups: PermissionGroupDto[] }>(
        `${PERMISSIONS_BASE}/groups`,
        { method: 'GET', logger, caller: `${component}.groups` },
        accessToken,
    );
}

export { listPermissions, listPermissionGroups };
