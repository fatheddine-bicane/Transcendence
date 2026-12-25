import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { GENDER_VALUES } from './profile';
import type { ValidationTranslator } from './messages';

/** Keep in sync with backend `IsStrongPassword` / `PASSWORD_*` constants. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;

const MOROCCO_PHONE_PATTERN = /^0?[5-7]\d{8}$/;

const SIGN_UP_USER_TYPES = ['patient', 'counselor'] as const;

type SignUpUserType = (typeof SIGN_UP_USER_TYPES)[number];

const CITY_VALUES = [
    'casablanca',
    'rabat',
    'marrakech',
    'fes',
    'tangier',
    'agadir',
    'meknes',
    'oujda',
    'kenitra',
    'tetouan',
    'other',
] as const;

type CityValue = (typeof CITY_VALUES)[number];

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

const signUpInputSchema = z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.email(),
    phone: z.string().min(1),
    city: z.enum(CITY_VALUES),
    gender: z.enum(['', ...GENDER_VALUES]).optional(),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(1),
    acceptTerms: z.boolean(),
});

type SignUpPayload = z.infer<typeof signUpInputSchema>;

function createSignUpSchema(v: ValidationTranslator, userType?: SignUpUserType) {
    return z
        .object({
            firstName: z.string().trim().min(1, v('required')),
            lastName: z.string().trim().min(1, v('required')),
            email: z
                .string()
                .min(1, v('required'))
                .pipe(z.email(v('email'))),
            phone: z.string().min(1, v('required')).regex(MOROCCO_PHONE_PATTERN, v('phone')),
            city: z.enum(CITY_VALUES, { error: v('required') }),
            gender: z.enum(['', ...GENDER_VALUES]).optional(),
            password: z
                .string()
                .min(1, v('required'))
                .min(8, v('min8'))
                .max(128, v('max128'))
                .regex(PASSWORD_PATTERN, v('strongPassword')),
            confirmPassword: z.string().min(1, v('required')),
            acceptTerms: z.boolean().refine((value) => value, {
                message: v('terms'),
            }),
        })
        .refine((value) => userType !== 'counselor' || !!value.gender, {
            message: v('required'),
            path: ['gender'],
        })
        .refine((value) => value.password === value.confirmPassword, {
            message: v('passwordsMatch'),
            path: ['confirmPassword'],
        }) satisfies z.ZodType<SignUpPayload>;
}

function useSignUpSchema(userType: SignUpUserType) {
    const v = useTranslations('validation');
    return useMemo(() => createSignUpSchema(v, userType), [v, userType]);
}

const signUpDefaultValues: SignUpPayload = {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    city: 'casablanca',
    gender: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
};

function getPasswordStrength(password: string) {
    if (!password) {
        return 0;
    }

    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[@$!%*?&]/.test(password)) score += 1;
    return score as 0 | 1 | 2 | 3 | 4;
}

export {
    CITY_LABEL_KEYS,
    CITY_VALUES,
    SIGN_UP_USER_TYPES,
    createSignUpSchema,
    getPasswordStrength,
    signUpDefaultValues,
    signUpInputSchema,
    useSignUpSchema,
};
export type { CityValue, SignUpPayload, SignUpUserType };
