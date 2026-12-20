import { redirect } from 'next/navigation';
import { PendingCounselorsList } from '@/components/Counselors/PendingCounselorsList';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { counselorReviewListQuerySchema } from '@/validation/counselor-review';

async function CounselorsPage(props: PageProps<'/dashboard/counselors'>) {
    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    if (!hasPermission(me.permissions, Permission.COUNSELORS_REVIEW)) {
        redirect(routes.dashboard);
    }

    const { status } = counselorReviewListQuerySchema.parse(await props.searchParams);

    await queryClient.query(trpc.counselors.pending.queryOptions({ status }));

    return (
        <HydrateClient>
            <main className="space-y-4">
                <div>
                    <h1 className="font-jakarta text-2xl font-semibold tracking-tight">
                        Counselor Reviews
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Review counselor applications across pending, resubmit, and rejected
                        statuses.
                    </p>
                </div>

                <PendingCounselorsList status={status} />
            </main>
        </HydrateClient>
    );
}

export default CounselorsPage;
