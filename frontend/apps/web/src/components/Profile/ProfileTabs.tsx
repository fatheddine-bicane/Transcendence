'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { Input } from '@repo/ui/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/ui/components/ui/tabs';
import { toast } from '@repo/ui/components/ui/toast';
import { FilterSelect, type FilterSelectOption } from '@/components/ui/FilterSelect';
import { useRouter } from '@/i18n/navigation';
import type { AuthProfile } from '@/lib/api/auth';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    updatePasswordDefaultValues,
    useUpdatePasswordSchema,
    useUpdateProfileSchema,
    type GenderValue,
} from '@/validation/profile';

type ProfileTabsProps = {
    profile: AuthProfile;
};

function ProfileDetailsForm({ profile }: ProfileTabsProps) {
    const t = useTranslations('profilePage.profile');
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const schema = useUpdateProfileSchema();
    const updateProfileMutation = useMutation(trpc.auth.updateProfile.mutationOptions());

    const genderOptions: readonly FilterSelectOption<'' | GenderValue>[] = useMemo(
        () => [
            { value: '', label: t('genderUnset') },
            { value: 'MALE', label: t('genderMale') },
            { value: 'FEMALE', label: t('genderFemale') },
        ],
        [t],
    );

    const form = useAppForm({
        defaultValues: {
            firstName: profile.firstName,
            lastName: profile.lastName,
            phone: profile.phone ?? '',
            city: profile.city ?? '',
            gender: (profile.gender ?? '') as '' | GenderValue,
            bio: profile.bio ?? '',
        },
        validators: {
            onSubmit: schema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await updateProfileMutation.mutateAsync(value);
                    await queryClient.invalidateQueries({ queryKey: trpc.auth.profile.queryKey() });
                    toast.success(t('successToast'));
                    router.refresh();
                    return null;
                } catch (error) {
                    return { form: getClientErrorMessage(error) };
                }
            },
        },
    });

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t('title')}</CardTitle>
                <CardDescription>{t('description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <AppForm form={form}>
                    <FieldGroup>
                        <Field>
                            <FieldLabel htmlFor="profile-email">{t('emailLabel')}</FieldLabel>
                            <Input id="profile-email" value={profile.email} disabled />
                        </Field>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.AppField name="firstName">
                                {(field) => (
                                    <field.TextField
                                        label={t('firstNameLabel')}
                                        autoComplete="given-name"
                                        required
                                    />
                                )}
                            </form.AppField>

                            <form.AppField name="lastName">
                                {(field) => (
                                    <field.TextField
                                        label={t('lastNameLabel')}
                                        autoComplete="family-name"
                                        required
                                    />
                                )}
                            </form.AppField>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.AppField name="phone">
                                {(field) => (
                                    <field.TextField
                                        label={t('phoneLabel')}
                                        type="tel"
                                        autoComplete="tel"
                                        placeholder={t('phonePlaceholder')}
                                    />
                                )}
                            </form.AppField>

                            <form.AppField name="city">
                                {(field) => (
                                    <field.TextField
                                        label={t('cityLabel')}
                                        autoComplete="address-level2"
                                        placeholder={t('cityPlaceholder')}
                                    />
                                )}
                            </form.AppField>
                        </div>

                        <form.AppField name="gender">
                            {(field) => {
                                const error = field.state.meta.errors[0]?.message;
                                return (
                                    <Field data-invalid={!!error}>
                                        <FieldLabel htmlFor={field.name}>
                                            {t('genderLabel')}
                                        </FieldLabel>
                                        <FilterSelect<'' | GenderValue>
                                            id={field.name}
                                            label={t('genderLabel')}
                                            value={field.state.value}
                                            onValueChange={(value) => field.handleChange(value)}
                                            options={genderOptions}
                                            startIcon={null}
                                        />
                                        {error && <FieldError>{error}</FieldError>}
                                    </Field>
                                );
                            }}
                        </form.AppField>

                        <form.AppField name="bio">
                            {(field) => (
                                <field.TextareaField
                                    label={t('bioLabel')}
                                    rows={4}
                                    placeholder={t('bioPlaceholder')}
                                />
                            )}
                        </form.AppField>
                    </FieldGroup>

                    <form.FormSubmitError />

                    <form.SubmitButton
                        submittingLabel={t('submitting')}
                        size="lg"
                        className="mt-4 h-11 px-6"
                    >
                        {t('submit')}
                    </form.SubmitButton>
                </AppForm>
            </CardContent>
        </Card>
    );
}

function ChangePasswordForm() {
    const t = useTranslations('profilePage.password');
    const trpc = useTRPC();
    const schema = useUpdatePasswordSchema();
    const updatePasswordMutation = useMutation(trpc.auth.updatePassword.mutationOptions());

    const form = useAppForm({
        defaultValues: updatePasswordDefaultValues,
        validators: {
            onSubmit: schema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await updatePasswordMutation.mutateAsync(value);
                    toast.success(t('successToast'));
                    form.reset();
                    return null;
                } catch (error) {
                    return { form: getClientErrorMessage(error) };
                }
            },
        },
    });

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t('title')}</CardTitle>
                <CardDescription>{t('description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <AppForm form={form}>
                    <FieldGroup>
                        <form.AppField name="currentPassword">
                            {(field) => (
                                <field.PasswordField
                                    label={t('currentPasswordLabel')}
                                    autoComplete="current-password"
                                    required
                                />
                            )}
                        </form.AppField>

                        <form.AppField name="newPassword">
                            {(field) => (
                                <field.PasswordField
                                    label={t('newPasswordLabel')}
                                    autoComplete="new-password"
                                    required
                                />
                            )}
                        </form.AppField>

                        <form.AppField name="confirmPassword">
                            {(field) => (
                                <field.PasswordField
                                    label={t('confirmPasswordLabel')}
                                    autoComplete="new-password"
                                    required
                                />
                            )}
                        </form.AppField>
                    </FieldGroup>

                    <form.FormSubmitError />

                    <form.SubmitButton
                        submittingLabel={t('submitting')}
                        size="lg"
                        className="mt-4 h-11 px-6"
                    >
                        {t('submit')}
                    </form.SubmitButton>
                </AppForm>
            </CardContent>
        </Card>
    );
}

function ProfileTabs({ profile }: ProfileTabsProps) {
    const t = useTranslations('profilePage.tabs');

    return (
        <Tabs defaultValue="profile" className="w-full max-w-2xl">
            <TabsList>
                <TabsTrigger value="profile">{t('profile')}</TabsTrigger>
                <TabsTrigger value="password">{t('password')}</TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="mt-4">
                <ProfileDetailsForm profile={profile} />
            </TabsContent>
            <TabsContent value="password" className="mt-4">
                <ChangePasswordForm />
            </TabsContent>
        </Tabs>
    );
}

export { ProfileTabs };
