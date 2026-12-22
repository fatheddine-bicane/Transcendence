import { z } from 'zod';
import { passwordSchema } from './change-password';

const MOROCCO_PHONE_PATTERN = /^0?[5-7]\d{8}$/;

const GENDER_VALUES = ['MALE', 'FEMALE'] as const;
type GenderValue = (typeof GENDER_VALUES)[number];

const updateProfileSchema = z.object({
    firstName: z
        .string()
        .trim()
        .min(1, 'First name is required')
        .max(150, 'First name must be at most 150 characters'),
    lastName: z
        .string()
        .trim()
        .min(1, 'Last name is required')
        .max(150, 'Last name must be at most 150 characters'),
    phone: z
        .string()
        .trim()
        .refine((val) => val === '' || MOROCCO_PHONE_PATTERN.test(val), {
            message: 'Enter a valid Moroccan mobile number',
        }),
    city: z.string().trim().max(150, 'City must be at most 150 characters'),
    gender: z.enum(['', ...GENDER_VALUES]),
    bio: z.string().trim().max(2000, 'Bio must be at most 2000 characters'),
});

type UpdateProfileFormValues = z.input<typeof updateProfileSchema>;

const updatePasswordSchema = z
    .object({
        currentPassword: z
            .string()
            .min(1, 'Current password is required')
            .max(128, 'Password must be at most 128 characters'),
        newPassword: passwordSchema,
        confirmPassword: z.string().min(1, 'Confirm your password'),
    })
    .refine((value) => value.newPassword === value.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

type UpdatePasswordFormValues = z.infer<typeof updatePasswordSchema>;

const updatePasswordDefaultValues: UpdatePasswordFormValues = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
};

export {
    GENDER_VALUES,
    updatePasswordDefaultValues,
    updatePasswordSchema,
    updateProfileSchema,
};
export type { GenderValue, UpdatePasswordFormValues, UpdateProfileFormValues };
