import { z } from 'zod';
import type { ValidationTranslator } from './messages';

/** Keep in sync with backend `IsStrongPassword` / `PASSWORD_*` constants. */
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/;

function createPasswordSchema(v: ValidationTranslator) {
    return z
        .string()
        .min(1, v('required'))
        .min(8, v('min8'))
        .max(128, v('max128'))
        .regex(PASSWORD_PATTERN, v('passwordStrong'));
}

export { createPasswordSchema, PASSWORD_PATTERN };
