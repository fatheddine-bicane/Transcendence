'use client';

import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { useTranslations } from 'next-intl';
import { Mail } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Button } from '@repo/ui/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { cn } from '@repo/ui/lib/utils';
import { useTRPC } from '@/trpc/client';
import { signUpDefaultValues, useSignUpSchema } from '@/validation/sign-up';

function SignUpForm() {
    const t = useTranslations('signUpPage');
    const formSchema = useSignUpSchema();
    const router = useRouter();
    const trpc = useTRPC();

    const signUpMutation = useMutation(trpc.auth.signUp.mutationOptions());

    const form = useAppForm({
        defaultValues: signUpDefaultValues,
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await signUpMutation.mutateAsync(value);
                    return null;
                } catch (error) {
                    return {
                        form: error instanceof TRPCClientError ? error.message : t('genericError'),
                    };
                }
            },
        },
        onSubmit: async () => {
            router.push('/verify-email');
        },
    });

    return (
        <AppForm form={form}>
            <FieldGroup className="mt-5 gap-1.5">
                <form.FormSubmitError className="mb-2" />

                <form.AppField name="userType">
                    {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        return (
                            <Field data-invalid={isInvalid || undefined}>
                                <FieldLabel>{t('userTypeLabel')}</FieldLabel>
                                <div className="grid grid-cols-2 gap-2">
                                    {(['patient', 'counselor'] as const).map((userType) => {
                                        const selected = field.state.value === userType;
                                        return (
                                            <Button
                                                key={userType}
                                                type="button"
                                                variant={selected ? 'default' : 'outline'}
                                                className={cn(
                                                    'h-auto py-3',
                                                    selected &&
                                                        'bg-primary-light hover:bg-primary-light/90',
                                                )}
                                                aria-pressed={selected}
                                                onClick={() => field.handleChange(userType)}
                                            >
                                                {userType === 'patient'
                                                    ? t('userTypePatient')
                                                    : t('userTypeCounselor')}
                                            </Button>
                                        );
                                    })}
                                </div>
                                {isInvalid ? <FieldError errors={field.state.meta.errors} /> : null}
                            </Field>
                        );
                    }}
                </form.AppField>

                <form.AppField name="firstName">
                    {(field) => (
                        <field.TextField
                            id="signup-first-name"
                            label={t('firstNameLabel')}
                            autoComplete="given-name"
                        />
                    )}
                </form.AppField>

                <form.AppField name="lastName">
                    {(field) => (
                        <field.TextField
                            id="signup-last-name"
                            label={t('lastNameLabel')}
                            autoComplete="family-name"
                        />
                    )}
                </form.AppField>

                <form.AppField name="email">
                    {(field) => (
                        <field.TextField
                            id="signup-email"
                            label={t('emailLabel')}
                            type="email"
                            autoComplete="email"
                            placeholder={t('emailPlaceholder')}
                            startIcon={<Mail />}
                        />
                    )}
                </form.AppField>

                <form.AppField name="password">
                    {(field) => (
                        <field.PasswordField
                            id="signup-password"
                            className="mt-2"
                            label={t('passwordLabel')}
                            autoComplete="new-password"
                            placeholder={t('passwordPlaceholder')}
                            showPasswordLabel={t('showPassword')}
                            hidePasswordLabel={t('hidePassword')}
                        />
                    )}
                </form.AppField>

                <form.AppField name="confirmPassword">
                    {(field) => (
                        <field.PasswordField
                            id="signup-confirm-password"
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

                <p className="text-muted-foreground pt-2 text-center text-sm">
                    {t('hasAccount')}{' '}
                    <Link href="/signin" className="text-primary-light font-medium hover:underline">
                        {t('signIn')}
                    </Link>
                </p>
            </FieldGroup>
        </AppForm>
    );
}

export default SignUpForm;
