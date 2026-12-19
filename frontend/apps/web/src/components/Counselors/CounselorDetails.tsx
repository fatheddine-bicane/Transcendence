'use client';

import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { useSuspenseQuery } from '@tanstack/react-query';
import {
    ArrowLeft,
    BadgeCheck,
    BriefcaseBusiness,
    CalendarDays,
    Check,
    Languages,
} from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/components/ui/card';
import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';
import { useTRPC } from '@/trpc/client';
import { specialtyIconFor } from './specialty-icons';

const SESSION_MINUTES = 50;

type CounselorDetailsProps = {
    counselorId: number;
};

function CounselorDetails({ counselorId }: CounselorDetailsProps) {
    const t = useTranslations('counselorsPage.details');
    const tCard = useTranslations('counselorsPage.card');
    const format = useFormatter();
    const trpc = useTRPC();
    const { data: counselor } = useSuspenseQuery(
        trpc.counselors.get.queryOptions({ id: counselorId }),
    );
    const { data: slots } = useSuspenseQuery(
        trpc.slots.listByCounselor.queryOptions({ counselorId }),
    );

    const fullName = `${counselor.firstName} ${counselor.lastName}`;
    const languagesLabel = counselor.languages.join(', ');

    return (
        <div className="flex flex-col gap-5">
            <div className="pb-1">
                <Link
                    href={routes.counselors}
                    className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
                >
                    <ArrowLeft className="size-4.5" aria-hidden />
                    {t('back')}
                </Link>
            </div>

            <Card>
                <CardContent className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                        <div className="relative w-fit shrink-0">
                            {counselor.avatarUrl ? (
                                <div className="border-sidebar-border relative size-32 overflow-hidden rounded-2xl border">
                                    <Image
                                        src={counselor.avatarUrl}
                                        alt={fullName}
                                        width={128}
                                        height={128}
                                        className="size-full object-cover"
                                    />
                                </div>
                            ) : (
                                <div
                                    className="border-sidebar-border bg-primary-lighter text-primary flex size-32 items-center justify-center rounded-2xl border text-2xl font-semibold"
                                    aria-hidden
                                >
                                    {initials(counselor.firstName, counselor.lastName)}
                                </div>
                            )}
                        </div>

                        <div className="flex min-w-0 flex-col gap-2.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                                    {fullName}
                                </h1>
                                <p className="inline-flex items-center gap-1.5 rounded-full bg-[#edf5f5] px-3 py-1 text-xs font-medium tracking-[0.02em] text-[#346666]">
                                    <BadgeCheck className="size-4" aria-hidden />
                                    {tCard('verified')}
                                </p>
                            </div>

                            <p className="text-foreground text-lg font-semibold">
                                {counselor.title ?? tCard('role')}
                            </p>

                            <ul className="text-foreground flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm">
                                {counselor.expYears != null && (
                                    <li className="inline-flex items-center gap-1.5">
                                        <BriefcaseBusiness className="size-4.5" aria-hidden />
                                        {t('experience', { years: counselor.expYears })}
                                    </li>
                                )}
                                {languagesLabel && (
                                    <li className="inline-flex items-center gap-1.5">
                                        <Languages className="size-4.5" aria-hidden />
                                        {languagesLabel}
                                    </li>
                                )}
                            </ul>
                        </div>
                    </div>

                    <div className="flex flex-col items-stretch gap-4 sm:items-end">
                        <div className="text-start sm:text-end">
                            {counselor.price != null ? (
                                <p className="flex flex-wrap items-baseline gap-1.5 sm:justify-end">
                                    <span className="font-jakarta text-neutral-light text-2xl font-semibold">
                                        {tCard('priceAmount', { price: counselor.price })}
                                    </span>
                                    <span className="text-foreground text-sm">
                                        {t('priceDuration', { minutes: SESSION_MINUTES })}
                                    </span>
                                </p>
                            ) : (
                                <p className="text-foreground text-sm font-medium">
                                    {tCard('priceUnavailable')}
                                </p>
                            )}
                        </div>

                        <Button
                            type="button"
                            disabled
                            className="bg-primary hover:bg-primary/90 h-auto gap-2 rounded-xl px-6 py-3.5 text-sm font-medium text-white shadow-sm"
                        >
                            <CalendarDays className="size-5" aria-hidden />
                            {t('bookOnline')}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <div className="grid gap-6 pt-3 lg:grid-cols-12">
                <div className="flex flex-col gap-8 lg:col-span-8">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-xl">{t('aboutTitle')}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-foreground flex flex-col gap-4 text-base leading-6.5">
                            {counselor.aboutParagraphs.map((paragraph) => (
                                <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                            ))}
                        </CardContent>
                    </Card>

                    {counselor.specialties.length > 0 && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-xl">{t('specialtiesTitle')}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ul className="flex flex-wrap gap-3">
                                    {counselor.specialties.map((specialty, index) => {
                                        const SpecialtyIcon = specialtyIconFor(specialty, index);
                                        return (
                                            <li
                                                key={specialty}
                                                className="border-primary/40 bg-primary-lighter text-primary inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium"
                                            >
                                                <SpecialtyIcon className="size-4.5" aria-hidden />
                                                {specialty}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </CardContent>
                        </Card>
                    )}

                    {counselor.languages.length > 0 && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-xl">{t('languagesTitle')}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ul className="flex flex-wrap gap-3">
                                    {counselor.languages.map((language) => (
                                        <li
                                            key={language}
                                            className="border-primary/40 bg-primary-lighter text-primary inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium"
                                        >
                                            <Languages className="size-4.5" aria-hidden />
                                            {language}
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    )}

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-xl">{t('openSlotsTitle')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {slots.length > 0 ? (
                                <ul className="flex flex-col gap-3">
                                    {slots.map((slot) => {
                                        const start = new Date(slot.startTime);
                                        const end = new Date(slot.endTime);

                                        return (
                                            <li
                                                key={slot.slotId}
                                                className="border-sidebar-border bg-accent flex flex-col gap-0.5 rounded-xl border px-4 py-3"
                                            >
                                                <span className="text-neutral-light text-sm font-medium">
                                                    {format.dateTime(start, {
                                                        dateStyle: 'medium',
                                                        timeStyle: 'short',
                                                    })}
                                                </span>
                                                <span className="text-muted-foreground text-sm">
                                                    {t('slotUntil', {
                                                        time: format.dateTime(end, {
                                                            timeStyle: 'short',
                                                        }),
                                                    })}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p className="text-foreground text-sm">{t('noSlots')}</p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <aside className="flex flex-col gap-5 lg:col-span-4">
                    <Card size="sm">
                        <CardHeader>
                            <CardTitle className="text-lg">{t('pricingTitle')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ul className="flex flex-col gap-3">
                                <li className="flex items-center justify-between gap-3">
                                    <span className="text-foreground inline-flex items-center gap-2 text-sm">
                                        <Check className="text-primary size-4.5" aria-hidden />
                                        {t('pricingSession', { minutes: SESSION_MINUTES })}
                                    </span>
                                    {counselor.price != null && (
                                        <span className="text-neutral-light shrink-0 text-sm font-semibold">
                                            {tCard('priceAmount', { price: counselor.price })}
                                        </span>
                                    )}
                                </li>
                                <li className="text-foreground inline-flex items-center gap-2 text-sm">
                                    <Check className="text-primary size-4.5" aria-hidden />
                                    {t('pricingNoFees')}
                                </li>
                                <li className="text-foreground inline-flex items-center gap-2 text-sm">
                                    <Check className="text-primary size-4.5" aria-hidden />
                                    {t('pricingRematch')}
                                </li>
                            </ul>
                        </CardContent>
                    </Card>
                </aside>
            </div>
        </div>
    );
}

export { CounselorDetails };
