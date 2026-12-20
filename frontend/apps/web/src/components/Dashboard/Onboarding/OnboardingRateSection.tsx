'use client';

import { useTranslations } from 'next-intl';
import { Wallet } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { Field, FieldError } from '@repo/ui/components/ui/field';
import { MAX_SESSION_PRICE, MIN_SESSION_PRICE, onboardingFormOpts } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

const OnboardingRateSection = withForm({
    ...onboardingFormOpts,
    props: {
        isEditable: true,
    },
    render: function Render({ form, isEditable }) {
        const t = useTranslations('counselorOnboardingPage.rate');

        return (
            <OnboardingSectionCard
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                icon={Wallet}
            >
                <form.AppField name="price">
                    {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        const price = field.state.value;
                        const sliderPercent = Math.min(
                            100,
                            Math.max(
                                0,
                                ((price - MIN_SESSION_PRICE) /
                                    (MAX_SESSION_PRICE - MIN_SESSION_PRICE)) *
                                    100,
                            ),
                        );

                        return (
                            <Field data-invalid={isInvalid || undefined} className="gap-3">
                                <div className="bg-accent flex flex-col gap-4 rounded-xl p-5">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-neutral-light text-lg font-semibold">
                                                {t('targetLabel')}
                                            </span>
                                            <span className="text-foreground text-sm">
                                                {t('targetHint')}
                                            </span>
                                        </div>
                                        <div className="flex items-baseline gap-1 rounded-xl bg-white px-5 py-1.5 shadow-xs">
                                            <span className="font-jakarta text-secondary text-2xl font-bold">
                                                {price}
                                            </span>
                                            <span className="text-foreground text-[11px] font-bold tracking-wide">
                                                {t('currency')}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2 pt-2">
                                        <input
                                            type="range"
                                            min={MIN_SESSION_PRICE}
                                            max={MAX_SESSION_PRICE}
                                            step={10}
                                            disabled={!isEditable}
                                            value={Math.min(
                                                MAX_SESSION_PRICE,
                                                Math.max(MIN_SESSION_PRICE, price),
                                            )}
                                            aria-label={t('sliderAria')}
                                            onChange={(event) =>
                                                field.handleChange(Number(event.target.value))
                                            }
                                            className="accent-secondary h-2 w-full cursor-pointer appearance-none rounded-lg disabled:cursor-not-allowed disabled:opacity-60"
                                            style={{
                                                background: `linear-gradient(to right, var(--secondary) 0%, var(--secondary) ${sliderPercent}%, #d9e3f6 ${sliderPercent}%, #d9e3f6 100%)`,
                                            }}
                                        />
                                        <div className="text-foreground flex justify-between text-xs font-medium">
                                            <span>{t('minLabel')}</span>
                                            <span>{t('medianLabel')}</span>
                                            <span>{t('maxLabel')}</span>
                                        </div>
                                    </div>
                                </div>
                                {isInvalid && <FieldError errors={field.state.meta.errors} />}
                            </Field>
                        );
                    }}
                </form.AppField>
            </OnboardingSectionCard>
        );
    },
});

export { OnboardingRateSection };
