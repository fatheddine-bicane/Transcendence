import { z } from 'zod';

/** Keep in sync with backend `IsStrongPassword` / `PASSWORD_*` constants. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;
const PASSWORD_MESSAGE =
    'Your password must include an uppercase letter and a lowercase letter, and a numeric value and special character.';

const passwordSchema = z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
    .regex(PASSWORD_PATTERN, PASSWORD_MESSAGE);

const changePasswordSchema = z
    .object({
        newPassword: passwordSchema,
        confirmPassword: z.string().min(1, 'Confirm your password'),
    })
    .refine((value) => value.newPassword === value.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

type ChangePasswordPayload = z.infer<typeof changePasswordSchema>;

const changePasswordDefaultValues: ChangePasswordPayload = {
    newPassword: '',
    confirmPassword: '',
};

export { changePasswordDefaultValues, changePasswordSchema, passwordSchema };
export type { ChangePasswordPayload };
