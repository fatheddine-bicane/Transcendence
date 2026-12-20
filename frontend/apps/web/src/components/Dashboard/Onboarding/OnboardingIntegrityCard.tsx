'use client';

import { useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/components/ui/card';
import { cn } from '@repo/ui/lib/utils';
import {
    computeOnboardingScore,
    onboardingFormOpts,
    SCORE_RING_CIRCUMFERENCE,
    SCORE_RING_RADIUS,
} from './constants';

const OnboardingIntegrityCard = withForm({
    ...onboardingFormOpts,
    props: {
        uploadedDocCount: 0,
    },
    render: function Render({ form, uploadedDocCount }) {
        const t = useTranslations('counselorOnboardingPage.integrity');

        return (
            <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4">
                <Card size="sm" className="border-0 shadow-xs lg:sticky lg:top-6">
                    <CardHeader className="flex-row items-center gap-2">
                        <ShieldCheck className="text-secondary size-5 shrink-0" aria-hidden />
                        <CardTitle className="text-lg">{t('title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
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
                                const ringOffset =
                                    SCORE_RING_CIRCUMFERENCE * (1 - score.overallPct / 100);

                                return (
                                    <div className="flex flex-col gap-5">
                                        <div className="flex items-center gap-5">
                                            <div className="relative flex size-20 shrink-0 items-center justify-center">
                                                <svg
                                                    className="size-20 -rotate-90"
                                                    viewBox="0 0 80 80"
                                                    aria-hidden
                                                >
                                                    <circle
                                                        cx="40"
                                                        cy="40"
                                                        r={SCORE_RING_RADIUS}
                                                        fill="none"
                                                        stroke="#d9e3f6"
                                                        strokeWidth="6"
                                                    />
                                                    <circle
                                                        cx="40"
                                                        cy="40"
                                                        r={SCORE_RING_RADIUS}
                                                        fill="none"
                                                        stroke="var(--secondary)"
                                                        strokeWidth="6"
                                                        strokeLinecap="round"
                                                        strokeDasharray={SCORE_RING_CIRCUMFERENCE}
                                                        strokeDashoffset={ringOffset}
                                                        className="transition-all duration-300"
                                                    />
                                                </svg>
                                                <span className="font-jakarta text-secondary absolute text-xl font-bold">
                                                    {score.overallPct}%
                                                </span>
                                            </div>

                                            <div className="flex flex-col gap-1">
                                                <p className="text-neutral-light text-sm font-semibold">
                                                    {score.missingCount === 0
                                                        ? t('readyTitle')
                                                        : t('incompleteTitle')}
                                                </p>
                                                <p className="text-foreground text-sm leading-5">
                                                    {score.missingCount === 0
                                                        ? t('readyBody')
                                                        : t('incompleteBody', {
                                                              count: score.missingCount,
                                                          })}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-background flex flex-col gap-2 rounded-xl p-3">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-neutral-light font-medium">
                                                    {t('identityDetails')}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'font-semibold',
                                                        score.identityPct === 100
                                                            ? 'text-secondary'
                                                            : 'text-ternary',
                                                    )}
                                                >
                                                    {score.identityPct}%
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-neutral-light font-medium">
                                                    {t('specialtiesLanguages')}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'font-semibold',
                                                        score.clinicalPct === 100
                                                            ? 'text-secondary'
                                                            : 'text-ternary',
                                                    )}
                                                >
                                                    {score.clinicalPct}%
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-neutral-light font-medium">
                                                    {t('documentVerifications')}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'font-semibold',
                                                        score.documentsPct === 100
                                                            ? 'text-secondary'
                                                            : 'text-ternary',
                                                    )}
                                                >
                                                    {score.documentsPct}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }}
                        </form.Subscribe>
                    </CardContent>
                </Card>
            </aside>
        );
    },
});

export { OnboardingIntegrityCard };
