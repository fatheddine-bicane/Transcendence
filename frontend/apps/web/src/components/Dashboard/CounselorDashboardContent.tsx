'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
    BadgeCheck,
    CalendarClock,
    CalendarDays,
    ChevronRight,
    Lock,
    MonitorSmartphone,
} from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { AppointmentCard } from '@/components/Dashboard/AppointmentCard';
import { SlotCard } from '@/components/Dashboard/SlotCard';
import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';

type GreetingPeriod = 'morning' | 'afternoon' | 'evening';

type CounselorDashboardContentProps = {
    greetingPeriod: GreetingPeriod;
};

function CounselorDashboardContent({ greetingPeriod }: CounselorDashboardContentProps) {
    const t = useTranslations('dashboardPage.counselor');
    const tAppointments = useTranslations('dashboardPage.appointments');
    const tAvailability = useTranslations('availabilityPage');
    const trpc = useTRPC();

    const { data: appointments } = useSuspenseQuery(trpc.appointments.mine.queryOptions());
    const { data: slots } = useSuspenseQuery(trpc.slots.mine.queryOptions());

    const greeting = {
        morning: t('greeting.morning'),
        afternoon: t('greeting.afternoon'),
        evening: t('greeting.evening'),
    }[greetingPeriod];

    return (
        <main className="flex min-w-0 flex-col gap-8 overflow-x-clip pb-8">
            <Card>
                <CardHeader className="gap-3">
                    <div className="flex flex-wrap gap-2">
                        <span className="bg-primary-lighter text-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide">
                            <BadgeCheck className="size-4" aria-hidden />
                            {t('badgeVerified')}
                        </span>
                        <span className="bg-muted text-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide">
                            <MonitorSmartphone className="size-4" aria-hidden />
                            {t('badgeRemote')}
                        </span>
                    </div>
                    <CardTitle className="text-3xl tracking-tight">{greeting}</CardTitle>
                    <CardDescription className="text-foreground max-w-3xl text-base">
                        {t('subtitle')}
                    </CardDescription>
                </CardHeader>
            </Card>

            <div className="grid gap-6 sm:grid-cols-2">
                <Card size="sm" className="gap-1">
                    <CardContent className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-3">
                            <div className="bg-primary-lighter text-primary flex size-10 items-center justify-center rounded-xl">
                                <CalendarDays className="size-5" aria-hidden />
                            </div>
                            <span className="bg-primary-lighter text-primary rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide">
                                {t('kpiUpcomingBadge')}
                            </span>
                        </div>
                        <p className="text-foreground pt-2 text-sm">{t('kpiUpcomingLabel')}</p>
                        <p className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                            {appointments.length}
                        </p>
                    </CardContent>
                </Card>

                <Card size="sm" className="gap-1">
                    <CardContent className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-3">
                            <div className="bg-primary-lighter text-primary flex size-10 items-center justify-center rounded-xl">
                                <CalendarClock className="size-5" aria-hidden />
                            </div>
                            <span className="bg-muted text-foreground rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide">
                                {t('kpiSlotsBadge')}
                            </span>
                        </div>
                        <p className="text-foreground pt-2 text-sm">{t('kpiSlotsLabel')}</p>
                        <p className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                            {slots.length}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-xl">{tAppointments('title')}</CardTitle>
                            <CardDescription>
                                {tAppointments('descriptionCounselor')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {appointments.length === 0 && (
                                <p className="text-muted-foreground text-sm">
                                    {tAppointments('empty')}
                                </p>
                            )}
                            {appointments.length > 0 && (
                                <ul className="flex flex-col gap-3">
                                    {appointments.slice(0, 10).map((appointment) => (
                                        <AppointmentCard
                                            key={appointment.id}
                                            appointment={appointment}
                                            viewer="counselor"
                                        />
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
                    <Card size="sm">
                        <CardHeader>
                            <CardTitle className="text-lg">{tAvailability('listTitle')}</CardTitle>
                            <CardDescription>{tAvailability('listDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {slots.length === 0 && (
                                <p className="text-muted-foreground text-sm">
                                    {tAvailability('empty')}
                                </p>
                            )}
                            {slots.length > 0 && (
                                <ul className="flex flex-col gap-2">
                                    {slots.slice(0, 5).map((slot) => (
                                        <SlotCard
                                            key={slot.slotId}
                                            slot={slot}
                                            cancelVariant="ghost"
                                            iconOnly
                                            compact
                                        />
                                    ))}
                                </ul>
                            )}

                            {slots.length > 5 && (
                                <Button
                                    render={<Link href={routes.availability} />}
                                    nativeButton={false}
                                    variant="outline"
                                    size="sm"
                                >
                                    {t('viewAllSlots')}
                                </Button>
                            )}
                        </CardContent>
                    </Card>

                    <Card size="sm" className="gap-0 overflow-hidden py-0">
                        <div className="border-sidebar-border border-b px-5 py-4">
                            <CardTitle className="text-lg">{t('quickActionsTitle')}</CardTitle>
                        </div>
                        <Link
                            href={routes.availability}
                            className="hover:bg-muted/60 flex items-center justify-between gap-3 px-5 py-4 transition-colors"
                        >
                            <span className="text-neutral-light text-sm font-medium">
                                {t('manageAvailability')}
                            </span>
                            <ChevronRight className="text-muted-foreground size-4" aria-hidden />
                        </Link>
                    </Card>

                    <Card size="sm" className="bg-muted/50 gap-0">
                        <CardContent className="flex gap-3">
                            <Lock className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
                            <div className="flex flex-col gap-1">
                                <p className="text-neutral-light text-sm font-semibold">
                                    {t('cndpTitle')}
                                </p>
                                <p className="text-muted-foreground text-xs leading-5">
                                    {t('cndpBody')}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </aside>
            </div>
        </main>
    );
}

export { CounselorDashboardContent };
export type { GreetingPeriod };
