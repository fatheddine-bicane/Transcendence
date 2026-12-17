import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import type { ValidationTranslator } from './messages';

/** Keep in sync with backend `IsStrongPassword` / `PASSWORD_*` constants. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;

const counselorSignUpInputSchema = z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    password: z.string().min(8).max(128),
});

type CounselorSignUpPayload = z.infer<typeof counselorSignUpInputSchema>;

function createCounselorSignUpSchema(v: ValidationTranslator) {
    return z.object({
        firstName: z.string().trim().min(1, v('required')),
        lastName: z.string().trim().min(1, v('required')),
        password: z
            .string()
            .min(1, v('required'))
            .min(8, v('min8'))
            .max(128, v('max128'))
            .regex(PASSWORD_PATTERN, v('strongPassword')),
    }) satisfies z.ZodType<CounselorSignUpPayload>;
}

function useCounselorSignUpSchema() {
    const v = useTranslations('validation');
    return useMemo(() => createCounselorSignUpSchema(v), [v]);
}

const counselorSignUpDefaultValues: CounselorSignUpPayload = {
    firstName: '',
    lastName: '',
    password: '',
};

export {
    counselorSignUpDefaultValues,
    counselorSignUpInputSchema,
    createCounselorSignUpSchema,
    useCounselorSignUpSchema,
};
export type { CounselorSignUpPayload };
