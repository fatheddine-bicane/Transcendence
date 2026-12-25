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
    requireGuestAccess,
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

type ProfileGender = 'MALE' | 'FEMALE' | 'OTHER';

type ProfileApiPayload = {
    firstName: string;
    lastName: string;
    email: string;
    profilePictureId: number | null;
    bio: string | null;
    gender: ProfileGender | null;
    languageIds: number[];
};

type AuthProfile = ProfileApiPayload & {
    exists: boolean;
};

type UpdateProfileInput = {
    firstName?: string;
    lastName?: string;
    bio?: string | null;
    gender?: ProfileGender | null;
};

const EMPTY_PROFILE: AuthProfile = {
    firstName: '',
    lastName: '',
    email: '',
    profilePictureId: null,
    bio: null,
    gender: null,
    languageIds: [],
    exists: false,
};

async function authProfile(accessToken: string) {
    const { data, error } = await apiFetchAuth<{ profile: ProfileApiPayload }>(
        '/profiles/me',
        {
            method: 'GET',
            logger,
            caller: `${component}.profile`,
        },
        accessToken,
    );

    if (error) {
        if (error instanceof ApiRequestError && error.status === 404) {
            return { data: { ...EMPTY_PROFILE }, error: null };
        }
        return { data: null, error };
    }

    return {
        data: { ...data.profile, exists: true } satisfies AuthProfile,
        error: null,
    };
}

async function authCreateProfile(accessToken: string, body: UpdateProfileInput) {
    const { data, error } = await apiFetchAuth<{ profile: ProfileApiPayload }>(
        '/profiles/me',
        {
            method: 'POST',
            logger,
            caller: `${component}.createProfile`,
            body,
        },
        accessToken,
    );

    if (error) {
        return { data: null, error };
    }

    return {
        data: { ...data.profile, exists: true } satisfies AuthProfile,
        error: null,
    };
}

async function authUpdateProfile(accessToken: string, body: UpdateProfileInput) {
    const { data, error } = await apiFetchAuth<{ profile: ProfileApiPayload }>(
        '/profiles/me',
        {
            method: 'PATCH',
            logger,
            caller: `${component}.updateProfile`,
            body,
        },
        accessToken,
    );

    if (error) {
        return { data: null, error };
    }

    return {
        data: { ...data.profile, exists: true } satisfies AuthProfile,
        error: null,
    };
}

async function authUpdatePassword(
    accessToken: string,
    currentPassword: string,
    newPassword: string,
) {
    return apiFetchAuth<void>(
        '/auth/change-password',
        {
            method: 'PATCH',
            logger,
            caller: `${component}.updatePassword`,
            body: { currentPassword, newPassword },
        },
        accessToken,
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

export {
    authSignIn,
    authSignOut,
    authChangePassword,
    authProfile,
    authCreateProfile,
    authUpdateProfile,
    authUpdatePassword,
    ApiMissingRefreshTokenError,
    ApiUnauthorizedError,
    ApiRequestError,
};
export type { AuthProfile, SignInData, UpdateProfileInput };
