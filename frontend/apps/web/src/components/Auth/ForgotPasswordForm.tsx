'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { useTranslations } from 'next-intl';
import { Mail } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { FieldGroup } from '@repo/ui/components/ui/field';
import { useTRPC } from '@/trpc/client';
import { forgotPasswordDefaultValues, useForgotPasswordSchema } from '@/validation/forgot-password';

function ForgotPasswordForm() {
    const t = useTranslations('forgotPasswordPage');
    const formSchema = useForgotPasswordSchema();
    const trpc = useTRPC();
    const [sent, setSent] = useState(false);

    const forgotPasswordMutation = useMutation(trpc.auth.forgotPassword.mutationOptions());

    const form = useAppForm({
        defaultValues: forgotPasswordDefaultValues,
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await forgotPasswordMutation.mutateAsync(value);
                    return null;
                } catch (error) {
                    return {
                        form: error instanceof TRPCClientError ? error.message : t('genericError'),
                    };
                }
            },
        },
        onSubmit: async () => {
            setSent(true);
        },
    });

    if (sent) {
        return <p className="text-foreground text-sm leading-6">{t('success')}</p>;
    }

    return (
        <AppForm form={form}>
            <FieldGroup className="mt-5 gap-1.5">
                <form.FormSubmitError className="mb-2" />

                <form.AppField name="email">
                    {(field) => (
                        <field.TextField
                            id="forgot-email"
                            label={t('emailLabel')}
                            type="email"
                            autoComplete="email"
                            startIcon={<Mail />}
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

export default ForgotPasswordForm;
