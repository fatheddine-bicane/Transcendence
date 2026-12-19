import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

const PATIENTS_BASE = '/patients';

export type PreferredGender = 'FEMALE' | 'MALE' | 'OTHER';

export type PatientPreferencesDto = {
    primaryConcernId: number | null;
    preferredGender: PreferredGender | null;
    maxBudget: number | null;
    languageIds: number[];
    primaryConcernName: string | null;
};

export type UpsertPatientPreferencesInput = {
    primaryConcernId: number;
    preferredGender?: PreferredGender | null;
    maxBudget?: number | null;
    languageIds: number[];
};

const component = 'web.patients';

async function getPreferences(accessToken: string, lang?: string) {
    return apiFetchAuth<PatientPreferencesDto>(
        `${PATIENTS_BASE}/me/preferences`,
        { method: 'GET', logger, caller: `${component}.getPreferences`, lang },
        accessToken,
    );
}

async function upsertPreferences(
    accessToken: string,
    body: UpsertPatientPreferencesInput,
    lang?: string,
) {
    return apiFetchAuth<PatientPreferencesDto>(
        `${PATIENTS_BASE}/me/preferences`,
        {
            method: 'PUT',
            body,
            logger,
            caller: `${component}.upsertPreferences`,
            lang,
        },
        accessToken,
    );
}

export { getPreferences, upsertPreferences };
