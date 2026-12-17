import { randomBytes } from 'node:crypto';

/** Satisfy IsStrongPassword: upper, lower, digit, special, length >= 8. */
export function generateTemporaryPassword(): string {
    return `Aa1!${randomBytes(18).toString('base64url')}`;
}
