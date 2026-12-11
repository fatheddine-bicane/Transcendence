'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { hasPermission, Permission } from '@/lib/permissions';
import { RoleForm } from '@/components/Roles/RoleForm';
import { useTRPC } from '@/trpc/client';
import type { RoleFormPayload } from '@/validation/role';

type RoleEditorProps = {
    roleId: number;
};

function RoleEditor({ roleId }: RoleEditorProps) {
    const trpc = useTRPC();
    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());
    const { data: roleData } = useSuspenseQuery(trpc.roles.get.queryOptions({ id: roleId }));

    const role = roleData.role;
    const canUpdate = hasPermission(me.permissions, Permission.ROLES_UPDATE) && !role.isSystem;

    const initialValues: RoleFormPayload = {
        name: role.name,
        description: role.description ?? '',
        permissionKeys: role.permissions,
    };

    return (
        <div className="space-y-4">
            <div>
                <h1 className="font-jakarta text-2xl font-semibold tracking-tight capitalize">
                    {role.name}
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">
                    {role.isSystem
                        ? 'System roles are read-only. Permission sets change via seed/migrations.'
                        : 'Update the name, description, and permission set.'}
                </p>
            </div>
            <RoleForm
                mode="edit"
                roleId={role.id}
                readOnly={!canUpdate}
                initialValues={initialValues}
            />
        </div>
    );
}

export { RoleEditor };
