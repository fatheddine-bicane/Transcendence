'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { CancelAppointmentButton } from '@/components/Dashboard/CancelAppointmentButton';
import type { UserAppointmentDto } from '@/lib/api/appointments/types';

type AppointmentViewer = 'patient' | 'counselor';

type AppointmentCardProps = {
    appointment: UserAppointmentDto;
    viewer: AppointmentViewer;
};

function AppointmentCard({ appointment, viewer }: AppointmentCardProps) {
    const t = useTranslations('dashboardPage.appointments');
    const format = useFormatter();

    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const partyId = viewer === 'counselor' ? appointment.patientId : appointment.couselorId;
    const partyLabel =
        viewer === 'counselor'
            ? t('patientLabel', { id: appointment.patientId })
            : t('counselorLabel', { id: appointment.couselorId });
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    return (
        <li className="border-sidebar-border bg-muted/40 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
                <div className="bg-primary-lighter text-primary flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                    #{partyId}
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-neutral-light text-sm font-semibold">{partyLabel}</span>
                    <span className="text-muted-foreground text-sm">{whenLabel}</span>
                    <span className="text-primary text-xs font-medium">{t('sessionTag')}</span>
                </div>
            </div>

            <CancelAppointmentButton
                appointmentId={appointment.id}
                partyLabel={partyLabel}
                whenLabel={whenLabel}
            />
        </li>
    );
}

export { AppointmentCard };
export type { AppointmentViewer };
