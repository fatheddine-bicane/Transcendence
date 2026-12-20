'use client';

import { useTranslations } from 'next-intl';
import { ArrowRight, Loader2, Scale } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { FieldError } from '@repo/ui/components/ui/field';
import { onboardingFormOpts, type OnboardingReviewStatus } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

const OnboardingAffirmationSection = withForm({
    ...onboardingFormOpts,
    props: {
        status: 'DRAFT' as OnboardingReviewStatus,
        isEditable: true,
    },
    render: function Render({ form, status, isEditable }) {
        const t = useTranslations('counselorOnboardingPage.affirmation');

        return (
            <OnboardingSectionCard eyebrow={t('eyebrow')} title={t('title')} icon={Scale}>
                {status === 'DRAFT' && (
                    <div className="bg-background flex flex-col gap-3 rounded-xl p-5">
                        <form.AppField name="credentialsConfirmed">
                            {(field) => {
                                const isInvalid =
                                    field.state.meta.isTouched && !field.state.meta.isValid;
                                return (
                                    <div className="flex flex-col gap-1">
                                        <field.CheckboxField
                                            id="onboarding-credentials-confirmed"
                                            className="[&_[data-slot=checkbox]]:data-checked:border-secondary [&_[data-slot=checkbox]]:data-checked:bg-secondary [&_[data-slot=field-label]]:text-neutral-light items-start [&_[data-slot=checkbox]]:mt-0.5 [&_[data-slot=checkbox]]:size-5 [&_[data-slot=field-label]]:text-sm [&_[data-slot=field-label]]:leading-5 [&_[data-slot=field-label]]:font-normal"
                                            label={t('credentialsLabel')}
                                        />
                                        {isInvalid && (
                                            <FieldError
                                                className="ps-8"
                                                errors={field.state.meta.errors}
                                            />
                                        )}
                                    </div>
                                );
                            }}
                        </form.AppField>

                        <form.AppField name="privacyPolicyAccepted">
                            {(field) => {
                                const isInvalid =
                                    field.state.meta.isTouched && !field.state.meta.isValid;
                                return (
                                    <div className="flex flex-col gap-1">
                                        <field.CheckboxField
                                            id="onboarding-privacy-policy"
                                            className="[&_[data-slot=checkbox]]:data-checked:border-secondary [&_[data-slot=checkbox]]:data-checked:bg-secondary [&_[data-slot=field-label]]:text-foreground items-start [&_[data-slot=checkbox]]:mt-0.5 [&_[data-slot=checkbox]]:size-5 [&_[data-slot=field-label]]:text-sm [&_[data-slot=field-label]]:leading-5 [&_[data-slot=field-label]]:font-normal"
                                            label={t('privacyLabel')}
                                        />
                                        {isInvalid && (
                                            <FieldError
                                                className="ps-8"
                                                errors={field.state.meta.errors}
                                            />
                                        )}
                                    </div>
                                );
                            }}
                        </form.AppField>
                    </div>
                )}

                <form.FormSubmitError />

                {isEditable ? (
                    <div className="flex items-center justify-end pt-2">
                        <form.SubmitButton
                            submittingLabel={
                                <>
                                    <Loader2 className="size-4 animate-spin" aria-hidden />
                                    {t('submitting')}
                                </>
                            }
                            className="bg-secondary hover:bg-secondary/90 h-11 rounded-xl px-8 text-sm font-semibold text-white shadow-sm"
                        >
                            {status === 'RESUBMIT' ? t('resubmit') : t('submit')}
                            <ArrowRight className="icon-forward size-4" aria-hidden />
                        </form.SubmitButton>
                    </div>
                ) : (
                    <p className="text-foreground bg-background rounded-xl p-4 text-sm">
                        {status === 'PENDING' ? t('lockedPending') : t('lockedRejected')}
                    </p>
                )}
            </OnboardingSectionCard>
        );
    },
});

export { OnboardingAffirmationSection };
