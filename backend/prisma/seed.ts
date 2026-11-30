import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import { Pool } from 'pg';
import { gender } from '../src/generated/prisma/client.js';


const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	max: Number(process.env.MAX_POOL_CONNECTIONS) || 10,
	min: Number(process.env.MIN_POOL_CONNECTIONS) || 2,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
async function main() {
	// 1. Create Lookup Data
	const [anxiety, ptsd, depression] = await Promise.all([
		prisma.specialties.upsert({
			where: { name: 'Anxiety' },
			update: {},
			create: { name: 'Anxiety' },
		}),
		prisma.specialties.upsert({
			where: { name: 'PTSD' },
			update: {},
			create: { name: 'PTSD' },
		}),
		prisma.specialties.upsert({
			where: { name: 'Depression' },
			update: {},
			create: { name: 'Depression' },
		}),
	]);

	const [english, arabic, japanese] = await Promise.all([
		prisma.languages.upsert({
			where: { name: 'English' },
			update: {},
			create: { name: 'English' },
		}),
		prisma.languages.upsert({
			where: { name: 'Arabic' },
			update: {},
			create: { name: 'Arabic' },
		}),
		prisma.languages.upsert({
			where: { name: 'Japanese' },
			update: {},
			create: { name: 'Japanese' },
		}),
	]);

	// 2. Create Test Patient
	const patientUser = await prisma.users.upsert({
		where: { email: 'patient.test@example.com' },
		update: {},
		create: {
			first_name: 'Taha',
			last_name: 'Test',
			email: 'patient.test@example.com',
			patients: {
				create: {
					languages: {
						create: [
							{ language_id: english.id },
							{ language_id: arabic.id },
						],
					},
					preferences: {
						create: {
							primary_concern_id: anxiety.id,
							preferred_gender: gender.FEMALE,
							max_budget: 120,
						},
					},
				},
			},
		},
		include: { patients: true },
	});

	// 3. Create 5 Test Counselors
	const mockCounselors = [
		{
			email: 'sara@example.com',
			first_name: 'Sara',
			last_name: 'Amrani',
			gender: gender.FEMALE,
			exp_years: 12,
			price: 80,
			bio: 'Senior anxiety specialist.',
			specialtyIds: [anxiety.id, depression.id],
			languageIds: [arabic.id],
		},
		{
			email: 'lina@example.com',
			first_name: 'Lina',
			last_name: 'Bennani',
			gender: gender.FEMALE,
			exp_years: 4,
			price: 110,
			bio: 'Focuses on anxiety and stress management.',
			specialtyIds: [anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'karim@example.com',
			first_name: 'Karim',
			last_name: 'Mansouri',
			gender: gender.MALE,
			exp_years: 15,
			price: 100,
			bio: 'Trauma and PTSD counselor.',
			specialtyIds: [ptsd.id],
			languageIds: [english.id],
		},
		{
			email: 'maya@example.com',
			first_name: 'Maya',
			last_name: 'Overbudget',
			gender: gender.FEMALE,
			exp_years: 10,
			price: 200, // Should be excluded (budget is 120)
			bio: 'Executive therapist.',
			specialtyIds: [anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'kenji@example.com',
			first_name: 'Kenji',
			last_name: 'Sato',
			gender: gender.MALE,
			exp_years: 10,
			price: 70,
			bio: 'Counselor in Tokyo.',
			specialtyIds: [anxiety.id],
			languageIds: [japanese.id], // Should be excluded (language mismatch)
		},
	];

	for (const c of mockCounselors) {
		await prisma.users.upsert({
			where: { email: c.email },
			update: {},
			create: {
				first_name: c.first_name,
				last_name: c.last_name,
				email: c.email,
				counselors: {
					create: {
						gender: c.gender,
						exp_years: c.exp_years,
						price: c.price,
						bio: c.bio,
						specialties: {
							create: c.specialtyIds.map((id) => ({ specialty_id: id })),
						},
						languages: {
							create: c.languageIds.map((id) => ({ language_id: id })),
						},
					},
				},
			},
		});
	}

	console.log(`Seed complete! Test Patient ID: ${patientUser.patients?.id}`);
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
