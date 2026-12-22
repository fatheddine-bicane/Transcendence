'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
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
import type { AuthProfile } from '@/lib/api/auth';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    updatePasswordDefaultValues,
    updatePasswordSchema,
    updateProfileSchema,
    type GenderValue,
} from '@/validation/profile';

type ProfileTabsProps = {
    profile: AuthProfile;
};

const GENDER_OPTIONS: readonly FilterSelectOption<'' | GenderValue>[] = [
    { value: '', label: 'Not specified' },
    { value: 'MALE', label: 'Male' },
    { value: 'FEMALE', label: 'Female' },
];

function ProfileDetailsForm({ profile }: ProfileTabsProps) {
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const updateProfileMutation = useMutation(trpc.auth.updateProfile.mutationOptions());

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
            onSubmit: updateProfileSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await updateProfileMutation.mutateAsync(value);
                    await queryClient.invalidateQueries({ queryKey: trpc.auth.profile.queryKey() });
                    toast.success('Profile updated.');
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
                <CardTitle>Profile details</CardTitle>
                <CardDescription>
                    Update your personal details shown across the internal portal.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <AppForm form={form}>
                    <FieldGroup>
                        <Field>
                            <FieldLabel htmlFor="profile-email">Email</FieldLabel>
                            <Input id="profile-email" value={profile.email} disabled />
                        </Field>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.AppField name="firstName">
                                {(field) => (
                                    <field.TextField
                                        label="First name"
                                        autoComplete="given-name"
                                        required
                                    />
                                )}
                            </form.AppField>

                            <form.AppField name="lastName">
                                {(field) => (
                                    <field.TextField
                                        label="Last name"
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
                                        label="Phone"
                                        type="tel"
                                        autoComplete="tel"
                                        placeholder="0612345678"
                                    />
                                )}
                            </form.AppField>

                            <form.AppField name="city">
                                {(field) => (
                                    <field.TextField
                                        label="City"
                                        autoComplete="address-level2"
                                        placeholder="Casablanca"
                                    />
                                )}
                            </form.AppField>
                        </div>

                        <form.AppField name="gender">
                            {(field) => {
                                const error = field.state.meta.errors[0]?.message;
                                return (
                                    <Field data-invalid={!!error}>
                                        <FieldLabel htmlFor={field.name}>Gender</FieldLabel>
                                        <FilterSelect<'' | GenderValue>
                                            id={field.name}
                                            label="Gender"
                                            value={field.state.value}
                                            onValueChange={(value) => field.handleChange(value)}
                                            options={GENDER_OPTIONS}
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
                                    label="Bio"
                                    rows={4}
                                    placeholder="Tell us a little about yourself"
                                />
                            )}
                        </form.AppField>
                    </FieldGroup>

                    <form.FormSubmitError />

                    <form.SubmitButton
                        submittingLabel="Saving..."
                        size="lg"
                        className="mt-4 h-11 px-6"
                    >
                        Save changes
                    </form.SubmitButton>
                </AppForm>
            </CardContent>
        </Card>
    );
}

function ChangePasswordForm() {
    const trpc = useTRPC();
    const updatePasswordMutation = useMutation(trpc.auth.updatePassword.mutationOptions());

    const form = useAppForm({
        defaultValues: updatePasswordDefaultValues,
        validators: {
            onSubmit: updatePasswordSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await updatePasswordMutation.mutateAsync(value);
                    toast.success('Password updated.');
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
                <CardTitle>Change password</CardTitle>
                <CardDescription>
                    Enter your current password and choose a strong new password.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <AppForm form={form}>
                    <FieldGroup>
                        <form.AppField name="currentPassword">
                            {(field) => (
                                <field.PasswordField
                                    label="Current password"
                                    autoComplete="current-password"
                                    required
                                />
                            )}
                        </form.AppField>

                        <form.AppField name="newPassword">
                            {(field) => (
                                <field.PasswordField
                                    label="New password"
                                    autoComplete="new-password"
                                    required
                                />
                            )}
                        </form.AppField>

                        <form.AppField name="confirmPassword">
                            {(field) => (
                                <field.PasswordField
                                    label="Confirm new password"
                                    autoComplete="new-password"
                                    required
                                />
                            )}
                        </form.AppField>
                    </FieldGroup>

                    <form.FormSubmitError />

                    <form.SubmitButton
                        submittingLabel="Updating..."
                        size="lg"
                        className="mt-4 h-11 px-6"
                    >
                        Update password
                    </form.SubmitButton>
                </AppForm>
            </CardContent>
        </Card>
    );
}

function ProfileTabs({ profile }: ProfileTabsProps) {
    return (
        <Tabs defaultValue="profile" className="w-full max-w-2xl">
            <TabsList>
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="password">Password</TabsTrigger>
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
