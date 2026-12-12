'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { UserForm } from '@/components/Users/UserForm';
import { hasPermission, Permission } from '@/lib/permissions';
import { isInviteAssignableRole } from '@/validation/user';
import { useTRPC } from '@/trpc/client';

type UserEditorProps = {
    userId: number;
};

function UserEditor({ userId }: UserEditorProps) {
    const trpc = useTRPC();
    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());
    const { data: userData } = useSuspenseQuery(trpc.users.get.queryOptions({ id: userId }));

    const user = userData.user;
    const canUpdate = hasPermission(me.permissions, Permission.USERS_UPDATE);
    const canChangeRole =
        canUpdate && me.id !== user.id && (user.role == null || isInviteAssignableRole(user.role));

    return (
        <div className="space-y-4">
            <div>
                <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                    {user.firstName} {user.lastName}
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">
                    {canUpdate
                        ? 'Update profile details' + (canChangeRole ? ' and role assignment.' : '.')
                        : 'View user profile details.'}
                </p>
            </div>
            <UserForm
                userId={user.id}
                canUpdate={canUpdate}
                canChangeRole={canChangeRole}
                initialValues={{
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    roleId: user.roleId ?? undefined,
                }}
            />
        </div>
    );
}

export { UserEditor };
