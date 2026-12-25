'use client';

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
import { Field, FieldGroup, FieldLabel } from '@repo/ui/components/ui/field';
import { Input } from '@repo/ui/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/ui/components/ui/tabs';
import { toast } from '@repo/ui/components/ui/toast';
import { Checkbox } from '@repo/ui/components/ui/checkbox';
import { CITY_LABEL_KEYS, CITY_VALUES } from '@/validation/sign-up';
import type { CatalogItemDto } from '@/lib/api/catalog';
import { ProfilePictureSection } from '@/components/Profile/ProfilePictureSection';
import { useRouter } from '@/i18n/navigation';
import type { AuthProfile } from '@/lib/api/auth';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    updatePasswordDefaultValues,
    useUpdatePasswordSchema,
    createUpdateProfileSchema,
    type UpdateProfileInput,
    type GenderValue,
} from '@/validation/profile';

type ProfileTabsProps = {
    profile: AuthProfile;
    languages: CatalogItemDto[];
};

function ProfileDetailsForm({ profile, languages }: ProfileTabsProps) {
    const t = useTranslations('profilePage.profile');
    const v = useTranslations('validation');
    const cities = useTranslations('signUpPage');
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const update = useMutation(trpc.auth.updateProfile.mutationOptions());
    const counselor = profile.counselor;
    const approved = counselor?.reviewStatus === 'APPROVED';
    const patient = profile.exists && counselor === null;
    const defaults = {
        firstName: profile.firstName,
        lastName: profile.lastName,
        city: profile.city ?? '',
        phone: profile.phone ?? '',
        gender: (profile.gender ?? '') as '' | GenderValue,
        bio: profile.bio ?? '',
        professionalTitle: counselor?.professionalTitle ?? '',
        price: counselor?.price?.toString() ?? '',
        languageIds: profile.languageIds,
    };
    const form = useAppForm({
        defaultValues: defaults,
        validators: {
            onSubmitAsync: async ({ value }) => {
                const changes: UpdateProfileInput = {};
                if (value.bio !== defaults.bio) changes.bio = value.bio.trim() || null;
                if ((approved || patient) && value.city !== defaults.city) {
                    changes.city = value.city;
                }
                if (patient && value.phone !== defaults.phone) changes.phone = value.phone;
                if (approved) {
                    if (value.professionalTitle !== defaults.professionalTitle)
                        changes.professionalTitle = value.professionalTitle;
                    if (value.price !== defaults.price) changes.price = Number(value.price);
                    if (
                        value.languageIds.length !== defaults.languageIds.length ||
                        value.languageIds.some((id) => !defaults.languageIds.includes(id))
                    )
                        changes.languageIds = value.languageIds;
                } else {
                    if (value.firstName !== defaults.firstName) changes.firstName = value.firstName;
                    if (value.lastName !== defaults.lastName) changes.lastName = value.lastName;
                    if (value.gender !== defaults.gender) changes.gender = value.gender || null;
                }
                if (!Object.keys(changes).length) return null;
                const parsed = createUpdateProfileSchema(v).safeParse(changes);
                if (!parsed.success)
                    return { form: parsed.error.issues[0]?.message ?? v('invalid') };
                try {
                    const saved = await update.mutateAsync(parsed.data);
                    queryClient.setQueryData(trpc.auth.profile.queryKey(), saved);
                    if (approved)
                        await queryClient.invalidateQueries(trpc.counselors.myReview.queryFilter());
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
                <CardDescription>{t(approved ? 'approvalHint' : 'description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <ProfilePictureSection
                    firstName={profile.firstName}
                    lastName={profile.lastName}
                    profilePictureId={profile.profilePictureId}
                />
                <AppForm form={form}>
                    <FieldGroup>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <form.AppField name="firstName">
                                {(field) => (
                                    <field.TextField
                                        label={t('firstNameLabel')}
                                        disabled={approved}
                                        autoComplete="given-name"
                                        required
                                    />
                                )}
                            </form.AppField>
                            <form.AppField name="lastName">
                                {(field) => (
                                    <field.TextField
                                        label={t('lastNameLabel')}
                                        disabled={approved}
                                        autoComplete="family-name"
                                        required
                                    />
                                )}
                            </form.AppField>
                            <Field>
                                <FieldLabel htmlFor="profile-email">{t('emailLabel')}</FieldLabel>
                                <Input id="profile-email" value={profile.email} disabled />
                            </Field>
                            <form.AppField name="phone">
                                {(field) => (
                                    <field.TextField
                                        label={t('phoneLabel')}
                                        type="tel"
                                        autoComplete="tel"
                                        disabled={!patient}
                                    />
                                )}
                            </form.AppField>
                            <form.AppField name="gender">
                                {(field) => (
                                    <Field>
                                        <FieldLabel htmlFor="gender">{t('genderLabel')}</FieldLabel>
                                        <select
                                            id="gender"
                                            name="gender"
                                            disabled={approved}
                                            value={field.state.value}
                                            className="border-input h-9 rounded-md border bg-transparent px-3 text-sm disabled:opacity-60"
                                            onChange={(event) =>
                                                field.handleChange(
                                                    event.target.value as GenderValue | '',
                                                )
                                            }
                                        >
                                            <option value="">{t('genderUnset')}</option>
                                            <option value="FEMALE">{t('genderFemale')}</option>
                                            <option value="MALE">{t('genderMale')}</option>
                                            <option value="OTHER">{t('genderOther')}</option>
                                        </select>
                                    </Field>
                                )}
                            </form.AppField>
                            <form.AppField name="city">
                                {(field) =>
                                    patient ? (
                                        <Field>
                                            <FieldLabel htmlFor="profile-city">
                                                {t('cityLabel')}
                                            </FieldLabel>
                                            <select
                                                id="profile-city"
                                                className="border-input h-9 rounded-md border bg-transparent px-3 text-sm"
                                                value={field.state.value}
                                                onChange={(event) =>
                                                    field.handleChange(event.target.value)
                                                }
                                            >
                                                {!CITY_VALUES.some(
                                                    (city) => city === field.state.value,
                                                ) && (
                                                    <option value={field.state.value} disabled>
                                                        {field.state.value || t('cityLabel')}
                                                    </option>
                                                )}
                                                {CITY_VALUES.map((city) => (
                                                    <option key={city} value={city}>
                                                        {cities(CITY_LABEL_KEYS[city])}
                                                    </option>
                                                ))}
                                            </select>
                                        </Field>
                                    ) : (
                                        <field.TextField
                                            label={t('cityLabel')}
                                            disabled={!approved}
                                            autoComplete="address-level2"
                                        />
                                    )
                                }
                            </form.AppField>
                        </div>
                        <form.AppField name="bio">
                            {(field) => (
                                <field.TextareaField
                                    label={t('bioLabel')}
                                    rows={4}
                                    placeholder={t('bioPlaceholder')}
                                />
                            )}
                        </form.AppField>
                        {counselor && (
                            <>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <form.AppField name="professionalTitle">
                                        {(field) => (
                                            <field.TextField
                                                label={t('professionalTitle')}
                                                disabled={!approved}
                                            />
                                        )}
                                    </form.AppField>
                                    <form.AppField name="price">
                                        {(field) => (
                                            <field.TextField
                                                label={t('price')}
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                max="99999999.99"
                                                disabled={!approved}
                                            />
                                        )}
                                    </form.AppField>
                                </div>
                                <form.AppField name="languageIds">
                                    {(field) => (
                                        <fieldset>
                                            <legend className="mb-3 text-sm font-medium">
                                                {t('languages')}
                                            </legend>
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                {languages.map((lang) => (
                                                    <label
                                                        key={lang.id}
                                                        className="flex items-center gap-2 text-sm"
                                                    >
                                                        <Checkbox
                                                            disabled={!approved}
                                                            checked={field.state.value.includes(
                                                                lang.id,
                                                            )}
                                                            onCheckedChange={(checked) =>
                                                                field.handleChange(
                                                                    checked
                                                                        ? [
                                                                              ...field.state.value,
                                                                              lang.id,
                                                                          ]
                                                                        : field.state.value.filter(
                                                                              (id) =>
                                                                                  id !== lang.id,
                                                                          ),
                                                                )
                                                            }
                                                        />
                                                        {lang.name}
                                                    </label>
                                                ))}
                                            </div>
                                        </fieldset>
                                    )}
                                </form.AppField>
                                <div className="bg-muted/40 grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                                    <Field>
                                        <FieldLabel htmlFor="license">{t('license')}</FieldLabel>
                                        <Input
                                            disabled
                                            id="license"
                                            value={counselor.licenseNumber ?? '—'}
                                        />
                                    </Field>
                                    <Field>
                                        <FieldLabel htmlFor="experience">
                                            {t('experience')}
                                        </FieldLabel>
                                        <Input
                                            disabled
                                            id="experience"
                                            value={counselor.expYears ?? '—'}
                                        />
                                    </Field>
                                    <div className="sm:col-span-2">
                                        <p className="text-sm font-medium">{t('specialties')}</p>
                                        <p className="text-muted-foreground text-sm">
                                            {counselor.specialties.join(', ') || '—'}
                                        </p>
                                    </div>
                                </div>
                            </>
                        )}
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

function ProfileTabs({ profile, languages }: ProfileTabsProps) {
    const t = useTranslations('profilePage.tabs');

    return (
        <Tabs defaultValue="profile" className="w-full max-w-2xl">
            <TabsList>
                <TabsTrigger value="profile">{t('profile')}</TabsTrigger>
                <TabsTrigger value="password">{t('password')}</TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="mt-4">
                <ProfileDetailsForm profile={profile} languages={languages} />
            </TabsContent>
            <TabsContent value="password" className="mt-4">
                <ChangePasswordForm />
            </TabsContent>
        </Tabs>
    );
}

export { ProfileTabs };
