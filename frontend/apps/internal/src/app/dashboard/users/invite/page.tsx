import { redirect } from 'next/navigation';
import { InviteUserForm } from '@/components/Users/InviteUserForm';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function InviteUserPage() {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    if (!hasPermission(me.permissions, Permission.USERS_INVITE)) {
        redirect(routes.users);
    }

    await queryClient.query(trpc.roles.list.queryOptions({ page: 1, pageSize: 50 }));

    return (
        <HydrateClient>
            <main className="space-y-4">
                <div>
                    <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                        Invite user
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Create an internal account with a temporary password sent by email.
                    </p>
                </div>
                <InviteUserForm />
            </main>
        </HydrateClient>
    );
}

export default InviteUserPage;
