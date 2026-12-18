'use client';

import { useMemo, useState, useTransition } from 'react';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Brain, BriefcaseBusiness, CloudRain, HeartHandshake, Sparkles, Users } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import { Input } from '@repo/ui/components/ui/input';
import { cn } from '@repo/ui/lib/utils';
import { Link, useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { useTRPC } from '@/trpc/client';
import {
    PATIENT_CONCERN_NAMES,
    PATIENT_LANGUAGE_NAMES,
    PREFERRED_GENDERS,
    type UpsertPatientPreferencesInput,
} from '@/validation/patient-preferences';

const CONCERN_ICONS = {
    'Anxiety & Panic': Brain,
    'Depression & Low Mood': CloudRain,
    'Work & Exam Stress / Burnout': BriefcaseBusiness,
    'Family & Relationship Dynamics': Users,
    'Grief & Life Transitions': HeartHandshake,
    'Self-Esteem & Identity': Sparkles,
} as const satisfies Record<(typeof PATIENT_CONCERN_NAMES)[number], typeof Brain>;

const CONCERN_DESCRIPTION_KEYS = {
    'Anxiety & Panic': 'concernAnxiety',
    'Depression & Low Mood': 'concernDepression',
    'Work & Exam Stress / Burnout': 'concernStress',
    'Family & Relationship Dynamics': 'concernFamily',
    'Grief & Life Transitions': 'concernGrief',
    'Self-Esteem & Identity': 'concernIdentity',
} as const satisfies Record<(typeof PATIENT_CONCERN_NAMES)[number], string>;

const GENDER_LABEL_KEYS = {
    FEMALE: 'genderFemale',
    MALE: 'genderMale',
    OTHER: 'genderOther',
} as const satisfies Record<(typeof PREFERRED_GENDERS)[number], string>;

function PreferencesForm() {
    const t = useTranslations('preferencesPage');
    const router = useRouter();
    const trpc = useTRPC();
    const [isPending, startTransition] = useTransition();

    const { data: preferences } = useSuspenseQuery(trpc.patients.preferences.queryOptions());
    const { data: specialtiesData } = useSuspenseQuery(trpc.catalog.specialties.queryOptions());
    const { data: languagesData } = useSuspenseQuery(trpc.catalog.languages.queryOptions());

    const upsertMutation = useMutation(trpc.patients.upsertPreferences.mutationOptions());

    const concernOptions = useMemo(
        () =>
            specialtiesData.specialties.filter((specialty) =>
                (PATIENT_CONCERN_NAMES as readonly string[]).includes(specialty.name),
            ),
        [specialtiesData.specialties],
    );

    const languageOptions = useMemo(
        () =>
            languagesData.languages.filter((language) =>
                (PATIENT_LANGUAGE_NAMES as readonly string[]).includes(language.name),
            ),
        [languagesData.languages],
    );

    const concernOptionIds = useMemo(
        () => new Set(concernOptions.map((concern) => concern.id)),
        [concernOptions],
    );

    const languageOptionIds = useMemo(
        () => new Set(languageOptions.map((language) => language.id)),
        [languageOptions],
    );

    const [primaryConcernId, setPrimaryConcernId] = useState<number | null>(() =>
        preferences.primaryConcernId != null && concernOptionIds.has(preferences.primaryConcernId)
            ? preferences.primaryConcernId
            : null,
    );
    const [languageIds, setLanguageIds] = useState<number[]>(() =>
        preferences.languageIds.filter((id) => languageOptionIds.has(id)),
    );
    const [preferredGender, setPreferredGender] = useState<
        UpsertPatientPreferencesInput['preferredGender']
    >(preferences.preferredGender);
    const [maxBudget, setMaxBudget] = useState(
        preferences.maxBudget != null ? String(preferences.maxBudget) : '',
    );
    const [formError, setFormError] = useState<string | null>(null);

    function toggleLanguage(languageId: number) {
        setLanguageIds((current) =>
            current.includes(languageId)
                ? current.filter((id) => id !== languageId)
                : [...current, languageId],
        );
    }

    async function handleSubmit() {
        setFormError(null);

        if (primaryConcernId == null) {
            setFormError(t('errors.concernRequired'));
            return;
        }

        const parsedBudget = maxBudget.trim() === '' ? null : Number(maxBudget);
        if (parsedBudget != null && (!Number.isFinite(parsedBudget) || parsedBudget <= 0)) {
            setFormError(t('errors.budgetInvalid'));
            return;
        }

        const payload: UpsertPatientPreferencesInput = {
            primaryConcernId,
            preferredGender,
            maxBudget: parsedBudget,
            languageIds,
        };

        try {
            await upsertMutation.mutateAsync(payload);
            startTransition(() => {
                router.push(routes.counselors);
            });
        } catch (error) {
            setFormError(getClientErrorMessage(error, t('errors.generic')));
        }
    }

    const saving = upsertMutation.isPending || isPending;

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
            <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3">
                    <p className="text-primary text-sm font-semibold">{t('progressLabel')}</p>
                    <p className="text-muted-foreground text-xs tracking-wide">
                        {t('progressPercent')}
                    </p>
                </div>
                <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div className="bg-primary h-full w-full rounded-full" />
                </div>
            </div>

            <header className="flex flex-col gap-3">
                <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight sm:text-4xl">
                    {t('title')}
                </h1>
                <p className="text-foreground max-w-2xl text-base leading-7 sm:text-lg">
                    {t('description')}
                </p>
            </header>

            <section className="flex flex-col gap-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                        {t('concernsTitle')}
                    </h2>
                    <p className="text-muted-foreground text-xs tracking-wide">
                        {t('concernsHint')}
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {concernOptions.map((concern) => {
                        const Icon =
                            CONCERN_ICONS[concern.name as keyof typeof CONCERN_ICONS] ?? Brain;
                        const descriptionKey =
                            CONCERN_DESCRIPTION_KEYS[
                                concern.name as keyof typeof CONCERN_DESCRIPTION_KEYS
                            ];
                        const selected = primaryConcernId === concern.id;

                        return (
                            <button
                                key={concern.id}
                                type="button"
                                onClick={() => setPrimaryConcernId(concern.id)}
                                aria-pressed={selected}
                                className={cn(
                                    'relative flex gap-3 rounded-xl border bg-white p-5 text-left shadow-[0px_2px_8px_-2px_#1f29370a] transition-colors',
                                    selected
                                        ? 'border-primary ring-primary/20 ring-2'
                                        : 'border-sidebar-border hover:border-primary/40',
                                )}
                            >
                                <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
                                    <Icon className="text-primary size-5" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1 pe-6">
                                    <span className="text-neutral-light block text-lg font-semibold">
                                        {concern.name}
                                    </span>
                                    {descriptionKey ? (
                                        <span className="text-muted-foreground mt-0.5 block text-sm leading-5">
                                            {t(descriptionKey)}
                                        </span>
                                    ) : null}
                                </span>
                                <span
                                    className={cn(
                                        'mt-1 size-5 shrink-0 rounded-md border',
                                        selected
                                            ? 'border-primary bg-primary'
                                            : 'border-sidebar-border bg-white',
                                    )}
                                    aria-hidden
                                />
                            </button>
                        );
                    })}
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                        {t('languagesTitle')}
                    </h2>
                    <p className="text-muted-foreground text-xs tracking-wide">
                        {t('languagesHint')}
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    {languageOptions.map((language) => {
                        const selected = languageIds.includes(language.id);
                        return (
                            <button
                                key={language.id}
                                type="button"
                                onClick={() => toggleLanguage(language.id)}
                                aria-pressed={selected}
                                className={cn(
                                    'inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                                    selected
                                        ? 'border-primary bg-primary-lighter text-primary-light'
                                        : 'border-sidebar-border text-neutral-light hover:border-primary/40 bg-white',
                                )}
                            >
                                {language.name}
                            </button>
                        );
                    })}
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                        {t('genderTitle')}
                    </h2>
                    <p className="text-muted-foreground text-xs tracking-wide">{t('genderHint')}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => setPreferredGender(null)}
                        aria-pressed={preferredGender === null}
                        className={cn(
                            'inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                            preferredGender === null
                                ? 'border-primary bg-primary-lighter text-primary-light'
                                : 'border-sidebar-border text-neutral-light hover:border-primary/40 bg-white',
                        )}
                    >
                        {t('genderAny')}
                    </button>
                    {PREFERRED_GENDERS.map((value) => {
                        const selected = preferredGender === value;
                        return (
                            <button
                                key={value}
                                type="button"
                                onClick={() => setPreferredGender(value)}
                                aria-pressed={selected}
                                className={cn(
                                    'inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                                    selected
                                        ? 'border-primary bg-primary-lighter text-primary-light'
                                        : 'border-sidebar-border text-neutral-light hover:border-primary/40 bg-white',
                                )}
                            >
                                {t(GENDER_LABEL_KEYS[value])}
                            </button>
                        );
                    })}
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                        {t('budgetTitle')}
                    </h2>
                    <p className="text-muted-foreground text-xs tracking-wide">{t('budgetHint')}</p>
                </div>

                <div className="relative max-w-xs">
                    <Input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        step="1"
                        value={maxBudget}
                        onChange={(event) => setMaxBudget(event.target.value)}
                        placeholder={t('budgetPlaceholder')}
                        aria-label={t('budgetTitle')}
                        className="h-12 pe-16"
                    />
                    <span className="text-muted-foreground pointer-events-none absolute inset-e-4 top-1/2 -translate-y-1/2 text-sm font-medium">
                        {t('budgetCurrency')}
                    </span>
                </div>
            </section>

            {formError ? (
                <p className="text-destructive text-sm" role="alert">
                    {formError}
                </p>
            ) : null}

            <div className="border-sidebar-border flex flex-wrap items-center justify-between gap-3 border-t pt-6">
                <Button
                    type="button"
                    variant="outline"
                    className="h-12 min-w-28 px-6"
                    nativeButton={false}
                    render={<Link href={routes.dashboard} />}
                >
                    {t('back')}
                </Button>

                <div className="flex flex-wrap items-center gap-4">
                    <Link
                        href={routes.counselors}
                        className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
                    >
                        {t('skip')}
                    </Link>
                    <Button
                        type="button"
                        className="h-12 min-w-44 px-8"
                        disabled={saving}
                        onClick={() => {
                            void handleSubmit();
                        }}
                    >
                        {saving ? t('saving') : t('continue')}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export { PreferencesForm };
