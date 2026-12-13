import type { SupportedLanguage } from '../auth/utils/locale.js';

export const WEB_MAIL_LINK_PATHS = {
    confirmEmail: 'confirm-email',
    resetPassword: 'reset-password',
} as const;

export type WebMailLinkPath =
    (typeof WEB_MAIL_LINK_PATHS)[keyof typeof WEB_MAIL_LINK_PATHS];

export type InviteEmailParams = {
    to: string;
    firstName: string;
    temporaryPassword: string;
};

export type ConfirmEmailParams = {
    to: string;
    firstName: string;
    confirmUrl: string;
    locale: SupportedLanguage;
};

export type PasswordResetEmailParams = {
    to: string;
    firstName: string;
    resetUrl: string;
    locale: SupportedLanguage;
};
