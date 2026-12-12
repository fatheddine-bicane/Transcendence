import { Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@repo/ui/components/ui/button';
import { UsersList } from '@/components/Users/UsersList';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { paginationInputSchema } from '@/validation/pagination';

const USERS_PAGE_SIZE = 20;

async function UsersPage(props: PageProps<'/dashboard/users'>) {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());
    const canRead = hasPermission(me.permissions, Permission.USERS_READ);
    const canInvite = hasPermission(me.permissions, Permission.USERS_INVITE);

    if (!canRead) {
        redirect(routes.dashboard);
    }

    const searchParams = await props.searchParams;
    const { page } = paginationInputSchema.parse(searchParams);

    await queryClient.query(trpc.users.list.queryOptions({ page, pageSize: USERS_PAGE_SIZE }));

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

                <UsersList page={page} pageSize={USERS_PAGE_SIZE} />
            </main>
        </HydrateClient>
    );
}

export default UsersPage;
