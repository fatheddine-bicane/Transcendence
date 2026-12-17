'use client';

import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { FieldGroup } from '@repo/ui/components/ui/field';
import { useSessionStorageValue } from '@repo/ui/hooks/use-session-storage-value';
import { CHANGE_PASSWORD_TOKEN_KEY } from '@/lib/constants';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { changePasswordDefaultValues, changePasswordSchema } from '@/validation/change-password';

function ChangePasswordForm() {
    const router = useRouter();
    const trpc = useTRPC();
    const changePasswordMutation = useMutation(trpc.auth.changePassword.mutationOptions());
    const { value: token, remove: removeToken } = useSessionStorageValue(CHANGE_PASSWORD_TOKEN_KEY);

    useEffect(() => {
        if (!token) {
            router.replace(routes.signIn);
        }
    }, [token, router]);

    const form = useAppForm({
        defaultValues: changePasswordDefaultValues,
        validators: {
            onSubmit: changePasswordSchema,
            onSubmitAsync: async ({ value }) => {
                if (!token) {
                    return { form: 'Sign in again to change your password.' };
                }
                try {
                    await changePasswordMutation.mutateAsync({
                        ...value,
                        token,
                    });
                    removeToken();
                    router.replace(routes.signIn);
                    return null;
                } catch (error) {
                    return { form: getClientErrorMessage(error) };
                }
            },
        },
    });

    if (!token) {
        return null;
    }

    return (
        <AppForm form={form}>
            <FieldGroup className="mt-5 gap-1.5">
                <form.FormSubmitError className="mb-2" />

                <form.AppField name="newPassword">
                    {(field) => (
                        <field.PasswordField
                            id="change-password-new"
                            label="New password"
                            autoComplete="new-password"
                            placeholder="Choose a new password"
                            showPasswordLabel="Show password"
                            hidePasswordLabel="Hide password"
                        />
                    )}
                </form.AppField>

                <form.AppField name="confirmPassword">
                    {(field) => (
                        <field.PasswordField
                            id="change-password-confirm"
                            className="mt-2"
                            label="Confirm password"
                            autoComplete="new-password"
                            placeholder="Confirm your new password"
                            showPasswordLabel="Show password"
                            hidePasswordLabel="Hide password"
                        />
                    )}
                </form.AppField>

                <div className="mt-8">
                    <form.SubmitButton
                        size="lg"
                        submittingLabel="Updating…"
                        className="bg-primary-light hover:bg-primary-light/90 h-auto w-full gap-2 rounded-xl px-6 py-4 text-sm font-medium whitespace-normal text-white shadow-md"
                    >
                        <Lock className="size-4 shrink-0" aria-hidden />
                        Set new password
                    </form.SubmitButton>
                </div>
            </FieldGroup>
        </AppForm>
    );
}

export { ChangePasswordForm };
