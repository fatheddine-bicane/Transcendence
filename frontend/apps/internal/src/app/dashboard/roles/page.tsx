import { Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@repo/ui/components/ui/button';
import { RolesList } from '@/components/Roles/RolesList';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { paginationInputSchema } from '@/validation/pagination';

async function RolesPage(props: PageProps<'/dashboard/roles'>) {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());
    const canRead = hasPermission(me.permissions, Permission.ROLES_READ);
    const canCreate = hasPermission(me.permissions, Permission.ROLES_CREATE);

    if (!canRead) {
        redirect(routes.dashboard);
    }

    const searchParams = await props.searchParams;
    const { page } = paginationInputSchema.parse(searchParams);

    await queryClient.query(trpc.roles.list.queryOptions({ page }));

    return (
        <HydrateClient>
            <main className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                            Roles
                        </h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Manage custom roles and review system role permissions.
                        </p>
                    </div>
                    {canCreate && (
                        <Button
                            size="lg"
                            className="h-11 px-5"
                            nativeButton={false}
                            render={<Link href={routes.rolesNew} />}
                        >
                            <Plus />
                            Create Role
                        </Button>
                    )}
                </div>

                <RolesList page={page} />
            </main>
        </HydrateClient>
    );
}

export default RolesPage;
