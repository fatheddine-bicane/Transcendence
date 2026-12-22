'use client';

import { useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { CancelAppointmentButton } from '@/components/Dashboard/CancelAppointmentButton';
import { JoinAppointmentButton } from '@/components/Dashboard/JoinAppointmentButton';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Link } from '@/i18n/navigation';
import type { UserAppointmentDto } from '@/lib/api/appointments/types';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';
import { useTRPC } from '@/trpc/client';
import { Skeleton } from '@repo/ui/components/ui/skeleton';

type AppointmentViewer = 'patient' | 'counselor';

type AppointmentCardProps = {
    appointment: UserAppointmentDto;
    viewer: AppointmentViewer;
};

function counselorFullName(counselor: { firstName: string; lastName: string } | null | undefined) {
    if (counselor == null) {
        return null;
    }
    return `${counselor.firstName} ${counselor.lastName}`;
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
        return labels.patient(appointment.patientId);
    }

    return counselorFullName(counselor) ?? labels.counselor(appointment.couselorId);
}

function AppointmentCard({ appointment, viewer }: AppointmentCardProps) {
    const t = useTranslations('dashboardPage.appointments');
    const format = useFormatter();
    const trpc = useTRPC();
    const isPatient = viewer === 'patient';

    const { data: counselor, isPending } = useQuery(
        trpc.counselors.get.queryOptions({ id: appointment.couselorId }, { enabled: isPatient }),
    );

    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    const isCounselorLoading = isPatient && isPending && counselor == null;
    const partyId = partyIdForViewer(appointment, viewer);
    const partyLabel = partyLabelForViewer(appointment, viewer, counselor, {
        patient: (id) => t('patientLabel', { id }),
        counselor: (id) => t('counselorLabel', { id }),
    });
    const avatarLabel =
        isPatient && counselor != null
            ? initials(counselor.firstName, counselor.lastName)
            : `#${partyId}`;

    return (
        <li className="border-sidebar-border bg-muted/40 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
                {isCounselorLoading ? (
                    <Skeleton className="size-11 shrink-0 rounded-full" />
                ) : (
                    <UserAvatar
                        profilePictureId={isPatient ? counselor?.profilePictureId : null}
                        fallback={avatarLabel}
                        alt={partyLabel}
                        size={44}
                        className="size-11 border-0 text-sm"
                    />
                )}
                <div className="flex min-w-0 flex-col gap-0.5">
                    {isCounselorLoading ? (
                        <Skeleton className="h-4 w-36" />
                    ) : isPatient ? (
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
                <JoinAppointmentButton appointmentId={appointment.id} />
                <CancelAppointmentButton
                    appointmentId={appointment.id}
                    partyLabel={partyLabel}
                    whenLabel={whenLabel}
                />
            </div>
        </li>
    );
}

export { AppointmentCard };
export type { AppointmentViewer };
