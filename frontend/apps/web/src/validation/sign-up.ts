import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

/** Keep in sync with backend `IsStrongPassword` / `PASSWORD_*` constants. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;

const MOROCCO_PHONE_PATTERN = /^0?[5-7]\d{8}$/;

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

const signUpInputSchema = z.object({
    displayName: z.string().min(1),
    email: z.email(),
    phone: z.string().min(1),
    city: z.enum(CITY_VALUES),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(1),
    acceptTerms: z.boolean(),
});

type SignUpPayload = z.infer<typeof signUpInputSchema>;

function createSignUpSchema(v: ValidationTranslator) {
    return z
        .object({
            displayName: z.string().trim().min(1, v('required')),
            email: z
                .string()
                .min(1, v('required'))
                .pipe(z.email(v('email'))),
            phone: z.string().min(1, v('required')).regex(MOROCCO_PHONE_PATTERN, v('phone')),
            city: z.enum(CITY_VALUES, { error: v('required') }),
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
        .refine((value) => value.password === value.confirmPassword, {
            message: v('passwordsMatch'),
            path: ['confirmPassword'],
        }) satisfies z.ZodType<SignUpPayload>;
}

function useSignUpSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createSignUpSchema(v), [v]);
}

const signUpDefaultValues: SignUpPayload = {
    displayName: '',
    email: '',
    phone: '',
    city: 'casablanca',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
};

function splitDisplayName(displayName: string): { firstName: string; lastName: string } {
    const trimmed = displayName.trim().replace(/\s+/g, ' ');
    const spaceIndex = trimmed.indexOf(' ');
    if (spaceIndex === -1) {
        return { firstName: trimmed, lastName: trimmed };
    }
    return {
        firstName: trimmed.slice(0, spaceIndex),
        lastName: trimmed.slice(spaceIndex + 1),
    };
}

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
    CITY_VALUES,
    createSignUpSchema,
    getPasswordStrength,
    signUpDefaultValues,
    signUpInputSchema,
    splitDisplayName,
    useSignUpSchema,
};
export type { CityValue, SignUpPayload };
