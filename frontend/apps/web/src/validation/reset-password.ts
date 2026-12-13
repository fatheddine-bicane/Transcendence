import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { createPasswordSchema } from './password';
import type { ValidationTranslator } from './messages';

const resetPasswordInputSchema = z.object({
    token: z.string().min(1),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string(),
});

type ResetPasswordPayload = z.infer<typeof resetPasswordInputSchema>;

function createResetPasswordSchema(v: ValidationTranslator) {
    return z
        .object({
            token: z.string().min(1, v('required')),
            newPassword: createPasswordSchema(v),
            confirmPassword: z.string().min(1, v('required')),
        })
        .refine((value) => value.newPassword === value.confirmPassword, {
            message: v('passwordsMatch'),
            path: ['confirmPassword'],
        }) satisfies z.ZodType<ResetPasswordPayload>;
}

function useResetPasswordSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createResetPasswordSchema(v), [v]);
}

function resetPasswordDefaultValues(token: string): ResetPasswordPayload {
    return {
        token,
        newPassword: '',
        confirmPassword: '',
    };
}

export {
    createResetPasswordSchema,
    resetPasswordDefaultValues,
    resetPasswordInputSchema,
    useResetPasswordSchema,
};
export type { ResetPasswordPayload };
