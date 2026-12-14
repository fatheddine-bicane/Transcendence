import 'server-only';

import { parseCookieFromSetCookie } from '@repo/api/auth/cookies';
import { apiFetch, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';
import { REFRESH_TOKEN_COOKIE } from '@/lib/constants.server';
import { logger } from '@/lib/logger.server';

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
        caller: 'web.auth.signIn',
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

export { authSignIn, ApiMissingRefreshTokenError, ApiUnauthorizedError, ApiRequestError };
