import { z } from 'zod';

const PREFERRED_GENDERS = ['FEMALE', 'MALE', 'OTHER'] as const;

const PATIENT_CONCERN_NAMES = [
    'Anxiety & Panic',
    'Depression & Low Mood',
    'Work & Exam Stress / Burnout',
    'Family & Relationship Dynamics',
    'Grief & Life Transitions',
    'Self-Esteem & Identity',
] as const;

const PATIENT_LANGUAGE_NAMES = [
    'Moroccan Darija',
    'French',
    'Standard Arabic',
    'English',
    'Spanish',
] as const;

const upsertPatientPreferencesSchema = z.object({
    primaryConcernId: z.number().int().positive(),
    preferredGender: z.enum(PREFERRED_GENDERS).nullable(),
    maxBudget: z.number().positive().max(99_999_999.99).nullable(),
    languageIds: z.array(z.number().int().positive()).superRefine((ids, ctx) => {
        if (new Set(ids).size !== ids.length) {
            ctx.addIssue({
                code: 'custom',
                message: 'Language IDs must be unique',
            });
        }
    }),
});

type UpsertPatientPreferencesInput = z.infer<typeof upsertPatientPreferencesSchema>;

export {
    PATIENT_CONCERN_NAMES,
    PATIENT_LANGUAGE_NAMES,
    PREFERRED_GENDERS,
    upsertPatientPreferencesSchema,
};
export type { UpsertPatientPreferencesInput };
