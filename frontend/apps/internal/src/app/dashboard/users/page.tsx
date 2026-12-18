import { Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@repo/ui/components/ui/button';
import { UsersList } from '@/components/Users/UsersList';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { listUsersInputSchema } from '@/validation/list-users';

async function UsersPage(props: PageProps<'/dashboard/users'>) {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());
    const canRead = hasPermission(me.permissions, Permission.USERS_READ);
    const canInvite = hasPermission(me.permissions, Permission.USERS_INVITE);

    if (!canRead) {
        redirect(routes.dashboard);
    }

    const searchParams = await props.searchParams;
    const filters = listUsersInputSchema.parse(searchParams);

    await Promise.all([
        queryClient.query(trpc.users.list.queryOptions(filters)),
        queryClient.query(trpc.roles.listAll.queryOptions()),
    ]);

    return (
        <HydrateClient>
            <main className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                            Users
                        </h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Browse all users and invite internal staff to the portal.
                        </p>
                    </div>
                    {canInvite && (
                        <Button nativeButton={false} render={<Link href={routes.usersInvite} />}>
                            <Plus />
                            Invite user
                        </Button>
                    )}
                </div>

                <UsersList filters={filters} />
            </main>
        </HydrateClient>
    );
}

export default UsersPage;
