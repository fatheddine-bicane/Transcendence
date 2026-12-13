'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { ResendInviteButton } from '@/components/Users/ResendInviteButton';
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
    const canInvite = hasPermission(me.permissions, Permission.USERS_INVITE);
    const canChangeRole =
        canUpdate && me.id !== user.id && (user.role == null || isInviteAssignableRole(user.role));
    const showResend = canInvite && user.mustChangePassword && user.userType === 'internal';

    let description = 'View user profile details.';
    if (canUpdate && canChangeRole) {
        description = 'Update profile details and role assignment.';
    } else if (canUpdate) {
        description = 'Update profile details.';
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                        {user.firstName} {user.lastName}
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">{description}</p>
                </div>
                {showResend && <ResendInviteButton user={{ id: user.id, email: user.email }} />}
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
