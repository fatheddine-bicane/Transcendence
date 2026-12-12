/** Per-user role + permissions payload (`GET`/`SET`/`DEL`). */
export function rolesCacheUserKey(userId: number): string {
    return `roles:user:${userId}`;
}

/** Reverse index: Redis set of user ids that currently hold this role. */
export function rolesCacheRoleUsersKey(roleId: number): string {
    return `roles:role-users:${roleId}`;
}
