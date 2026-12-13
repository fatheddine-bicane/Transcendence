import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { createPasswordSchema } from './password';
import type { ValidationTranslator } from './messages';

const signUpUserTypes = ['patient', 'counselor'] as const;

const signUpInputSchema = z.object({
    userType: z.enum(signUpUserTypes),
    firstName: z.string(),
    lastName: z.string(),
    email: z.email(),
    password: z.string().min(8).max(128),
    confirmPassword: z.string(),
});

type SignUpPayload = z.infer<typeof signUpInputSchema>;

function createSignUpSchema(v: ValidationTranslator) {
    return z
        .object({
            userType: z.enum(signUpUserTypes),
            firstName: z.string().trim().min(1, v('required')),
            lastName: z.string().trim().min(1, v('required')),
            email: z
                .string()
                .min(1, v('required'))
                .pipe(z.email(v('email'))),
            password: createPasswordSchema(v),
            confirmPassword: z.string().min(1, v('required')),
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
    userType: 'patient',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
};

export { createSignUpSchema, signUpDefaultValues, signUpInputSchema, useSignUpSchema };
export type { SignUpPayload };
