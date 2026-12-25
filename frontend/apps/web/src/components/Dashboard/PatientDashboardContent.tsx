'use client';

import {
    ArrowRight,
    CheckCircle2,
    HeartHandshake,
    MonitorSmartphone,
    RefreshCw,
    ShieldCheck,
    Sparkles,
} from 'lucide-react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { AppointmentCard } from '@/components/Dashboard/AppointmentCard';
import { SuggestedMatches } from '@/components/Counselors/SuggestedMatches';
import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';

function PatientDashboardContent() {
    const t = useTranslations('dashboardPage.patient');
    const tAppointments = useTranslations('dashboardPage.appointments');
    const trpc = useTRPC();
    const { data: preferences } = useSuspenseQuery(trpc.patients.preferences.queryOptions());
    const { data: appointments } = useSuspenseQuery(trpc.appointments.mine.queryOptions());
    const hasPreferences = preferences.primaryConcernId != null;

    return (
        <main className="flex min-w-0 flex-col gap-6 overflow-x-clip pb-8">
            <div className="bg-primary-lighter/70 flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3">
                <div className="text-foreground flex flex-wrap items-center gap-2 text-sm">
                    <CheckCircle2 className="text-primary size-5 shrink-0" aria-hidden />
                    <span className="text-primary font-semibold">{t('statusReady')}</span>
                    <span className="text-muted-foreground">•</span>
                    <span>{t('statusHub')}</span>
                </div>
                <div className="text-muted-foreground flex items-center gap-2 text-xs tracking-wide">
                    <span className="bg-primary size-2 rounded-full" aria-hidden />
                    {t('statusLive')}
                </div>
            </div>

            <section className="border-sidebar-border relative overflow-hidden rounded-2xl border bg-white p-6 shadow-[0px_4px_6px_-1px_#0000001a,0px_2px_4px_-2px_#0000001a] sm:p-10">
                <div
                    className="bg-primary-lighter/80 pointer-events-none absolute -inset-e-24 -top-24 size-72 rounded-full blur-3xl"
                    aria-hidden
                />
                <div className="relative flex flex-col gap-4">
                    <p className="bg-primary-lighter text-primary inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.06em] uppercase">
                        <ShieldCheck className="size-3.5" aria-hidden />
                        {t('heroBadge')}
                    </p>

                    <div className="flex items-start gap-4">
                        <div className="bg-primary flex size-14 shrink-0 items-center justify-center rounded-2xl shadow-sm sm:size-16">
                            <HeartHandshake className="size-8 text-white" aria-hidden />
                        </div>
                        <div className="min-w-0 space-y-1">
                            <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight sm:text-4xl">
                                {t('heroTitle')}
                            </h1>
                            <p className="text-foreground text-lg font-semibold">
                                {t('heroSubtitle')}
                            </p>
                        </div>
                    </div>

                    <p className="text-foreground max-w-2xl text-base leading-6">
                        {t('heroDescription')}
                    </p>

                    <ul className="flex flex-wrap gap-2 pt-1">
                        <li className="bg-muted text-neutral-light inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm">
                            <MonitorSmartphone className="text-primary size-4" aria-hidden />
                            {t('pillDownloads')}
                        </li>
                        <li className="bg-muted text-neutral-light inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm">
                            <RefreshCw className="text-primary size-4" aria-hidden />
                            {t('pillRematch')}
                        </li>
                        <li className="bg-muted text-neutral-light inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm">
                            <Sparkles className="text-primary size-4" aria-hidden />
                            {t('pillPrice')}
                        </li>
                    </ul>
                </div>
            </section>

            <Card>
                <CardHeader>
                    <CardTitle className="text-xl">{tAppointments('title')}</CardTitle>
                    <CardDescription>{tAppointments('descriptionPatient')}</CardDescription>
                </CardHeader>
                <CardContent>
                    {appointments.length === 0 && (
                        <p className="text-muted-foreground text-sm">{tAppointments('empty')}</p>
                    )}
                    {appointments.length > 0 && (
                        <ul className="flex flex-col gap-3">
                            {appointments.slice(0, 10).map((appointment) => (
                                <AppointmentCard
                                    key={appointment.id}
                                    appointment={appointment}
                                    viewer="patient"
                                />
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>

            <div className="flex min-w-0 flex-col gap-6 xl:flex-row">
                <div className="flex min-w-0 flex-1 flex-col gap-6">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                        <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                            {t('nextStepsTitle')}
                        </h2>
                        <p className="text-muted-foreground text-xs tracking-wide">
                            {hasPreferences ? t('nextStepsWithPrefs') : t('nextStepsNeedPrefs')}
                        </p>
                    </div>

                    {!hasPreferences ? (
                        <section className="border-primary/25 bg-primary-lighter/40 flex flex-col gap-4 rounded-2xl border p-6 shadow-[0px_2px_8px_-2px_#1f29370a]">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <p className="bg-primary inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] text-white uppercase">
                                        {t('prefsBadge')}
                                    </p>
                                    <h3 className="font-jakarta text-neutral-light text-xl font-semibold">
                                        {t('prefsTitle')}
                                    </h3>
                                    <p className="text-foreground max-w-xl text-sm leading-6">
                                        {t('prefsDescription')}
                                    </p>
                                </div>
                            </div>
                            <Button
                                type="button"
                                className="h-12 w-fit min-w-48 px-6"
                                nativeButton={false}
                                render={<Link href={routes.preferences} />}
                            >
                                {t('prefsCta')}
                                <ArrowRight className="icon-forward size-4" aria-hidden />
                            </Button>
                        </section>
                    ) : (
                        <>
                            <section className="border-sidebar-border flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a] sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0 space-y-1">
                                    <p className="bg-primary-lighter text-primary inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] uppercase">
                                        {t('careBadge')}
                                    </p>
                                    <h3 className="font-jakarta text-neutral-light text-lg font-semibold">
                                        {t('careTitle')}
                                    </h3>
                                    <p className="text-foreground text-sm">
                                        {t('careDescription')}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-11 w-fit shrink-0 px-5"
                                    nativeButton={false}
                                    render={<Link href={routes.counselors} />}
                                >
                                    {t('careCta')}
                                    <ArrowRight className="icon-forward size-4" aria-hidden />
                                </Button>
                            </section>

                            <SuggestedMatches />
                        </>
                    )}

                    <Button
                        type="button"
                        variant="outline"
                        className="border-sidebar-border h-14 w-full rounded-2xl bg-white text-base font-semibold"
                        nativeButton={false}
                        render={<Link href={routes.counselors} />}
                    >
                        {t('browseAll')}
                        <ArrowRight className="icon-forward size-4" aria-hidden />
                    </Button>
                </div>

                <aside className="flex w-full shrink-0 flex-col gap-5 xl:w-80">
                    <section className="border-sidebar-border rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
                        <h3 className="font-jakarta text-neutral-light text-lg font-semibold">
                            {t('pledgeTitle')}
                        </h3>
                        <p className="text-foreground mt-2 text-sm leading-6">{t('pledgeBody')}</p>
                        <ul className="mt-4 space-y-2.5">
                            <li className="text-foreground flex gap-2 text-sm leading-5">
                                <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" />
                                {t('trustLicensed')}
                            </li>
                            <li className="text-foreground flex gap-2 text-sm leading-5">
                                <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" />
                                {t('trustAnonymous')}
                            </li>
                            <li className="text-foreground flex gap-2 text-sm leading-5">
                                <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" />
                                {t('trustBilling')}
                            </li>
                        </ul>
                    </section>
                </aside>
            </div>

            <section className="border-sidebar-border flex flex-col gap-4 rounded-2xl border bg-white p-6 shadow-[0px_2px_8px_-2px_#1f29370a] sm:flex-row sm:items-center sm:justify-between">
                <p className="text-foreground max-w-xl text-base leading-6">{t('footerPrompt')}</p>
                <div className="flex flex-wrap gap-3">
                    {!hasPreferences ? (
                        <Button
                            type="button"
                            className="h-12 min-w-48 px-6"
                            nativeButton={false}
                            render={<Link href={routes.preferences} />}
                        >
                            {t('prefsCta')}
                            <ArrowRight className="icon-forward size-4" aria-hidden />
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            className="h-12 min-w-48 px-6"
                            nativeButton={false}
                            render={<Link href={routes.counselors} />}
                        >
                            {t('footerExplore')}
                            <ArrowRight className="icon-forward size-4" aria-hidden />
                        </Button>
                    )}
                </div>
            </section>
        </main>
    );
}

export { PatientDashboardContent };
