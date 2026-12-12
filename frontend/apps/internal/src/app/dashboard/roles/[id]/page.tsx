import { notFound, redirect } from 'next/navigation';
import { RoleEditor } from '@/components/Roles/RoleEditor';
import { requirePositiveIntId } from '@/lib/params.server';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { isNotFoundError } from '@/trpc/utils.server';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const roleId = requirePositiveIntId(id);

    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    if (!hasPermission(me.permissions, Permission.ROLES_READ)) {
        redirect(routes.dashboard);
    }

    try {
        await queryClient.query(trpc.roles.get.queryOptions({ id: roleId }));
    } catch (error) {
        if (isNotFoundError(error)) {
            notFound();
        }
        throw error;
    }

    return (
        <HydrateClient>
            <main>
                <RoleEditor roleId={roleId} />
            </main>
        </HydrateClient>
    );
}

export default EditRolePage;
