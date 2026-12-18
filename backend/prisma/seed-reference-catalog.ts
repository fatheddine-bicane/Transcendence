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

/** Languages used by preferences UI and matching fixtures. */
export const REFERENCE_LANGUAGES = [
	'English',
	'Arabic',
	'Japanese',
	'Moroccan Darija',
	'French',
	'Standard Arabic',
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
