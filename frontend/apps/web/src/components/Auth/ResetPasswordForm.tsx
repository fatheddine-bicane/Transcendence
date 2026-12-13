'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { FieldGroup } from '@repo/ui/components/ui/field';
import { useTRPC } from '@/trpc/client';
import { resetPasswordDefaultValues, useResetPasswordSchema } from '@/validation/reset-password';

type ResetPasswordFormProps = {
    token: string;
};

function ResetPasswordForm({ token }: ResetPasswordFormProps) {
    const t = useTranslations('resetPasswordPage');
    const formSchema = useResetPasswordSchema();
    const trpc = useTRPC();
    const [reset, setReset] = useState(false);

    const resetPasswordMutation = useMutation(trpc.auth.resetPassword.mutationOptions());

    const form = useAppForm({
        defaultValues: resetPasswordDefaultValues(token),
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await resetPasswordMutation.mutateAsync(value);
                    return null;
                } catch (error) {
                    return {
                        form: error instanceof TRPCClientError ? error.message : t('genericError'),
                    };
                }
            },
        },
        onSubmit: async () => {
            setReset(true);
        },
    });

    if (reset) {
        return (
            <div className="space-y-4">
                <p className="text-foreground text-sm leading-6">{t('success')}</p>
                <Link
                    href="/signin"
                    className="text-primary-light text-sm font-medium hover:underline"
                >
                    {t('signIn')}
                </Link>
            </div>
        );
    }

    return (
        <AppForm form={form}>
            <FieldGroup className="mt-5 gap-1.5">
                <form.FormSubmitError className="mb-2" />

                <form.AppField name="newPassword">
                    {(field) => (
                        <field.PasswordField
                            id="reset-password"
                            label={t('passwordLabel')}
                            autoComplete="new-password"
                            showPasswordLabel={t('showPassword')}
                            hidePasswordLabel={t('hidePassword')}
                        />
                    )}
                </form.AppField>

                <form.AppField name="confirmPassword">
                    {(field) => (
                        <field.PasswordField
                            id="reset-confirm-password"
                            className="mt-2"
                            label={t('confirmPasswordLabel')}
                            autoComplete="new-password"
                            showPasswordLabel={t('showPassword')}
                            hidePasswordLabel={t('hidePassword')}
                        />
                    )}
                </form.AppField>

                <div className="mt-8">
                    <form.SubmitButton
                        size="lg"
                        submittingLabel={t('submitting')}
                        className="bg-primary-light hover:bg-primary-light/90 h-auto w-full rounded-xl px-6 py-4 text-sm font-medium text-white shadow-md"
                    >
                        {t('submit')}
                    </form.SubmitButton>
                </div>
            </FieldGroup>
        </AppForm>
    );
}

export default ResetPasswordForm;
