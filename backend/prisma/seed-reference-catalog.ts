import type { PrismaClient } from '../src/generated/prisma/client.js';

/** Matching + intake specialties shown in patient preferences. */
export const REFERENCE_SPECIALTIES = [
	'Anxiety',
	'PTSD',
	'Depression',
	'Anxiety & Panic',
	'Depression & Low Mood',
	'Work & Exam Stress / Burnout',
	'Family & Relationship Dynamics',
	'Grief & Life Transitions',
	'Self-Esteem & Identity',
] as const;

/**
 * Preference chips (sync with frontend PATIENT_LANGUAGE_NAMES) plus
 * Arabic/Japanese for matching fixtures.
 */
export const REFERENCE_LANGUAGES = [
	'Moroccan Darija',
	'French',
	'Standard Arabic',
	'English',
	'Spanish',
	'Arabic',
	'Japanese',
] as const;

type CatalogPrisma = Pick<PrismaClient, 'specialties' | 'languages'>;

/** Idempotent reference data — safe for migrate Job / every environment. */
export async function seedReferenceCatalog(
	prisma: CatalogPrisma,
): Promise<void> {
	for (const name of REFERENCE_SPECIALTIES) {
		await prisma.specialties.upsert({
			where: { name },
			update: {},
			create: { name },
		});
	}

	for (const name of REFERENCE_LANGUAGES) {
		await prisma.languages.upsert({
			where: { name },
			update: {},
			create: { name },
		});
	}
}
