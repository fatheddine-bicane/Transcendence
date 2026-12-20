'use client';

import { useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';
import { withForm } from '@repo/ui/components/form';
import { Checkbox } from '@repo/ui/components/ui/checkbox';
import { Field, FieldError } from '@repo/ui/components/ui/field';
import { Label } from '@repo/ui/components/ui/label';
import { cn } from '@repo/ui/lib/utils';
import type { CatalogItemDto } from '@/lib/api/catalog';
import { onboardingFormOpts } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

const OnboardingLanguagesSection = withForm({
    ...onboardingFormOpts,
    props: {
        languages: [] as CatalogItemDto[],
        isEditable: true,
    },
    render: function Render({ form, languages, isEditable }) {
        const t = useTranslations('counselorOnboardingPage.languages');

        return (
            <OnboardingSectionCard
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
                icon={Languages}
            >
                <form.AppField name="languageIds">
                    {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        const toggleLanguage = (id: number) => {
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
                                <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
                                    {languages.map((language) => {
                                        const selected = field.state.value.includes(language.id);
                                        return (
                                            <Label
                                                key={language.id}
                                                className={cn(
                                                    'flex min-h-[50px] cursor-pointer items-center justify-between gap-3 rounded-xl p-3 text-base font-semibold transition-colors',
                                                    !isEditable && 'cursor-not-allowed opacity-60',
                                                    selected
                                                        ? 'bg-secondary-lighter text-secondary shadow-xs'
                                                        : 'bg-background text-neutral-light hover:bg-muted',
                                                )}
                                            >
                                                <span>{language.name}</span>
                                                <Checkbox
                                                    checked={selected}
                                                    disabled={!isEditable}
                                                    onCheckedChange={() =>
                                                        toggleLanguage(language.id)
                                                    }
                                                    className="data-checked:border-secondary data-checked:bg-secondary size-5"
                                                />
                                            </Label>
                                        );
                                    })}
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

export { OnboardingLanguagesSection };
