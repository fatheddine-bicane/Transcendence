import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;
const MOROCCO_PHONE_PATTERN = /^0?[5-7]\d{8}$/;

const GENDER_VALUES = ['MALE', 'FEMALE'] as const;
type GenderValue = (typeof GENDER_VALUES)[number];

const updateProfileInputSchema = z.object({
    firstName: z.string().trim().min(1).max(150),
    lastName: z.string().trim().min(1).max(150),
    phone: z
        .string()
        .trim()
        .refine((val) => val === '' || MOROCCO_PHONE_PATTERN.test(val)),
    city: z.string().trim().max(150),
    gender: z.enum(['', ...GENDER_VALUES]),
    bio: z.string().trim().max(2000),
});

type UpdateProfileFormValues = z.infer<typeof updateProfileInputSchema>;

function createUpdateProfileSchema(v: ValidationTranslator) {
    return z.object({
        firstName: z.string().trim().min(1, v('required')).max(150, v('max150')),
        lastName: z.string().trim().min(1, v('required')).max(150, v('max150')),
        phone: z
            .string()
            .trim()
            .refine((val) => val === '' || MOROCCO_PHONE_PATTERN.test(val), {
                message: v('phone'),
            }),
        city: z.string().trim().max(150, v('max150')),
        gender: z.enum(['', ...GENDER_VALUES]),
        bio: z.string().trim().max(2000, v('max2000')),
    }) satisfies z.ZodType<UpdateProfileFormValues>;
}

function useUpdateProfileSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createUpdateProfileSchema(v), [v]);
}

const updatePasswordInputSchema = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128).regex(PASSWORD_PATTERN),
    confirmPassword: z.string().min(1),
});

type UpdatePasswordFormValues = z.infer<typeof updatePasswordInputSchema>;

function createUpdatePasswordSchema(v: ValidationTranslator) {
    return z
        .object({
            currentPassword: z.string().min(1, v('required')).max(128, v('max128')),
            newPassword: z
                .string()
                .min(1, v('required'))
                .min(8, v('min8'))
                .max(128, v('max128'))
                .regex(PASSWORD_PATTERN, v('strongPassword')),
            confirmPassword: z.string().min(1, v('required')),
        })
        .refine((value) => value.newPassword === value.confirmPassword, {
            message: v('passwordsMatch'),
            path: ['confirmPassword'],
        }) satisfies z.ZodType<UpdatePasswordFormValues>;
}

function useUpdatePasswordSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createUpdatePasswordSchema(v), [v]);
}

const updatePasswordDefaultValues: UpdatePasswordFormValues = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
};

export {
    GENDER_VALUES,
    createUpdatePasswordSchema,
    createUpdateProfileSchema,
    updatePasswordDefaultValues,
    updatePasswordInputSchema,
    updateProfileInputSchema,
    useUpdatePasswordSchema,
    useUpdateProfileSchema,
};
export type { GenderValue, UpdatePasswordFormValues, UpdateProfileFormValues };
