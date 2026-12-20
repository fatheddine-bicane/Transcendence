'use client';

import { useTranslations } from 'next-intl';
import { Check, Clock, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@repo/ui/components/ui/card';
import { withForm } from '@repo/ui/components/form';
import { cn } from '@repo/ui/lib/utils';
import {
    computeOnboardingScore,
    onboardingFormOpts,
    STATUS_BADGE_CLASSNAMES,
    type OnboardingReviewStatus,
} from './constants';

const OnboardingHeader = withForm({
    ...onboardingFormOpts,
    props: {
        status: 'DRAFT' as OnboardingReviewStatus,
        uploadedDocCount: 0,
    },
    render: function Render({ form, status, uploadedDocCount }) {
        const t = useTranslations('counselorOnboardingPage');
        const badgeClassName = STATUS_BADGE_CLASSNAMES[status];

        return (
            <Card className="bg-background border-0 shadow-xs">
                <CardContent className="flex flex-col gap-8">
                    <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                        <div className="flex max-w-2xl flex-col gap-2">
                            <span
                                className={cn(
                                    'inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.05em] uppercase',
                                    badgeClassName,
                                )}
                            >
                                {status === 'PENDING' ? (
                                    <Clock className="size-3.5" aria-hidden />
                                ) : (
                                    <MonitorSmartphone className="size-3.5" aria-hidden />
                                )}
                                {t(`status.${status}.badge`)}
                            </span>
                            <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                                {t(`status.${status}.headline`)}
                            </h1>
                            <p className="text-foreground text-base leading-6">
                                {t(`status.${status}.subtitle`)}
                            </p>
                        </div>

                        <Card size="sm" className="min-w-[260px] shrink-0 border-0 shadow-xs">
                            <CardContent className="flex items-center gap-4">
                                <div className="bg-secondary-lighter text-secondary flex size-12 shrink-0 items-center justify-center rounded-xl">
                                    <ShieldCheck className="size-6" aria-hidden />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-foreground text-xs font-medium tracking-wide">
                                        {t('statusLabel')}
                                    </span>
                                    <span className="text-neutral-light text-lg leading-snug font-semibold">
                                        {t(`status.${status}.cardTitle`)}
                                    </span>
                                    <span className="text-secondary text-[11px] font-semibold tracking-wide">
                                        {t(`status.${status}.cardCaption`)}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <form.Subscribe
                        selector={(state) => ({
                            professionalTitle: state.values.professionalTitle,
                            licenseNumber: state.values.licenseNumber,
                            city: state.values.city,
                            price: state.values.price,
                            specialtyIds: state.values.specialtyIds,
                            languageIds: state.values.languageIds,
                        })}
                    >
                        {(values) => {
                            const score = computeOnboardingScore(values, uploadedDocCount);
                            return (
                                <div className="flex flex-col gap-2 pt-2">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-2">
                                            <span className="bg-secondary inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold text-white">
                                                <Check className="size-3.5" aria-hidden />
                                            </span>
                                            <span className="text-secondary text-sm font-semibold">
                                                {score.missingCount === 0
                                                    ? t('progressComplete')
                                                    : t('progressRemaining', {
                                                          count: score.missingCount,
                                                      })}
                                            </span>
                                        </div>
                                        <span className="text-foreground text-sm">
                                            {t('progressPercent', { percent: score.overallPct })}
                                        </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#d9e3f6]">
                                        <div
                                            className="bg-secondary h-full rounded-full transition-all duration-300"
                                            style={{ width: `${score.overallPct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        }}
                    </form.Subscribe>
                </CardContent>
            </Card>
        );
    },
});

export { OnboardingHeader };
