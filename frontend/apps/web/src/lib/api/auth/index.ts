import 'server-only';

import { parseCookieFromSetCookie } from '@repo/api/auth/cookies';
import { apiFetch, apiFetchAuth, ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';
import { REFRESH_TOKEN_COOKIE } from '@/lib/constants.server';
import type { GenderValue, UpdateProfileInput } from '@/validation/profile';
import type { CounselorReviewStatus } from '@/lib/api/counselors/types';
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
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    city: string | null;
    gender: GenderValue | null;
    bio: string | null;
    profilePictureId: number | null;
    languageIds: number[];
    counselor: {
        reviewStatus: CounselorReviewStatus;
        professionalTitle: string | null;
        price: number | null;
        expYears: number | null;
        licenseNumber: string | null;
        specialties: string[];
    } | null;
};

async function authProfile(accessToken: string, lang: string) {
    return apiFetchAuth<{ profile: AuthProfile }>(
        '/profiles/me',
        { method: 'GET', logger, caller: `${component}.profile`, lang },
        accessToken,
    );
}

async function authUpdateProfile(
    accessToken: string,
    lang: string,
    body: UpdateProfileInput,
    method: 'POST' | 'PATCH',
) {
    return apiFetchAuth<{ profile: AuthProfile }>(
        '/profiles/me',
        { method, body, logger, caller: `${component}.updateProfile`, lang },
        accessToken,
    );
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
