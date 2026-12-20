'use client';

import { useTranslations } from 'next-intl';
import { Check, Plus, Stethoscope } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { Button } from '@repo/ui/components/ui/button';
import { Field, FieldError } from '@repo/ui/components/ui/field';
import { cn } from '@repo/ui/lib/utils';
import type { CatalogItemDto } from '@/lib/api/catalog';
import { onboardingFormOpts } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

const OnboardingSpecialtiesSection = withForm({
    ...onboardingFormOpts,
    props: {
        specialties: [] as CatalogItemDto[],
        isEditable: true,
    },
    render: function Render({ form, specialties, isEditable }) {
        const t = useTranslations('counselorOnboardingPage.specialties');

        return (
            <OnboardingSectionCard
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                icon={Stethoscope}
            >
                <form.AppField name="specialtyIds">
                    {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        const toggleSpecialty = (id: number) => {
                            if (!isEditable) return;
                            const current = field.state.value;
                            field.handleChange(
                                current.includes(id)
                                    ? current.filter((item) => item !== id)
                                    : [...current, id],
                            );
                        };

                        return (
                            <Field data-invalid={isInvalid || undefined} className="gap-3">
                                <div className="flex flex-wrap gap-2.5 pt-1">
                                    {specialties.map((specialty) => {
                                        const selected = field.state.value.includes(specialty.id);
                                        return (
                                            <Button
                                                key={specialty.id}
                                                type="button"
                                                variant="ghost"
                                                disabled={!isEditable}
                                                aria-pressed={selected}
                                                onClick={() => toggleSpecialty(specialty.id)}
                                                className={cn(
                                                    'h-auto rounded-xl px-3 py-2 text-sm font-medium',
                                                    selected
                                                        ? 'bg-secondary-lighter text-secondary hover:bg-secondary-lighter/90 hover:text-secondary shadow-xs'
                                                        : 'bg-background text-neutral-light hover:bg-muted hover:text-neutral-light',
                                                )}
                                            >
                                                {selected ? (
                                                    <Check className="size-4" aria-hidden />
                                                ) : (
                                                    <Plus className="size-4" aria-hidden />
                                                )}
                                                {specialty.name}
                                            </Button>
                                        );
                                    })}
                                </div>
                                {isInvalid && <FieldError errors={field.state.meta.errors} />}
                            </Field>
                        );
                    }}
                </form.AppField>

                <form.AppField name="otherSpecialties">
                    {(field) => (
                        <field.TextField
                            id="onboarding-other-specialties"
                            label={t('otherLabel')}
                            placeholder={t('otherPlaceholder')}
                            disabled={!isEditable}
                            className="py-2.5"
                        />
                    )}
                </form.AppField>
            </OnboardingSectionCard>
        );
    },
});

export { OnboardingSpecialtiesSection };
