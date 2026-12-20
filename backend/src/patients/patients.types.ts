import type { gender } from '../generated/prisma/enums.js';

export type PatientPreferencesDto = {
    primaryConcernId: number | null;
    preferredGender: gender | null;
    maxBudget: number | null;
    languageIds: number[];
    primaryConcernName: string | null;
};
