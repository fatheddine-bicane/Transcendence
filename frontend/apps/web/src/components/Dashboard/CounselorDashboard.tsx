import { Suspense } from 'react';
import { CounesolorOnboarding } from '@/components/Dashboard/CounesolorOnboarding';
import { CounselorDashboardContent } from '@/components/Dashboard/CounselorDashboardContent';
import { CounselorDashboardSkeleton } from '@/components/Dashboard/CounselorDashboardSkeleton';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

function greetingPeriodForHour(hour: number) {
    if (hour < 12) return 'morning' as const;
    if (hour < 18) return 'afternoon' as const;
    return 'evening' as const;
}

async function CounselorDashboard() {
    const queryClient = getQueryClient();
    const review = await queryClient.query(trpc.counselors.myReview.queryOptions());

    if (review.review_status !== 'APPROVED') {
        await Promise.all([
            queryClient.query(trpc.catalog.specialties.queryOptions()),
            queryClient.query(trpc.catalog.languages.queryOptions()),
            queryClient.query(trpc.documents.approval.queryOptions()),
        ]);

        return (
            <HydrateClient>
                <Suspense fallback={<CounselorDashboardSkeleton />}>
                    <CounesolorOnboarding initialStatus={review.review_status} />
                </Suspense>
            </HydrateClient>
        );
    }

    await Promise.all([
        queryClient.query(trpc.appointments.mine.queryOptions()),
        queryClient.query(trpc.slots.mine.queryOptions()),
    ]);

    return (
        <HydrateClient>
            <Suspense fallback={<CounselorDashboardSkeleton />}>
                <CounselorDashboardContent
                    greetingPeriod={greetingPeriodForHour(new Date().getHours())}
                />
            </Suspense>
        </HydrateClient>
    );
}

export { CounselorDashboard };
