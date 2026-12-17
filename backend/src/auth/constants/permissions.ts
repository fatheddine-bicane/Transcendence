import { UserType } from '../../users/enums/user-type.enum.js';

export const Permission = {
    USERS_READ: 'users:read',
    USERS_INVITE: 'users:invite',
    USERS_UPDATE: 'users:update',
    USERS_DELETE: 'users:delete',
    ROLES_READ: 'roles:read',
    ROLES_CREATE: 'roles:create',
    ROLES_UPDATE: 'roles:update',
    ROLES_DELETE: 'roles:delete',
    COUNSELORS_SUBMIT: 'counselors:submit',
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

export const ALL_PERMISSION_KEYS: PermissionKey[] = Object.values(Permission);

/** Reserved for the admin system role; cannot be granted to custom roles. */
export const ADMIN_ONLY_PERMISSION_KEYS: PermissionKey[] = [
    Permission.ROLES_CREATE,
    Permission.ROLES_UPDATE,
    Permission.ROLES_DELETE,
];

export function isAdminOnlyPermissionKey(key: string): boolean {
    return ADMIN_ONLY_PERMISSION_KEYS.includes(key as PermissionKey);
}

export const SystemRole = {
    ADMIN: 'admin',
    MODERATOR: 'moderator',
    STAFF: 'staff',
    COUNSELOR: 'counselor',
    PATIENT: 'patient',
} as const;

export type SystemRoleName = (typeof SystemRole)[keyof typeof SystemRole];

export const SYSTEM_ROLE_PERMISSIONS: Record<SystemRoleName, PermissionKey[]> =
    {
        [SystemRole.ADMIN]: [...ALL_PERMISSION_KEYS],
        [SystemRole.MODERATOR]: [
            Permission.USERS_READ,
            Permission.USERS_INVITE,
            Permission.USERS_UPDATE,
            Permission.ROLES_READ,
            Permission.COUNSELORS_REVIEW,
            Permission.SLOTS_READ,
            Permission.APPOINTMENTS_READ,
            Permission.DOCUMENTS_READ,
            Permission.DOCUMENTS_DOWNLOAD,
        ],
        [SystemRole.STAFF]: [
            Permission.USERS_READ,
            Permission.ROLES_READ,
            Permission.SLOTS_READ,
            Permission.APPOINTMENTS_READ,
            Permission.DOCUMENTS_READ,
        ],
        [SystemRole.COUNSELOR]: [
            Permission.COUNSELORS_SUBMIT,
            Permission.SLOTS_MANAGE,
            Permission.SLOTS_READ,
            Permission.APPOINTMENTS_CANCEL,
            Permission.APPOINTMENTS_READ,
            Permission.DOCUMENTS_UPLOAD,
            Permission.DOCUMENTS_READ,
            Permission.DOCUMENTS_DOWNLOAD,
            Permission.DOCUMENTS_DELETE,
        ],
        [SystemRole.PATIENT]: [
            Permission.SLOTS_READ,
            Permission.APPOINTMENTS_CREATE,
            Permission.APPOINTMENTS_CANCEL,
            Permission.APPOINTMENTS_READ,
            Permission.DOCUMENTS_READ,
        ],
    };

/**
 * Domain prefix → UI section label (insertion order = catalog section order).
 * When adding a new feature domain, register its permission-group label here.
 */
export const PERMISSION_GROUP_LABELS = {
    users: 'Users',
    roles: 'Roles',
    counselors: 'Counselors',
    slots: 'Slots',
    appointments: 'Appointments',
    documents: 'Documents',
} as const;

export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
    [Permission.USERS_READ]: 'List and view all users',
    [Permission.USERS_INVITE]: 'Invite internal users',
    [Permission.USERS_UPDATE]: 'Update users',
    [Permission.USERS_DELETE]: 'Delete users',
    [Permission.ROLES_READ]: 'View roles',
    [Permission.ROLES_CREATE]: 'Create custom roles',
    [Permission.ROLES_UPDATE]: 'Update custom roles',
    [Permission.ROLES_DELETE]: 'Delete custom roles',
    [Permission.COUNSELORS_SUBMIT]:
        'Submit or resubmit your own counselor application',
    [Permission.COUNSELORS_REVIEW]:
        'Review counselor signup requests (approve or reject)',
    [Permission.SLOTS_MANAGE]: 'Create, update, and delete slots',
    [Permission.SLOTS_READ]: 'View counselor slots',
    [Permission.APPOINTMENTS_CREATE]: 'Book appointments',
    [Permission.APPOINTMENTS_CANCEL]: 'Cancel appointments',
    [Permission.APPOINTMENTS_READ]: 'View appointments',
    [Permission.DOCUMENTS_UPLOAD]: 'Upload documents',
    [Permission.DOCUMENTS_READ]: 'List documents',
    [Permission.DOCUMENTS_DOWNLOAD]: 'Download documents',
    [Permission.DOCUMENTS_DELETE]: 'Delete documents',
};

export const SYSTEM_ROLE_DESCRIPTIONS: Record<SystemRoleName, string> = {
    [SystemRole.ADMIN]: 'Full access to the internal portal',
    [SystemRole.MODERATOR]: 'Manage users without deleting or editing roles',
    [SystemRole.STAFF]: 'Read-only internal access',
    [SystemRole.COUNSELOR]: 'Counselor domain access',
    [SystemRole.PATIENT]: 'Patient domain access',
};

/** Default system role assigned on self-serve signup per portal type. */
export const DEFAULT_ROLE_BY_USER_TYPE: Record<UserType, SystemRoleName> = {
    [UserType.INTERNAL]: SystemRole.STAFF,
    [UserType.COUNSELOR]: SystemRole.COUNSELOR,
    [UserType.PATIENT]: SystemRole.PATIENT,
};
