'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, MessageSquare, Video } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { Skeleton } from '@repo/ui/components/ui/skeleton';
import { toast } from '@repo/ui/components/ui/toast';
import { Link } from '@/i18n/navigation';
import type { UserAppointmentDto } from '@/lib/api/appointments/types';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type AppointmentSessionViewProps = {
    appointment: UserAppointmentDto;
    initialMeetLink?: string;
};

function AppointmentSessionView({ appointment, initialMeetLink }: AppointmentSessionViewProps) {
    const t = useTranslations('appointmentPage');
    const tAppointments = useTranslations('dashboardPage.appointments');
    const format = useFormatter();
    const trpc = useTRPC();
    const [meetLink, setMeetLink] = useState<string | null>(initialMeetLink ?? null);

    const { data: counselor, isPending: isCounselorPending } = useQuery(
        trpc.counselors.get.queryOptions({ id: appointment.couselorId }),
    );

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
    const whenLabel = `${format.dateTime(start, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })} – ${format.dateTime(end, { timeStyle: 'short' })}`;

    const counselorName = counselor
        ? `${counselor.firstName} ${counselor.lastName}`.trim()
        : tAppointments('counselorLabel', { id: appointment.couselorId });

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
                            <CardTitle>{t('counselorTitle')}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {isCounselorPending && !counselor ? (
                                <div className="flex items-center gap-3">
                                    <Skeleton className="size-12 rounded-full" />
                                    <div className="space-y-2">
                                        <Skeleton className="h-4 w-36" />
                                        <Skeleton className="h-3 w-24" />
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex items-center gap-3">
                                        <div className="bg-primary-lighter text-primary flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                                            {counselor
                                                ? initials(counselor.firstName, counselor.lastName)
                                                : `#${appointment.couselorId}`}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">
                                                {counselorName}
                                            </p>
                                            {counselor?.title ? (
                                                <p className="text-muted-foreground truncate text-sm">
                                                    {counselor.title}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>

                                    {counselor?.specialties && counselor.specialties.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5">
                                            {counselor.specialties.map((specialty) => (
                                                <span
                                                    key={specialty}
                                                    className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs font-medium"
                                                >
                                                    {specialty}
                                                </span>
                                            ))}
                                        </div>
                                    ) : null}

                                    {counselor?.bio ? (
                                        <p className="text-muted-foreground line-clamp-4 text-sm">
                                            {counselor.bio}
                                        </p>
                                    ) : null}

                                    <Link
                                        href={routes.counselor(appointment.couselorId)}
                                        className={buttonVariants({
                                            variant: 'outline',
                                            size: 'sm',
                                        })}
                                    >
                                        {t('viewCounselorProfile')}
                                    </Link>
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
                            {meetLink ? (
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

                <Card className="flex flex-col lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <MessageSquare className="size-4" />
                            {t('chatTitle')}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-1">
                        <div className="border-border bg-muted/20 text-muted-foreground flex min-h-80 w-full flex-1 items-center justify-center rounded-xl border border-dashed p-6 text-center text-sm">
                            {t('chatPlaceholder')}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

export { AppointmentSessionView };
