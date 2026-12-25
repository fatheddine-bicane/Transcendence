import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;
const GENDER_VALUES = ['MALE', 'FEMALE', 'OTHER'] as const;
type GenderValue = (typeof GENDER_VALUES)[number];

function createUpdateProfileSchema(v?: ValidationTranslator) {
    const text = z.string().trim().min(1, v?.('required')).max(150, v?.('max150'));
    return z
        .strictObject({
            firstName: text,
            lastName: text,
            gender: z.enum(GENDER_VALUES).nullable(),
            bio: z.string().trim().min(1, v?.('required')).max(2000, v?.('max2000')).nullable(),
            city: text,
            phone: z.string().trim().regex(/^0?[5-7]\d{8}$/, v?.('phone')),
            professionalTitle: text,
            price: z
                .number()
                .positive(v?.('positiveRate'))
                .max(99_999_999.99, v?.('invalid'))
                .multipleOf(0.01, v?.('invalid')),
            languageIds: z.array(z.number().int().positive()).min(1, v?.('selectLanguage')),
        })
        .partial();
}
const updateProfileInputSchema = createUpdateProfileSchema();
type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>;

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
};
export type { GenderValue, UpdatePasswordFormValues, UpdateProfileInput };
