import 'server-only';

import { parseCookieFromSetCookie } from '@repo/api/auth/cookies';
import { apiFetch, apiFetchAuth, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';
import { REFRESH_TOKEN_COOKIE } from '@/lib/constants.server';
import { logger } from '@/lib/logger.server';

const component = 'web.auth';

export {
    COUNSELOR_USER_TYPE,
    PATIENT_USER_TYPE,
    getAccessToken,
    getAccessTokenUserType,
    getValidAccessToken,
    isAccessTokenExpired,
    isPatientAccessToken,
    isWebAccessToken,
    requirePatientAccess,
} from './session';

class ApiMissingRefreshTokenError extends Error {
    constructor() {
        super('API sign-in response missing refreshToken cookie');
        this.name = 'ApiMissingRefreshTokenError';
    }
}

async function authSignIn(email: string, password: string, lang?: string) {
    const { data, error, meta } = await apiFetch<{ accessToken?: string }>('/auth/sign-in', {
        logger,
        caller: `${component}.signIn`,
        lang,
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
    ApiMissingRefreshTokenError,
    ApiUnauthorizedError,
    ApiRequestError,
};
