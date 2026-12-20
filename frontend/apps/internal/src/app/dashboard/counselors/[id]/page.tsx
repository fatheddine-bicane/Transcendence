import { notFound, redirect } from 'next/navigation';
import { CounselorReviewDetails } from '@/components/Counselors/CounselorReviewDetails';
import { requirePositiveIntId } from '@/lib/params.server';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { isNotFoundError } from '@/trpc/utils.server';

async function CounselorReviewPage(props: PageProps<'/dashboard/counselors/[id]'>) {
    const { id } = await props.params;
    const counselorId = requirePositiveIntId(id);

    const queryClient = getQueryClient();
    const me = await queryClient.query(trpc.auth.me.queryOptions());

    if (!hasPermission(me.permissions, Permission.COUNSELORS_REVIEW)) {
        redirect(routes.dashboard);
    }

    try {
        await queryClient.query(trpc.counselors.get.queryOptions({ id: counselorId }));
    } catch (error) {
        if (isNotFoundError(error)) {
            notFound();
        }
        throw error;
    }

    return (
        <HydrateClient>
            <main>
                <CounselorReviewDetails counselorId={counselorId} />
            </main>
        </HydrateClient>
    );
}

export default CounselorReviewPage;
