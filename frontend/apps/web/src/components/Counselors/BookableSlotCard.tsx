'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { BookAppointmentButton } from '@/components/Counselors/BookAppointmentButton';
import type { CounselorSlotDto } from '@/lib/api/slots/types';

type BookableSlotCardProps = {
    slot: CounselorSlotDto;
    counselorId: number;
};

function BookableSlotCard({ slot, counselorId }: BookableSlotCardProps) {
    const t = useTranslations('counselorsPage.details');
    const format = useFormatter();

    const start = new Date(slot.startTime);
    const end = new Date(slot.endTime);
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    return (
        <li className="border-sidebar-border bg-accent flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
                <span className="text-neutral-light text-sm font-medium">
                    {format.dateTime(start, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                    })}
                </span>
                <span className="text-muted-foreground text-sm">
                    {t('slotUntil', {
                        time: format.dateTime(end, { timeStyle: 'short' }),
                    })}
                </span>
            </div>
            <BookAppointmentButton
                slotId={slot.slotId}
                counselorId={counselorId}
                whenLabel={whenLabel}
            />
        </li>
    );
}

export { BookableSlotCard };
