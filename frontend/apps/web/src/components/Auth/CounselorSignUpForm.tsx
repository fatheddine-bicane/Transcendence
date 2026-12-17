'use client';

import { useTranslations } from 'next-intl';
import { Lock, User } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { FieldGroup } from '@repo/ui/components/ui/field';
import {
    counselorSignUpDefaultValues,
    useCounselorSignUpSchema,
} from '@/validation/counselor-sign-up';

function CounselorSignUpForm() {
    const t = useTranslations('counselorSignUpPage');
    const formSchema = useCounselorSignUpSchema();

    const form = useAppForm({
        defaultValues: counselorSignUpDefaultValues,
        validators: {
            onSubmit: formSchema,
        },
        onSubmit: async () => {
            // Shell only — API wiring comes later.
        },
    });

    return (
        <AppForm form={form}>
            <FieldGroup className="gap-3">
                <form.AppField name="firstName">
                    {(field) => (
                        <field.TextField
                            id="counselor-signup-first-name"
                            label={t('firstNameLabel')}
                            autoComplete="given-name"
                            placeholder={t('firstNamePlaceholder')}
                            startIcon={<User />}
                        />
                    )}
                </form.AppField>

                <form.AppField name="lastName">
                    {(field) => (
                        <field.TextField
                            id="counselor-signup-last-name"
                            label={t('lastNameLabel')}
                            autoComplete="family-name"
                            placeholder={t('lastNamePlaceholder')}
                            startIcon={<User />}
                        />
                    )}
                </form.AppField>

                <form.AppField name="password">
                    {(field) => (
                        <field.PasswordField
                            id="counselor-signup-password"
                            label={t('passwordLabel')}
                            autoComplete="new-password"
                            placeholder={t('passwordPlaceholder')}
                            showPasswordLabel={t('showPassword')}
                            hidePasswordLabel={t('hidePassword')}
                            startIcon={<Lock />}
                        />
                    )}
                </form.AppField>

                <div className="pt-2">
                    <form.SubmitButton
                        size="lg"
                        submittingLabel={t('submitting')}
                        className="bg-secondary hover:bg-secondary/90 font-jakarta h-auto w-full rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-md"
                    >
                        {t('submit')}
                    </form.SubmitButton>
                </div>
            </FieldGroup>
        </AppForm>
    );
}

export default CounselorSignUpForm;
