import 'server-only';

import { decodeJwt } from 'jose';
import { getLocale } from 'next-intl/server';
import {
    getAccessToken,
    getValidAccessToken,
    isAccessTokenExpired,
} from '@repo/api/auth/session';
import { redirect } from '@/i18n/navigation';

/** Nest JWT claim; matches `UserType.PATIENT`. */
const PATIENT_USER_TYPE = 'patient';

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

function isPatientAccessToken(token: string) {
    return getAccessTokenUserType(token) === PATIENT_USER_TYPE;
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

export {
    PATIENT_USER_TYPE,
    getAccessToken,
    getAccessTokenUserType,
    getValidAccessToken,
    isAccessTokenExpired,
    isPatientAccessToken,
    requirePatientAccess,
};
