import { notFound } from 'next/navigation';
import { CounselorDetails } from '@/components/Counselors/CounselorDetails';
import { requirePositiveIntId } from '@/lib/params.server';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { isNotFoundError } from '@/trpc/utils.server';

async function CounselorDetailsPage({ params }: PageProps<'/[locale]/dashboard/counselors/[id]'>) {
    const { id } = await params;
    const counselorId = requirePositiveIntId(id);
    const queryClient = getQueryClient();

    try {
        await Promise.all([
            queryClient.query(trpc.counselors.get.queryOptions({ id: counselorId })),
            queryClient.query(trpc.slots.listByCounselor.queryOptions({ counselorId })),
        ]);
    } catch (error) {
        if (isNotFoundError(error)) {
            notFound();
        }
        throw error;
    }

    return (
        <HydrateClient>
            <CounselorDetails counselorId={counselorId} />
        </HydrateClient>
    );
}

export default CounselorDetailsPage;
