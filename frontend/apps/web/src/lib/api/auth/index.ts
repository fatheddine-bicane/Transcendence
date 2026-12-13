import 'server-only';

import { parseCookieFromSetCookie } from '@repo/api/auth/cookies';
import { apiFetch, apiFetchAuth, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';
import { REFRESH_TOKEN_COOKIE } from '@/lib/constants.server';
import { logger } from '@/lib/logger.server';

export { getAccessToken, getValidAccessToken, isAccessTokenExpired } from '@repo/api/auth/session';

class ApiMissingRefreshTokenError extends Error {
    constructor() {
        super('API sign-in response missing refreshToken cookie');
        this.name = 'ApiMissingRefreshTokenError';
    }
}

async function authSignIn(email: string, password: string) {
    const { data, error, meta } = await apiFetch<{ accessToken?: string }>('/auth/sign-in', {
        logger,
        caller: 'web.auth.signIn',
        body: { email, password },
    });

    if (error) {
        return { data: null, error };
    }

    if (!data.accessToken) {
        return { data: null, error: new ApiRequestError(500) };
    }

    const refreshToken = parseCookieFromSetCookie(meta.headers, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
        return { data: null, error: new ApiMissingRefreshTokenError() };
    }

    return {
        data: {
            accessToken: data.accessToken,
            refreshToken,
        },
        error: null,
    };
}

type SignUpUserType = 'patient' | 'counselor';

type SignUpInput = {
    userType: SignUpUserType;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    locale: string;
};

async function authSignUp(input: SignUpInput) {
    const { data, error, meta } = await apiFetch<{ accessToken?: string }>(
        `/auth/sign-up/${input.userType}`,
        {
            logger,
            caller: 'web.auth.signUp',
            headers: { Cookie: `lang=${input.locale}` },
            body: {
                type: input.userType,
                firstName: input.firstName,
                lastName: input.lastName,
                email: input.email,
                password: input.password,
            },
        },
    );

    if (error) {
        return { data: null, error };
    }

    if (!data.accessToken) {
        return { data: null, error: new ApiRequestError(500) };
    }

    const refreshToken = parseCookieFromSetCookie(meta.headers, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
        return { data: null, error: new ApiMissingRefreshTokenError() };
    }

    return {
        data: {
            accessToken: data.accessToken,
            refreshToken,
        },
        error: null,
    };
}

async function authConfirmEmail(token: string) {
    return apiFetch<void>('/auth/confirm-email', {
        logger,
        caller: 'web.auth.confirmEmail',
        body: { token },
    });
}

async function authForgotPassword(email: string, locale: string) {
    return apiFetch<void>('/auth/forgot-password', {
        logger,
        caller: 'web.auth.forgotPassword',
        body: { email, locale },
    });
}

async function authResetPassword(token: string, newPassword: string) {
    return apiFetch<void>('/auth/reset-password', {
        logger,
        caller: 'web.auth.resetPassword',
        body: { token, newPassword },
    });
}

async function authResendConfirmation(accessToken: string, locale: string) {
    return apiFetchAuth<void>(
        '/auth/resend-confirmation',
        {
            logger,
            caller: 'web.auth.resendConfirmation',
            headers: { Cookie: `lang=${locale}` },
            body: {},
        },
        accessToken,
    );
}

type AuthMe = {
    id: number;
    userType: string;
    role: string | null;
    permissions: string[];
    emailVerified: boolean;
};

async function authMe(accessToken: string) {
    return apiFetchAuth<AuthMe>(
        '/auth/me',
        { method: 'GET', logger, caller: 'web.auth.me' },
        accessToken,
    );
}

export {
    authSignIn,
    authSignUp,
    authConfirmEmail,
    authForgotPassword,
    authResetPassword,
    authResendConfirmation,
    authMe,
    ApiMissingRefreshTokenError,
    ApiUnauthorizedError,
    ApiRequestError,
};
export type { SignUpUserType, SignUpInput, AuthMe };
