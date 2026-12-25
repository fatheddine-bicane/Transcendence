'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Video } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { toast } from '@repo/ui/components/ui/toast';
import { AppointmentChatBox } from '@/components/Appointments/AppointmentChatBox';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Link } from '@/i18n/navigation';
import type { UserAppointmentDto } from '@/lib/api/appointments/types';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type AppointmentSessionViewProps = {
    appointment: UserAppointmentDto;
    viewer: 'patient' | 'counselor';
    currentUserId: number | null;
    socketUrl: string;
    socketToken: string | null;
    initialMeetLink?: string;
};

const SESSION_MINUTES = 50;

function AppointmentSessionView({
    appointment,
    viewer,
    currentUserId,
    socketUrl,
    socketToken,
    initialMeetLink,
}: AppointmentSessionViewProps) {
    const t = useTranslations('appointmentPage');
    const tAppointments = useTranslations('dashboardPage.appointments');
    const tCard = useTranslations('counselorsPage.card');
    const format = useFormatter();
    const trpc = useTRPC();
    const [meetLink, setMeetLink] = useState<string | null>(initialMeetLink ?? null);
    const isPatient = viewer === 'patient';
    const counselor = appointment.counselor;

    const joinMutation = useMutation(
        trpc.appointments.join.mutationOptions({
            onSuccess: (data) => {
                setMeetLink(data.meetLink);
            },
            onError: (error) => {
                toast.error(getClientErrorMessage(error, tAppointments('joinFailed')));
            },
        }),
    );

    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const endMs = end.getTime();
    const [sessionEnded, setSessionEnded] = useState(() => Date.now() > endMs);

    useEffect(() => {
        const remainingMs = endMs - Date.now();
        if (remainingMs > 2_147_483_647) {
            return;
        }
        const timer = setTimeout(() => setSessionEnded(true), Math.max(remainingMs, 0));
        return () => clearTimeout(timer);
    }, [endMs]);

    const canJoinSession = !sessionEnded;
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    const counselorName = counselor
        ? `${counselor.firstName} ${counselor.lastName}`.trim()
        : tAppointments('counselorLabel', { id: appointment.couselorId });
    const patient = appointment.patient;
    const patientName = patient
        ? `${patient.firstName} ${patient.lastName}`.trim()
        : tAppointments('patientLabel', { id: appointment.patientId });

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2">
                <Link
                    href={routes.dashboard}
                    className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-sm font-medium transition-colors"
                >
                    <ArrowLeft className="size-4" />
                    {t('backToDashboard')}
                </Link>
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
                    <p className="text-muted-foreground text-sm">
                        {whenLabel} · {t('sessionTag')}
                    </p>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-1">
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {isPatient ? t('counselorTitle') : t('patientTitle')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {!isPatient ? (
                                <>
                                    <div className="flex items-center gap-3.5">
                                        <UserAvatar
                                            profilePictureId={patient?.profilePictureId}
                                            fallback={
                                                patient
                                                    ? initials(patient.firstName, patient.lastName)
                                                    : `#${appointment.patientId}`
                                            }
                                            alt={patientName}
                                            size={64}
                                            className="size-16 text-base"
                                        />
                                        <div className="min-w-0 pt-px">
                                            <p className="text-neutral-light truncate text-lg leading-6.5 font-semibold">
                                                {patientName}
                                            </p>
                                            <p className="text-foreground text-sm leading-5">
                                                {t('patientTitle')}
                                            </p>
                                        </div>
                                    </div>

                                    {patient?.languages && patient.languages.length > 0 ? (
                                        <ul className="flex flex-wrap gap-1.5">
                                            {patient.languages.map((language) => (
                                                <li
                                                    key={language}
                                                    className="bg-background text-popover-foreground rounded-lg px-2.5 py-1 text-xs font-medium tracking-[0.02em]"
                                                >
                                                    {language}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}

                                    {patient?.primaryConcern ? (
                                        <ul className="flex flex-wrap gap-1.5">
                                            <li className="border-sidebar-border text-neutral-light rounded-full border px-2.75 py-0.75 text-xs font-medium tracking-[0.02em]">
                                                {patient.primaryConcern}
                                            </li>
                                        </ul>
                                    ) : null}

                                    {patient?.bio ? (
                                        <p className="text-foreground line-clamp-4 text-sm leading-5 italic">
                                            &ldquo;{patient.bio}&rdquo;
                                        </p>
                                    ) : null}
                                </>
                            ) : (
                                <>
                                    <div className="flex items-center gap-3.5">
                                        <UserAvatar
                                            profilePictureId={counselor?.profilePictureId}
                                            fallback={
                                                counselor
                                                    ? initials(
                                                          counselor.firstName,
                                                          counselor.lastName,
                                                      )
                                                    : `#${appointment.couselorId}`
                                            }
                                            alt={counselorName}
                                            size={64}
                                            className="size-16 text-base"
                                        />
                                        <div className="min-w-0 pt-px">
                                            <p className="bg-primary-lighter text-primary-light inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-[0.02em]">
                                                <Image
                                                    src="/icons/sgg-verified.svg"
                                                    alt=""
                                                    width={13}
                                                    height={12}
                                                    className="shrink-0"
                                                    aria-hidden
                                                />
                                                {tCard('verified')}
                                            </p>
                                            <p className="text-neutral-light mt-1 truncate text-lg leading-6.5 font-semibold">
                                                {counselorName}
                                            </p>
                                            <p className="text-foreground text-sm leading-5">
                                                {counselor?.title || tCard('role')}
                                            </p>
                                        </div>
                                    </div>

                                    {counselor?.expYears != null ? (
                                        <p className="text-foreground text-xs font-medium tracking-[0.02em]">
                                            {tCard('experience', { years: counselor.expYears })}
                                        </p>
                                    ) : null}

                                    {counselor?.languages && counselor.languages.length > 0 ? (
                                        <ul className="flex flex-wrap gap-1.5">
                                            {counselor.languages.map((language) => (
                                                <li
                                                    key={language}
                                                    className="bg-background text-popover-foreground rounded-lg px-2.5 py-1 text-xs font-medium tracking-[0.02em]"
                                                >
                                                    {language}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}

                                    {counselor?.specialties && counselor.specialties.length > 0 ? (
                                        <ul className="flex flex-wrap gap-1.5">
                                            {counselor.specialties.map((specialty) => (
                                                <li
                                                    key={specialty}
                                                    className="border-sidebar-border text-neutral-light rounded-full border px-2.75 py-0.75 text-xs font-medium tracking-[0.02em]"
                                                >
                                                    {specialty}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}

                                    {counselor?.bio ? (
                                        <p className="text-foreground line-clamp-3 text-sm leading-5 italic">
                                            &ldquo;{counselor.bio}&rdquo;
                                        </p>
                                    ) : null}

                                    <div className="border-sidebar-border flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                                        <div className="min-w-0">
                                            {counselor?.price != null ? (
                                                <p className="text-neutral-light text-base font-semibold">
                                                    {tCard('priceAmount', {
                                                        price: counselor.price,
                                                    })}
                                                    <span className="text-foreground text-xs font-normal">
                                                        {' '}
                                                        {tCard('priceDuration', {
                                                            minutes: SESSION_MINUTES,
                                                        })}
                                                    </span>
                                                </p>
                                            ) : (
                                                <p className="text-foreground text-xs font-medium">
                                                    {tCard('priceUnavailable')}
                                                </p>
                                            )}
                                        </div>

                                        <Link
                                            href={routes.counselor(appointment.couselorId)}
                                            className={buttonVariants({
                                                variant: 'outline',
                                                size: 'sm',
                                            })}
                                        >
                                            {t('viewCounselorProfile')}
                                        </Link>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Video className="size-4" />
                                {t('meetTitle')}
                            </CardTitle>
                            <CardDescription>
                                {meetLink ? t('meetDescription') : t('meetLinkMissing')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {!canJoinSession ? (
                                <p className="bg-muted text-muted-foreground rounded-lg px-3 py-2 text-sm">
                                    {t('sessionEnded')}
                                </p>
                            ) : meetLink ? (
                                <>
                                    <p className="bg-muted text-muted-foreground rounded-lg px-3 py-2 text-xs break-all">
                                        {meetLink}
                                    </p>
                                    <a
                                        href={meetLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={buttonVariants({
                                            size: 'lg',
                                            className: 'h-11 w-full gap-2 px-6',
                                        })}
                                    >
                                        {t('openMeetLink')}
                                        <ExternalLink className="size-4" />
                                    </a>
                                </>
                            ) : (
                                <Button
                                    type="button"
                                    size="lg"
                                    className="h-11 w-full gap-2 px-6"
                                    disabled={joinMutation.isPending}
                                    onClick={() =>
                                        joinMutation.mutate({ appointmentId: appointment.id })
                                    }
                                >
                                    <Video className="size-4" />
                                    {joinMutation.isPending
                                        ? t('gettingMeetLink')
                                        : t('getMeetLink')}
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <AppointmentChatBox
                    appointmentId={appointment.id}
                    currentUserId={currentUserId}
                    socketUrl={socketUrl}
                    socketToken={socketToken}
                    canSend={canJoinSession}
                />
            </div>
        </div>
    );
}

export { AppointmentSessionView };
