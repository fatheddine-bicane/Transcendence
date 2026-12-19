import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CounselorSlotsManager } from '@/components/Dashboard/CounselorSlotsManager';
import { CounselorSlotsManagerSkeleton } from '@/components/Dashboard/CounselorSlotsManagerSkeleton';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function AvailabilityPage() {
    const t = await getTranslations('availabilityPage');
    const queryClient = getQueryClient();
    await queryClient.query(trpc.slots.mine.queryOptions());

    return (
        <main className="flex flex-1 flex-col gap-6">
            <div className="flex flex-col gap-2">
                <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                    {t('title')}
                </h1>
                <p className="text-foreground max-w-2xl text-base leading-7">{t('description')}</p>
            </div>
            <HydrateClient>
                <Suspense fallback={<CounselorSlotsManagerSkeleton />}>
                    <CounselorSlotsManager />
                </Suspense>
            </HydrateClient>
        </main>
    );
}

export default AvailabilityPage;
