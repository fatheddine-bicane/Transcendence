'use client';

import { useSelector } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowRight, AtSign, Check, Lock, User } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Field, FieldError, FieldLabel } from '@repo/ui/components/ui/field';
import { Input } from '@repo/ui/components/ui/input';
import { cn } from '@repo/ui/lib/utils';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useRouter } from '@/i18n/navigation';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { useTRPC } from '@/trpc/client';
import {
    CITY_VALUES,
    getPasswordStrength,
    signUpDefaultValues,
    useSignUpSchema,
    type CityValue,
} from '@/validation/sign-up';
import { EmailVerificationPanel } from './EmailVerificationPanel';

const CITY_LABEL_KEYS = {
    casablanca: 'cityCasablanca',
    rabat: 'cityRabat',
    marrakech: 'cityMarrakech',
    fes: 'cityFes',
    tangier: 'cityTangier',
    agadir: 'cityAgadir',
    meknes: 'cityMeknes',
    oujda: 'cityOujda',
    kenitra: 'cityKenitra',
    tetouan: 'cityTetouan',
    other: 'cityOther',
} as const satisfies Record<CityValue, string>;

const STRENGTH_LABEL_KEYS = [
    'strengthEmpty',
    'strengthWeak',
    'strengthFair',
    'strengthGood',
    'strengthStrong',
] as const;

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
                        form: getClientErrorMessage(error, t('genericError')),
                    };
                }
            },
        },
        onSubmit: async () => {
            router.push('/dashboard');
        },
    });

    const email = useSelector(form.store, (state) => state.values.email);
    const password = useSelector(form.store, (state) => state.values.password);
    const strength = getPasswordStrength(password);

    return (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
                <div className="bg-sidebar relative flex flex-col gap-5 rounded-2xl p-6 shadow-sm sm:p-8">
                    <div className="flex items-center justify-between gap-3 pb-2">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="bg-primary-lighter text-primary-light font-jakarta flex size-9 shrink-0 items-center justify-center rounded-xl text-xl font-semibold">
                                1
                            </div>
                            <div className="min-w-0">
                                <h2 className="font-jakarta text-input text-xl font-semibold">
                                    {t('formTitle')}
                                </h2>
                                <p className="text-foreground text-sm">{t('formDescription')}</p>
                            </div>
                        </div>
                        <p className="bg-primary-lighter text-primary-light shrink-0 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold tracking-[0.06em] uppercase">
                            {t('confidentialBadge')}
                        </p>
                    </div>

                    <AppForm form={form}>
                        <div className="flex flex-col gap-3">
                            <form.FormSubmitError className="mb-1" />

                            <form.AppField name="displayName">
                                {(field) => {
                                    const isInvalid =
                                        field.state.meta.isTouched && !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={isInvalid || undefined}>
                                            <div className="flex items-center justify-between gap-3">
                                                <FieldLabel htmlFor="signup-display-name">
                                                    {t('displayNameLabel')}
                                                </FieldLabel>
                                                <span className="bg-primary-lighter text-primary-light rounded-full px-2 py-0.5 text-xs font-medium tracking-wide">
                                                    {t('aliasBadge')}
                                                </span>
                                            </div>
                                            <Input
                                                id="signup-display-name"
                                                name={field.name}
                                                value={field.state.value}
                                                onBlur={field.handleBlur}
                                                onChange={(event) =>
                                                    field.handleChange(event.target.value)
                                                }
                                                aria-invalid={isInvalid}
                                                autoComplete="name"
                                                placeholder={t('displayNamePlaceholder')}
                                                startIcon={<User />}
                                            />
                                            <p className="text-foreground text-sm leading-5">
                                                {t('displayNameHint')}
                                            </p>
                                            {isInvalid && (
                                                <FieldError errors={field.state.meta.errors} />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.AppField>

                            <form.AppField name="email">
                                {(field) => (
                                    <field.TextField
                                        id="signup-email"
                                        label={t('emailLabel')}
                                        type="email"
                                        autoComplete="email"
                                        placeholder={t('emailPlaceholder')}
                                        startIcon={<AtSign />}
                                    />
                                )}
                            </form.AppField>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <form.AppField name="phone">
                                    {(field) => {
                                        const isInvalid =
                                            field.state.meta.isTouched && !field.state.meta.isValid;
                                        return (
                                            <Field data-invalid={isInvalid || undefined}>
                                                <FieldLabel htmlFor="signup-phone">
                                                    {t('phoneLabel')}
                                                </FieldLabel>
                                                <div className="bg-accent flex overflow-hidden rounded-xl">
                                                    <div className="bg-muted text-input flex shrink-0 items-center gap-1 px-3 text-xs font-medium tracking-wide">
                                                        <span aria-hidden>🇲🇦</span>
                                                        <span>+212</span>
                                                    </div>
                                                    <Input
                                                        id="signup-phone"
                                                        name={field.name}
                                                        value={field.state.value}
                                                        onBlur={field.handleBlur}
                                                        onChange={(event) =>
                                                            field.handleChange(event.target.value)
                                                        }
                                                        aria-invalid={isInvalid}
                                                        type="tel"
                                                        autoComplete="tel-national"
                                                        inputMode="tel"
                                                        placeholder={t('phonePlaceholder')}
                                                        className="rounded-none bg-transparent"
                                                    />
                                                </div>
                                                <p className="text-foreground text-xs font-medium tracking-wide">
                                                    {t('phoneHint')}
                                                </p>
                                                {isInvalid && (
                                                    <FieldError errors={field.state.meta.errors} />
                                                )}
                                            </Field>
                                        );
                                    }}
                                </form.AppField>

                                <form.AppField name="city">
                                    {(field) => {
                                        const isInvalid =
                                            field.state.meta.isTouched && !field.state.meta.isValid;
                                        return (
                                            <Field data-invalid={isInvalid || undefined}>
                                                <FieldLabel htmlFor="signup-city">
                                                    {t('cityLabel')}
                                                </FieldLabel>
                                                <FilterSelect
                                                    id="signup-city"
                                                    label={t('cityLabel')}
                                                    value={field.state.value}
                                                    startIcon={null}
                                                    className="sm:w-full"
                                                    triggerClassName="bg-accent text-input focus-visible:ring-primary-light/30 data-[size=default]:h-auto h-auto border-0 px-4 py-4 text-base"
                                                    contentClassName="bg-accent"
                                                    options={CITY_VALUES.map((city) => ({
                                                        value: city,
                                                        label: t(CITY_LABEL_KEYS[city]),
                                                    }))}
                                                    onValueChange={(value) =>
                                                        field.handleChange(value)
                                                    }
                                                />
                                                <p className="text-foreground text-xs font-medium tracking-wide">
                                                    {t('cityHint')}
                                                </p>
                                                {isInvalid && (
                                                    <FieldError errors={field.state.meta.errors} />
                                                )}
                                            </Field>
                                        );
                                    }}
                                </form.AppField>
                            </div>

                            <form.AppField name="password">
                                {(field) => (
                                    <field.PasswordField
                                        id="signup-password"
                                        label={t('passwordLabel')}
                                        autoComplete="new-password"
                                        placeholder={t('passwordPlaceholder')}
                                        showPasswordLabel={t('showPassword')}
                                        hidePasswordLabel={t('hidePassword')}
                                        startIcon={<Lock />}
                                    />
                                )}
                            </form.AppField>

                            <div className="flex flex-col gap-1 pt-1">
                                <div className="flex items-center justify-between gap-3">
                                    <p className="text-foreground text-xs font-medium tracking-wide">
                                        {t('passwordStrength')}
                                    </p>
                                    <p className="text-primary-light text-xs font-medium tracking-wide">
                                        {t(STRENGTH_LABEL_KEYS[strength])}
                                    </p>
                                </div>
                                <div className="bg-muted flex h-1.5 gap-1 overflow-hidden rounded-full">
                                    {Array.from({ length: 4 }, (_, index) => (
                                        <div
                                            key={index}
                                            className={cn(
                                                'h-full flex-1 rounded-full',
                                                index < strength ? 'bg-primary' : 'bg-transparent',
                                            )}
                                        />
                                    ))}
                                </div>
                            </div>

                            <form.AppField name="confirmPassword">
                                {(field) => (
                                    <field.PasswordField
                                        id="signup-confirm-password"
                                        label={t('confirmPasswordLabel')}
                                        autoComplete="new-password"
                                        placeholder={t('confirmPasswordPlaceholder')}
                                        showPasswordLabel={t('showPassword')}
                                        hidePasswordLabel={t('hidePassword')}
                                        startIcon={<Check />}
                                    />
                                )}
                            </form.AppField>

                            <form.AppField name="acceptTerms">
                                {(field) => {
                                    const isInvalid =
                                        field.state.meta.isTouched && !field.state.meta.isValid;
                                    return (
                                        <Field
                                            data-invalid={isInvalid || undefined}
                                            className="gap-2"
                                        >
                                            <field.CheckboxField
                                                id="signup-terms"
                                                className="bg-muted/80 items-start rounded-xl p-3.5"
                                                label={
                                                    <span className="text-foreground text-sm leading-tight">
                                                        {t.rich('termsLabel', {
                                                            standards: (chunks) => (
                                                                <span className="text-input font-medium">
                                                                    {chunks}
                                                                </span>
                                                            ),
                                                            terms: (chunks) => (
                                                                <span className="text-input font-medium">
                                                                    {chunks}
                                                                </span>
                                                            ),
                                                        })}
                                                    </span>
                                                }
                                            />
                                            {isInvalid && (
                                                <FieldError errors={field.state.meta.errors} />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.AppField>

                            <div className="pt-2">
                                <form.SubmitButton
                                    size="lg"
                                    submittingLabel={t('submitting')}
                                    className="bg-primary hover:bg-primary/90 font-jakarta h-auto w-full gap-2 rounded-xl px-6 py-3.5 text-xl font-semibold whitespace-normal text-white shadow-md"
                                >
                                    {t('submit')}
                                    <ArrowRight className="size-3.5 shrink-0" aria-hidden />
                                </form.SubmitButton>
                            </div>
                        </div>
                    </AppForm>
                </div>
            </div>

            <aside className="flex min-w-0 flex-col gap-5 lg:col-span-5">
                <EmailVerificationPanel email={email} />
            </aside>
        </div>
    );
}

export default SignUpForm;
