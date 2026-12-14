import 'server-only';

import { parseCookieFromSetCookie } from '@repo/api/auth/cookies';
import { apiFetch, apiFetchAuth, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';
import { REFRESH_TOKEN_COOKIE } from '@/lib/constants.server';
import { logger } from '@/lib/logger.server';

export {
    INTERNAL_USER_TYPE,
    getAccessToken,
    getAccessTokenUserType,
    getValidAccessToken,
    getValidInternalAccessToken,
    isAccessTokenExpired,
    isInternalAccessToken,
} from './session';

class ApiMissingRefreshTokenError extends Error {
    constructor() {
        super('API sign-in response missing refreshToken cookie');
        this.name = 'ApiMissingRefreshTokenError';
    }
}

type SignInSessionData = {
    mustChangePassword?: false;
    accessToken: string;
    refreshToken: string;
};

type SignInPasswordChangeData = {
    mustChangePassword: true;
    changePasswordToken: string;
};

type SignInData = SignInSessionData | SignInPasswordChangeData;

type SignInApiResponse = {
    accessToken?: string;
    mustChangePassword?: boolean;
    changePasswordToken?: string;
};

const component = 'internal.auth';

async function authSignIn(email: string, password: string) {
    const { data, error, meta } = await apiFetch<SignInApiResponse>('/auth/sign-in', {
        logger,
        caller: `${component}.signIn`,
        body: { email, password },
    });

    if (error) {
        return { data: null, error };
    }

    if (data.mustChangePassword === true) {
        if (!data.changePasswordToken) {
            return { data: null, error: new ApiRequestError(500) };
        }
        return {
            data: {
                mustChangePassword: true as const,
                changePasswordToken: data.changePasswordToken,
            } satisfies SignInPasswordChangeData,
            error: null,
        };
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
        } satisfies SignInSessionData,
        error: null,
    };
}

async function authChangePassword(changePasswordToken: string, newPassword: string) {
    const { error } = await apiFetch('/auth/change-password', {
        method: 'POST',
        logger,
        caller: `${component}.changePassword`,
        headers: {
            Authorization: `Bearer ${changePasswordToken}`,
        },
        body: { newPassword },
    });

    if (error) {
        return { data: null, error };
    }

    return { data: { ok: true as const }, error: null };
}

/** Revoke Nest refresh-token family. Requires Bearer access + refresh cookie. */
async function authSignOut(refreshToken: string, accessToken: string) {
    return apiFetchAuth<void>(
        '/auth/logout',
        {
            method: 'POST',
            logger,
            caller: `${component}.signOut`,
            headers: {
                Cookie: `${REFRESH_TOKEN_COOKIE}=${refreshToken}`,
            },
            body: {},
        },
        accessToken,
    );
}

export {
    authSignIn,
    authSignOut,
    authChangePassword,
    ApiMissingRefreshTokenError,
    ApiUnauthorizedError,
    ApiRequestError,
};
export type { SignInData };
