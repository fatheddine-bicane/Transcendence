import { notFound, redirect } from 'next/navigation';
import { UserEditor } from '@/components/Users/UserEditor';
import { requirePositiveIntId } from '@/lib/params.server';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { isNotFoundError } from '@/trpc/utils.server';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function EditUserPage(props: PageProps<'/dashboard/users/[id]'>) {
    const { id } = await props.params;
    const userId = requirePositiveIntId(id);

    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    if (!hasPermission(me.permissions, Permission.USERS_READ)) {
        redirect(routes.dashboard);
    }

    try {
        await queryClient.query(trpc.users.get.queryOptions({ id: userId }));
    } catch (error) {
        if (isNotFoundError(error)) {
            notFound();
        }
        throw error;
    }

    if (hasPermission(me.permissions, Permission.USERS_UPDATE)) {
        await queryClient.query(trpc.roles.list.queryOptions({ page: 1, pageSize: 50 }));
    }

    return (
        <HydrateClient>
            <main>
                <UserEditor userId={userId} />
            </main>
        </HydrateClient>
    );
}

export default EditUserPage;
