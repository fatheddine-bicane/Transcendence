import 'server-only';

import { decodeJwt } from 'jose';
import { getLocale } from 'next-intl/server';
import {
    getAccessToken,
    getValidAccessToken,
    isAccessTokenExpired,
} from '@repo/api/auth/session';
import { redirect } from '@/i18n/navigation';

/** Nest JWT claims; matches `UserType.PATIENT` / `UserType.COUNSELOR`. */
const PATIENT_USER_TYPE = 'patient';
const COUNSELOR_USER_TYPE = 'counselor';

/**
 * Read Nest `user_type` claim (decode only). Returns `null` if missing/malformed.
 */
function getAccessTokenUserType(token: string) {
    try {
        const payload = decodeJwt(token);
        const userType = payload.user_type;
        return typeof userType === 'string' ? userType : null;
    } catch {
        return null;
    }
}

function getAccessTokenUserId(token: string) {
    try {
        const payload = decodeJwt(token);
        const sub = Number(payload.sub);
        return Number.isInteger(sub) && sub > 0 ? sub : null;
    } catch {
        return null;
    }
}

function isPatientAccessToken(token: string) {
    return getAccessTokenUserType(token) === PATIENT_USER_TYPE;
}

function isCounselorAccessToken(token: string) {
    return getAccessTokenUserType(token) === COUNSELOR_USER_TYPE;
}

/** Web portal allows patients and counselors only (not internal). */
function isWebAccessToken(token: string) {
    const userType = getAccessTokenUserType(token);
    return userType === PATIENT_USER_TYPE || userType === COUNSELOR_USER_TYPE;
}

/**
 * Redirect non-patients away from patient-only routes.
 * Missing/expired tokens are left for `RequireAccess` → SilentRefresh.
 */
async function requirePatientAccess(href = '/dashboard') {
    const accessToken = await getValidAccessToken();
    if (accessToken && !isPatientAccessToken(accessToken)) {
        redirect({ href, locale: await getLocale() });
    }
}

/**
 * Redirect non-counselors away from counselor-only routes.
 * Missing/expired tokens are left for `RequireAccess` → SilentRefresh.
 */
async function requireCounselorAccess(href = '/dashboard') {
    const accessToken = await getValidAccessToken();
    if (accessToken && !isCounselorAccessToken(accessToken)) {
        redirect({ href, locale: await getLocale() });
    }
}

/**
 * Redirect authenticated web users away from guest/landing routes.
 */
async function requireGuestAccess(href = '/dashboard') {
    const accessToken = await getValidAccessToken();
    if (accessToken && isWebAccessToken(accessToken)) {
        redirect({ href, locale: await getLocale() });
    }
}

export {
    COUNSELOR_USER_TYPE,
    PATIENT_USER_TYPE,
    getAccessToken,
    getAccessTokenUserId,
    getAccessTokenUserType,
    getValidAccessToken,
    isAccessTokenExpired,
    isCounselorAccessToken,
    isPatientAccessToken,
    isWebAccessToken,
    requireCounselorAccess,
    requireGuestAccess,
    requirePatientAccess,
};
