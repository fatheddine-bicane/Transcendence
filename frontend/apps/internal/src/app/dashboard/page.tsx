import { Suspense } from 'react';
import { InternalDashboardContent } from '@/components/Dashboard/InternalDashboardContent';
import { InternalDashboardSkeleton } from '@/components/Dashboard/InternalDashboardSkeleton';
import { hasPermission, Permission } from '@/lib/permissions';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function Dashboard() {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    const prefetches: Promise<unknown>[] = [];

    if (hasPermission(me.permissions, Permission.COUNSELORS_REVIEW)) {
        prefetches.push(
            queryClient.query(trpc.counselors.pending.queryOptions({ status: 'PENDING' })),
            queryClient.query(trpc.counselors.pending.queryOptions({ status: 'RESUBMIT' })),
        );
    }

    if (hasPermission(me.permissions, Permission.USERS_READ)) {
        prefetches.push(
            queryClient.query(
                trpc.users.list.queryOptions({
                    page: 1,
                    sortBy: 'createdAt',
                    sortOrder: 'desc',
                }),
            ),
        );
    }

    if (hasPermission(me.permissions, Permission.ROLES_READ)) {
        prefetches.push(queryClient.query(trpc.roles.list.queryOptions({ page: 1 })));
    }

    if (hasPermission(me.permissions, Permission.USERS_INVITE)) {
        prefetches.push(queryClient.query(trpc.roles.listAll.queryOptions()));
    }

    await Promise.all(prefetches);

    return (
        <HydrateClient>
            <Suspense fallback={<InternalDashboardSkeleton />}>
                <InternalDashboardContent />
            </Suspense>
        </HydrateClient>
    );
}

export default Dashboard;
