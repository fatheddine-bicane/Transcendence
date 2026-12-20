import { formOptions, type AnyFormApi } from '@tanstack/react-form';
import { Award, IdCard, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import type {
    CounselorApprovalDocumentType,
    CounselorReviewResult,
    CounselorReviewStatus,
} from '@/lib/api/counselors/types';
import {
    APPROVAL_DOCUMENT_TYPES,
    type ApplicationChangesInput,
} from '@/validation/counselor-onboarding';
import type { ValidationTranslator } from '@/validation/messages';

export const MIN_SESSION_PRICE = 250;
export const MAX_SESSION_PRICE = 800;
export const DEFAULT_SESSION_PRICE = 400;

export const SCORE_RING_RADIUS = 34;
export const SCORE_RING_CIRCUMFERENCE = 2 * Math.PI * SCORE_RING_RADIUS;

export type OnboardingReviewStatus = Exclude<CounselorReviewStatus, 'APPROVED'>;

export const STATUS_BADGE_CLASSNAMES: Record<OnboardingReviewStatus, string> = {
    DRAFT: 'bg-secondary-lighter text-secondary',
    PENDING: 'bg-warning-lighter text-warning',
    RESUBMIT: 'bg-warning-lighter text-warning',
    REJECTED: 'bg-destructive/10 text-destructive',
};

export const DOCUMENT_CARDS: ReadonlyArray<{
    type: CounselorApprovalDocumentType;
    icon: typeof Award;
}> = [
    { type: 'PROFESSIONAL_LICENCE', icon: Award },
    { type: 'ID_CARD', icon: IdCard },
    { type: 'BACKGROUND_CHECK', icon: ShieldCheck },
];

export type OnboardingFormValues = {
    professionalTitle: string;
    licenseNumber: string;
    city: string;
    expYears: string;
    specialtyIds: number[];
    otherSpecialties: string;
    languageIds: number[];
    price: number;
    credentialsConfirmed: boolean;
    privacyPolicyAccepted: boolean;
};

export function createOnboardingDefaultValues(
    review: CounselorReviewResult,
): OnboardingFormValues {
    return {
        professionalTitle: review.profile.professionalTitle ?? '',
        licenseNumber: review.profile.licenseNumber ?? '',
        city: review.profile.city ?? '',
        expYears: review.profile.expYears !== null ? String(review.profile.expYears) : '',
        specialtyIds: review.profile.specialtyIds,
        otherSpecialties: review.profile.otherSpecialties ?? '',
        languageIds: review.profile.languageIds,
        price: review.profile.price ?? DEFAULT_SESSION_PRICE,
        credentialsConfirmed: false,
        privacyPolicyAccepted: false,
    };
}

export function createOnboardingFormSchema(
    status: OnboardingReviewStatus,
    v: ValidationTranslator,
) {
    return z
        .object({
            professionalTitle: z
                .string()
                .trim()
                .min(1, v('required'))
                .max(150, v('max150')),
            licenseNumber: z
                .string()
                .trim()
                .min(1, v('required'))
                .max(100, v('max100')),
            city: z
                .string()
                .trim()
                .min(1, v('required'))
                .max(150, v('max150')),
            expYears: z
                .string()
                .trim()
                .refine((value) => value === '' || /^\d+$/.test(value), v('nonNegativeInt')),
            specialtyIds: z.array(z.number().int().positive()).min(1, v('selectSpecialty')),
            otherSpecialties: z.string().trim(),
            languageIds: z.array(z.number().int().positive()).min(1, v('selectLanguage')),
            price: z
                .number()
                .positive(v('positiveRate'))
                .max(99_999_999.99, v('invalid')),
            credentialsConfirmed: z.boolean(),
            privacyPolicyAccepted: z.boolean(),
        })
        .superRefine((values, ctx) => {
            if (status !== 'DRAFT') return;
            if (!values.credentialsConfirmed) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['credentialsConfirmed'],
                    message: v('confirmCredentials'),
                });
            }
            if (!values.privacyPolicyAccepted) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['privacyPolicyAccepted'],
                    message: v('acceptPrivacy'),
                });
            }
        });
}

const placeholderValidator: ValidationTranslator = (key) => key;

export const onboardingFormOpts = formOptions({
    defaultValues: {
        professionalTitle: '',
        licenseNumber: '',
        city: '',
        expYears: '',
        specialtyIds: [] as number[],
        otherSpecialties: '',
        languageIds: [] as number[],
        price: DEFAULT_SESSION_PRICE,
        credentialsConfirmed: false as boolean,
        privacyPolicyAccepted: false as boolean,
    },
    validators: {
        onSubmit: createOnboardingFormSchema('DRAFT', placeholderValidator),
        onSubmitAsync: (async () => null) as (args: {
            value: OnboardingFormValues;
            formApi: AnyFormApi;
            signal: AbortSignal;
        }) => Promise<{ form: string } | null>,
    },
});

export function toApplicationChanges(values: OnboardingFormValues): ApplicationChangesInput {
    const trimmedOther = values.otherSpecialties.trim();
    const trimmedExpYears = values.expYears.trim();

    return {
        professionalTitle: values.professionalTitle.trim(),
        licenseNumber: values.licenseNumber.trim(),
        city: values.city.trim(),
        specialtyIds: values.specialtyIds,
        languageIds: values.languageIds,
        price: values.price,
        ...(trimmedOther.length > 0 ? { otherSpecialties: trimmedOther } : {}),
        ...(trimmedExpYears.length > 0 ? { expYears: Number(trimmedExpYears) } : {}),
    };
}

export function computeOnboardingScore(
    values: Pick<
        OnboardingFormValues,
        'professionalTitle' | 'licenseNumber' | 'city' | 'price' | 'specialtyIds' | 'languageIds'
    >,
    uploadedDocCount: number,
) {
    const identityChecks = [
        values.professionalTitle.trim().length > 0,
        values.licenseNumber.trim().length > 0,
        values.city.trim().length > 0,
        Number.isFinite(values.price) && values.price > 0,
    ];
    const clinicalChecks = [values.specialtyIds.length > 0, values.languageIds.length > 0];

    const identityDone = identityChecks.filter(Boolean).length;
    const clinicalDone = clinicalChecks.filter(Boolean).length;
    const totalDone = identityDone + clinicalDone + uploadedDocCount;
    const totalRequired =
        identityChecks.length + clinicalChecks.length + APPROVAL_DOCUMENT_TYPES.length;

    return {
        identityPct: Math.round((identityDone / identityChecks.length) * 100),
        clinicalPct: Math.round((clinicalDone / clinicalChecks.length) * 100),
        documentsPct: Math.round((uploadedDocCount / APPROVAL_DOCUMENT_TYPES.length) * 100),
        overallPct: Math.round((totalDone / totalRequired) * 100),
        missingCount: totalRequired - totalDone,
    };
}
