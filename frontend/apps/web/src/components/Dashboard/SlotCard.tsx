'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { CancelSlotButton } from '@/components/Dashboard/CancelSlotButton';
import type { CounselorSlotDto } from '@/lib/api/slots/types';
import { cn } from '@repo/ui/lib/utils';

type SlotCardProps = {
    slot: CounselorSlotDto;
    cancelVariant?: 'outline' | 'ghost' | 'destructive';
    iconOnly?: boolean;
    compact?: boolean;
};

function SlotCard({
    slot,
    cancelVariant = 'outline',
    iconOnly = false,
    compact = false,
}: SlotCardProps) {
    const t = useTranslations('availabilityPage');
    const format = useFormatter();

    const start = new Date(slot.startTime);
    const end = new Date(slot.endTime);
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    return (
        <li
            className={cn(
                'border-sidebar-border flex rounded-xl border',
                compact
                    ? 'items-center justify-between gap-2 px-3 py-2.5'
                    : 'flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
            )}
        >
            <div className={cn('flex flex-col', compact ? 'min-w-0' : 'gap-0.5')}>
                <span
                    className={cn(
                        'text-neutral-light font-medium',
                        compact ? 'truncate text-sm' : 'text-sm',
                    )}
                >
                    {format.dateTime(start, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                    })}
                </span>
                <span className={cn('text-muted-foreground', compact ? 'text-xs' : 'text-sm')}>
                    {t('until', {
                        time: format.dateTime(end, { timeStyle: 'short' }),
                    })}
                </span>
            </div>
            <CancelSlotButton
                slotId={slot.slotId}
                whenLabel={whenLabel}
                variant={cancelVariant}
                iconOnly={iconOnly}
            />
        </li>
    );
}

export { SlotCard };
