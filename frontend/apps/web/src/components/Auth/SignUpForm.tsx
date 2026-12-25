'use client';

import { useSelector } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowRight, AtSign, Check, Lock, Shield, User } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Field, FieldError, FieldLabel } from '@repo/ui/components/ui/field';
import { Input } from '@repo/ui/components/ui/input';
import { cn } from '@repo/ui/lib/utils';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { Link, useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { useTRPC } from '@/trpc/client';
import {
    CITY_VALUES,
    CITY_LABEL_KEYS,
    getPasswordStrength,
    signUpDefaultValues,
    useSignUpSchema,
    type SignUpUserType,
} from '@/validation/sign-up';

const STRENGTH_LABEL_KEYS = [
    'strengthEmpty',
    'strengthWeak',
    'strengthFair',
    'strengthGood',
    'strengthStrong',
] as const;

type SignUpFormProps = {
    userType?: SignUpUserType;
};

function SignUpForm({ userType = 'patient' }: SignUpFormProps) {
    const t = useTranslations('signUpPage');
    const profileLabels = useTranslations('profilePage.profile');
    const formSchema = useSignUpSchema(userType);
    const router = useRouter();
    const trpc = useTRPC();

    const signUpMutation = useMutation(trpc.auth.signUp.mutationOptions());

    const form = useAppForm({
        defaultValues: signUpDefaultValues,
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await signUpMutation.mutateAsync({ ...value, userType });
                    return null;
                } catch (error) {
                    return {
                        form: getClientErrorMessage(error, t('genericError')),
                    };
                }
            },
        },
        onSubmit: async () => {
            router.push(routes.dashboard);
        },
    });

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

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <form.AppField name="firstName">
                                    {(field) => (
                                        <field.TextField
                                            id="signup-first-name"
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
                                            id="signup-last-name"
                                            label={t('lastNameLabel')}
                                            autoComplete="family-name"
                                            placeholder={t('lastNamePlaceholder')}
                                            startIcon={<User />}
                                        />
                                    )}
                                </form.AppField>
                            </div>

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
                                <form.AppField name="gender">
                                    {(field) => {
                                        const isInvalid =
                                            field.state.meta.isTouched && !field.state.meta.isValid;
                                        const genderOptions = [
                                            ...(userType === 'counselor'
                                                ? []
                                                : [
                                                      {
                                                          value: 'UNSET',
                                                          label: profileLabels('genderUnset'),
                                                      },
                                                  ]),
                                            {
                                                value: 'FEMALE',
                                                label: profileLabels('genderFemale'),
                                            },
                                            {
                                                value: 'MALE',
                                                label: profileLabels('genderMale'),
                                            },
                                            {
                                                value: 'OTHER',
                                                label: profileLabels('genderOther'),
                                            },
                                        ] as const;

                                        return (
                                            <Field data-invalid={isInvalid || undefined}>
                                                <FieldLabel htmlFor="signup-gender">
                                                    {profileLabels('genderLabel')}
                                                </FieldLabel>
                                                <FilterSelect
                                                    id="signup-gender"
                                                    label={profileLabels('genderLabel')}
                                                    value={
                                                        field.state.value ||
                                                        (userType === 'counselor'
                                                            ? profileLabels('genderLabel')
                                                            : 'UNSET')
                                                    }
                                                    startIcon={null}
                                                    className="sm:w-full"
                                                    triggerClassName="bg-accent text-input focus-visible:ring-primary-light/30 data-[size=default]:h-auto h-auto border-0 px-4 py-4 text-base"
                                                    contentClassName="bg-accent"
                                                    options={genderOptions}
                                                    onValueChange={(value) =>
                                                        field.handleChange(
                                                            (value === 'UNSET'
                                                                ? ''
                                                                : value) as typeof field.state.value,
                                                        )
                                                    }
                                                />
                                                {isInvalid && (
                                                    <FieldError errors={field.state.meta.errors} />
                                                )}
                                            </Field>
                                        );
                                    }}
                                </form.AppField>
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
                                                                <Link
                                                                    href="/terms"
                                                                    target="_blank"
                                                                    className="text-input font-medium underline underline-offset-2"
                                                                >
                                                                    {chunks}
                                                                </Link>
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
                <div className="bg-background flex flex-col gap-3 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center gap-2">
                        <Shield className="text-primary-light size-4 shrink-0" aria-hidden />
                        <h3 className="font-jakarta text-input text-xl font-semibold">
                            {t('discretionTitle')}
                        </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                        <div className="flex items-start gap-2.5">
                            <div className="bg-primary-lighter flex size-6 shrink-0 items-center justify-center rounded-full">
                                <Check className="text-primary-light size-3" aria-hidden />
                            </div>
                            <div className="min-w-0">
                                <p className="text-input text-xs font-semibold tracking-wide">
                                    {t('discretion1Title')}
                                </p>
                                <p className="text-foreground text-sm leading-5">
                                    {t('discretion1Body')}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                            <div className="bg-primary-lighter flex size-6 shrink-0 items-center justify-center rounded-full">
                                <Check className="text-primary-light size-3" aria-hidden />
                            </div>
                            <div className="min-w-0">
                                <p className="text-input text-xs font-semibold tracking-wide">
                                    {t('discretion2Title')}
                                </p>
                                <p className="text-foreground text-sm leading-5">
                                    {t('discretion2Body')}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    );
}

export default SignUpForm;
