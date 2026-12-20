'use client';

import { useTranslations } from 'next-intl';
import { BadgeCheck, BriefcaseBusiness } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { FieldDescription, FieldGroup } from '@repo/ui/components/ui/field';
import { cn } from '@repo/ui/lib/utils';
import { onboardingFormOpts } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

const OnboardingIdentitySection = withForm({
    ...onboardingFormOpts,
    props: {
        isEditable: true,
    },
    render: function Render({ form, isEditable }) {
        const t = useTranslations('counselorOnboardingPage.identity');

        return (
            <OnboardingSectionCard
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                icon={BriefcaseBusiness}
            >
                <FieldGroup className="grid gap-5 pt-1 sm:grid-cols-2">
                    <form.AppField name="professionalTitle">
                        {(field) => (
                            <field.TextField
                                id="onboarding-professional-title"
                                label={t('professionalTitleLabel')}
                                placeholder={t('professionalTitlePlaceholder')}
                                maxLength={150}
                                disabled={!isEditable}
                                className="py-2.5"
                            />
                        )}
                    </form.AppField>

                    <form.AppField name="expYears">
                        {(field) => (
                            <field.TextField
                                id="onboarding-exp-years"
                                label={t('expYearsLabel')}
                                type="number"
                                min={0}
                                step={1}
                                inputMode="numeric"
                                placeholder={t('expYearsPlaceholder')}
                                disabled={!isEditable}
                                className="py-2.5"
                            />
                        )}
                    </form.AppField>

                    <div className="flex flex-col gap-1.5">
                        <form.AppField name="licenseNumber">
                            {(field) => (
                                <field.TextField
                                    id="onboarding-license-number"
                                    label={t('licenseNumberLabel')}
                                    placeholder={t('licenseNumberPlaceholder')}
                                    maxLength={100}
                                    disabled={!isEditable}
                                    className="py-2.5"
                                    endIcon={
                                        <BadgeCheck
                                            className={cn(
                                                'size-4.5',
                                                field.state.value.trim().length > 0
                                                    ? 'text-secondary'
                                                    : 'text-muted-foreground/50',
                                            )}
                                            aria-hidden
                                        />
                                    }
                                />
                            )}
                        </form.AppField>
                        <FieldDescription className="text-xs">
                            {t('licenseNumberHint')}
                        </FieldDescription>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <form.AppField name="city">
                            {(field) => (
                                <field.TextField
                                    id="onboarding-city"
                                    label={t('cityLabel')}
                                    placeholder={t('cityPlaceholder')}
                                    maxLength={150}
                                    disabled={!isEditable}
                                    className="py-2.5"
                                />
                            )}
                        </form.AppField>
                        <FieldDescription className="text-xs">{t('cityHint')}</FieldDescription>
                    </div>
                </FieldGroup>
            </OnboardingSectionCard>
        );
    },
});

export { OnboardingIdentitySection };
