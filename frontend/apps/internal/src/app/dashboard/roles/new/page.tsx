import { redirect } from 'next/navigation';
import { RoleForm } from '@/components/Roles/RoleForm';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function NewRolePage() {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());
    const canCreate = hasPermission(me.permissions, Permission.ROLES_CREATE);

    if (!canCreate) {
        const canRead = hasPermission(me.permissions, Permission.ROLES_READ);
        redirect(canRead ? routes.roles : routes.dashboard);
    }

    return (
        <HydrateClient>
            <main className="space-y-4">
                <div>
                    <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                        Create Role
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Define a custom role and choose its permissions.
                    </p>
                </div>
                <RoleForm mode="create" />
            </main>
        </HydrateClient>
    );
}

export default NewRolePage;
