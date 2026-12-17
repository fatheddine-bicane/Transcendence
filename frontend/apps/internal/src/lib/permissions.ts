/** Client-side permission keys used for UI action gating (Nest remains authority). */

export const Permission = {
    USERS_READ: 'users:read',
    USERS_INVITE: 'users:invite',
    USERS_UPDATE: 'users:update',
    USERS_DELETE: 'users:delete',
    ROLES_READ: 'roles:read',
    ROLES_CREATE: 'roles:create',
    ROLES_UPDATE: 'roles:update',
    ROLES_DELETE: 'roles:delete',
    COUNSELORS_REVIEW: 'counselors:review',
    SLOTS_MANAGE: 'slots:manage',
    SLOTS_READ: 'slots:read',
    APPOINTMENTS_CREATE: 'appointments:create',
    APPOINTMENTS_CANCEL: 'appointments:cancel',
    APPOINTMENTS_READ: 'appointments:read',
    DOCUMENTS_UPLOAD: 'documents:upload',
    DOCUMENTS_READ: 'documents:read',
    DOCUMENTS_DOWNLOAD: 'documents:download',
    DOCUMENTS_DELETE: 'documents:delete',
} as const;

export type PermissionKey = (typeof Permission)[keyof typeof Permission];

export function hasPermission(
    permissions: readonly string[] | undefined,
    key: PermissionKey,
): boolean {
    return permissions?.includes(key) ?? false;
}
