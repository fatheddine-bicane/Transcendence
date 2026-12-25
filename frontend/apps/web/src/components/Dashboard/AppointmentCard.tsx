'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { buttonVariants } from '@repo/ui/components/ui/button';
import { CancelAppointmentButton } from '@/components/Dashboard/CancelAppointmentButton';
import { JoinAppointmentButton } from '@/components/Dashboard/JoinAppointmentButton';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Link } from '@/i18n/navigation';
import type { UserAppointmentDto } from '@/lib/api/appointments/types';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';

type AppointmentViewer = 'patient' | 'counselor';

type AppointmentCardProps = {
    appointment: UserAppointmentDto;
    viewer: AppointmentViewer;
};

function fullName(person: { firstName: string; lastName: string } | null | undefined) {
    if (person == null) {
        return null;
    }
    return `${person.firstName} ${person.lastName}`;
}

function partyIdForViewer(appointment: UserAppointmentDto, viewer: AppointmentViewer) {
    return viewer === 'counselor' ? appointment.patientId : appointment.couselorId;
}

function partyLabelForViewer(
    appointment: UserAppointmentDto,
    viewer: AppointmentViewer,
    counselor: { firstName: string; lastName: string } | null | undefined,
    labels: {
        patient: (id: number) => string;
        counselor: (id: number) => string;
    },
) {
    if (viewer === 'counselor') {
        return fullName(appointment.patient) ?? labels.patient(appointment.patientId);
    }

    return fullName(counselor) ?? labels.counselor(appointment.couselorId);
}

function AppointmentCard({ appointment, viewer }: AppointmentCardProps) {
    const t = useTranslations('dashboardPage.appointments');
    const format = useFormatter();
    const isPatient = viewer === 'patient';
    const counselor = appointment.counselor;

    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const endMs = end.getTime();
    const [isEnded, setIsEnded] = useState(() => Date.now() > endMs);

    useEffect(() => {
        const remainingMs = endMs - Date.now();
        if (remainingMs > 2_147_483_647) {
            return;
        }
        const timer = setTimeout(() => setIsEnded(true), Math.max(remainingMs, 0));
        return () => clearTimeout(timer);
    }, [endMs]);

    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    const partyId = partyIdForViewer(appointment, viewer);
    const partyLabel = partyLabelForViewer(appointment, viewer, counselor, {
        patient: (id) => t('patientLabel', { id }),
        counselor: (id) => t('counselorLabel', { id }),
    });
    const avatarLabel =
        isPatient && counselor != null
            ? initials(counselor.firstName, counselor.lastName)
            : !isPatient && appointment.patient != null
              ? initials(appointment.patient.firstName, appointment.patient.lastName)
              : `#${partyId}`;

    return (
        <li className="border-sidebar-border bg-muted/40 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                    profilePictureId={
                        isPatient
                            ? counselor?.profilePictureId
                            : appointment.patient?.profilePictureId
                    }
                    fallback={avatarLabel}
                    alt={partyLabel}
                    size={44}
                    className="size-11 border-0 text-sm"
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                    {isPatient ? (
                        <Link
                            href={routes.counselor(appointment.couselorId)}
                            className="text-neutral-light hover:text-primary truncate text-sm font-semibold transition-colors"
                        >
                            {partyLabel}
                        </Link>
                    ) : (
                        <span className="text-neutral-light truncate text-sm font-semibold">
                            {partyLabel}
                        </span>
                    )}
                    <span className="text-muted-foreground text-sm">{whenLabel}</span>
                    <span className="text-primary text-xs font-medium">{t('sessionTag')}</span>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                {isEnded ? (
                    <Link
                        href={routes.appointment(appointment.id)}
                        className={buttonVariants({
                            variant: 'outline',
                            size: 'sm',
                            className: 'gap-1.5',
                        })}
                    >
                        <Eye className="size-4" />
                        {t('viewCta')}
                    </Link>
                ) : (
                    <>
                        <JoinAppointmentButton appointmentId={appointment.id} />
                        <CancelAppointmentButton
                            appointmentId={appointment.id}
                            partyLabel={partyLabel}
                            whenLabel={whenLabel}
                        />
                    </>
                )}
            </div>
        </li>
    );
}

export { AppointmentCard };
export type { AppointmentViewer };
