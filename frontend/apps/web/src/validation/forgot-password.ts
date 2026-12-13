import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

const forgotPasswordInputSchema = z.object({
    email: z.email(),
});

type ForgotPasswordPayload = z.infer<typeof forgotPasswordInputSchema>;

function createForgotPasswordSchema(v: ValidationTranslator) {
    return z.object({
        email: z
            .string()
            .min(1, v('required'))
            .pipe(z.email(v('email'))),
    }) satisfies z.ZodType<ForgotPasswordPayload>;
}

function useForgotPasswordSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createForgotPasswordSchema(v), [v]);
}

const forgotPasswordDefaultValues: ForgotPasswordPayload = {
    email: '',
};

export {
    createForgotPasswordSchema,
    forgotPasswordDefaultValues,
    forgotPasswordInputSchema,
    useForgotPasswordSchema,
};
export type { ForgotPasswordPayload };
