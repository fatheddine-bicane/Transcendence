import { Suspense } from 'react';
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
    const greetingPeriod = greetingPeriodForHour(new Date().getHours());

    await Promise.all([
        queryClient.query(trpc.appointments.mine.queryOptions()),
        queryClient.query(trpc.slots.mine.queryOptions()),
    ]);

    return (
        <HydrateClient>
            <Suspense fallback={<CounselorDashboardSkeleton />}>
                <CounselorDashboardContent greetingPeriod={greetingPeriod} />
            </Suspense>
        </HydrateClient>
    );
}

export { CounselorDashboard };
