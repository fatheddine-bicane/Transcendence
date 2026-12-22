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
    isCounselorAccessToken,
    isPatientAccessToken,
    isWebAccessToken,
    requireCounselorAccess,
    requirePatientAccess,
} from './session';

class ApiMissingRefreshTokenError extends Error {
    constructor(message = 'API auth response missing refreshToken cookie') {
        super(message);
        this.name = 'ApiMissingRefreshTokenError';
    }
}

async function parseAuthTokenResponse(
    data: { accessToken?: string },
    headers: Headers,
    missingRefreshMessage: string,
) {
    if (!data.accessToken) {
        return { data: null, error: new ApiRequestError(500) };
    }

    const refreshToken = parseCookieFromSetCookie(headers, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
        return {
            data: null,
            error: new ApiMissingRefreshTokenError(missingRefreshMessage),
        };
    }

    return {
        data: {
            accessToken: data.accessToken,
            refreshToken,
        },
        error: null,
    };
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

    return parseAuthTokenResponse(
        data,
        meta.headers,
        'API sign-in response missing refreshToken cookie',
    );
}

type AuthSignUpInput = {
    userType?: 'patient' | 'counselor';
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    city: string;
    password: string;
};

async function authSignUp(input: AuthSignUpInput, lang?: string) {
    const userType = input.userType ?? 'patient';
    const { data, error, meta } = await apiFetch<{ accessToken?: string }>(
        `/auth/sign-up/${userType}`,
        {
            logger,
            caller: `${component}.signUp`,
            lang,
            body: {
                type: userType,
                firstName: input.firstName,
                lastName: input.lastName,
                email: input.email,
                phone: input.phone,
                city: input.city,
                password: input.password,
            },
        },
    );

    if (error) {
        return { data: null, error };
    }

    return parseAuthTokenResponse(
        data,
        meta.headers,
        'API sign-up response missing refreshToken cookie',
    );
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

type AuthProfile = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    city: string | null;
    gender: 'MALE' | 'FEMALE' | null;
    bio: string | null;
    userType: string;
    role: string | null;
};

type UpdateProfileInput = {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    city?: string | null;
    gender?: 'MALE' | 'FEMALE' | null;
    bio?: string | null;
};

const MOCK_DEFAULT_PROFILE: AuthProfile = {
    id: 1,
    firstName: 'Alex',
    lastName: 'Martin',
    email: 'user@transcendence.local',
    phone: '0612345678',
    city: 'Casablanca',
    gender: null,
    bio: null,
    userType: 'PATIENT',
    role: null,
};

let mockProfileStore: AuthProfile = { ...MOCK_DEFAULT_PROFILE };

async function authProfile() {
    return { data: { ...mockProfileStore }, error: null };
}

async function authUpdateProfile(body: UpdateProfileInput) {
    mockProfileStore = {
        ...mockProfileStore,
        ...(body.firstName !== undefined ? { firstName: body.firstName } : {}),
        ...(body.lastName !== undefined ? { lastName: body.lastName } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.gender !== undefined ? { gender: body.gender } : {}),
        ...(body.bio !== undefined ? { bio: body.bio } : {}),
    };
    return { data: { ...mockProfileStore }, error: null };
}

async function authUpdatePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
    lang?: string,
) {
    return apiFetchAuth<void>(
        '/auth/change-password',
        {
            method: 'PATCH',
            logger,
            caller: `${component}.updatePassword`,
            lang,
            body: { currentPassword, newPassword },
        },
        accessToken,
    );
}

export {
    authSignIn,
    authSignUp,
    authSignOut,
    authProfile,
    authUpdateProfile,
    authUpdatePassword,
    ApiMissingRefreshTokenError,
    ApiUnauthorizedError,
    ApiRequestError,
};
export type { AuthProfile, AuthSignUpInput, UpdateProfileInput };
