'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { CounselorCreateSlotForm } from '@/components/Dashboard/CounselorCreateSlotForm';
import { SlotCard } from '@/components/Dashboard/SlotCard';
import { useTRPC } from '@/trpc/client';

function CounselorSlotsManager() {
    const t = useTranslations('availabilityPage');
    const trpc = useTRPC();

    const { data: slots } = useSuspenseQuery(trpc.slots.mine.queryOptions());

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl">{t('createTitle')}</CardTitle>
                    <CardDescription>{t('createDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
                    <CounselorCreateSlotForm />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-xl">{t('listTitle')}</CardTitle>
                    <CardDescription>{t('listDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
                    {slots.length === 0 && (
                        <p className="text-muted-foreground text-sm">{t('empty')}</p>
                    )}
                    {slots.length > 0 && (
                        <ul className="flex flex-col gap-3">
                            {slots.map((slot) => (
                                <SlotCard key={slot.slotId} slot={slot} />
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export { CounselorSlotsManager };
