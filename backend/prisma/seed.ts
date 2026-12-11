import 'dotenv/config';
import { hash } from 'argon2';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, gender } from '../src/generated/prisma/client.js';

const SEED_PASSWORD = 'Password123!';

const seedUsers = [
	{
		email: 'internal1@example.com',
		first_name: 'Alice',
		last_name: 'Admin',
		relation: 'internals' as const,
	},
	{
		email: 'internal2@example.com',
		first_name: 'Bob',
		last_name: 'Ops',
		relation: 'internals' as const,
	},
	{
		email: 'internal3@example.com',
		first_name: 'Carol',
		last_name: 'Support',
		relation: 'internals' as const,
	},
	{
		email: 'counselor1@example.com',
		first_name: 'Diana',
		last_name: 'Guide',
		relation: 'counselors' as const,
	},
	{
		email: 'counselor2@example.com',
		first_name: 'Ethan',
		last_name: 'Mentor',
		relation: 'counselors' as const,
	},
	{
		email: 'counselor3@example.com',
		first_name: 'Fiona',
		last_name: 'Coach',
		relation: 'counselors' as const,
	},
	{
		email: 'patient1@example.com',
		first_name: 'Grace',
		last_name: 'Client',
		relation: 'patients' as const,
	},
	{
		email: 'patient2@example.com',
		first_name: 'Henry',
		last_name: 'Member',
		relation: 'patients' as const,
	},
	{
		email: 'patient3@example.com',
		first_name: 'Ivy',
		last_name: 'Visitor',
		relation: 'patients' as const,
	},
];

const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	max: Number(process.env.MAX_POOL_CONNECTIONS) || 10,
	min: Number(process.env.MIN_POOL_CONNECTIONS) || 2,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
	const hashedPassword = await hash(SEED_PASSWORD);

	// 1. Seed Base Users (with login credentials & empty profile)
	for (const user of seedUsers) {
		await prisma.users.upsert({
			where: { email: user.email },
			update: {},
			create: {
				email: user.email,
				first_name: user.first_name,
				last_name: user.last_name,
				hashed_password: hashedPassword,
				email_verified_at: new Date(),
				profile: { create: {} },
				[user.relation]: { create: {} },
			},
		});
	}

	// 2. Create Lookup Data (Specialties & Languages)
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

	// 3. Create Test Patient for Matching (languages live on user.profile)
	const patientUser = await prisma.users.upsert({
		where: { email: 'patient.test@example.com' },
		update: {},
		create: {
			first_name: 'Taha',
			last_name: 'Test',
			email: 'patient.test@example.com',
			hashed_password: hashedPassword,
			email_verified_at: new Date(),
			profile: {
				create: {
					gender: gender.MALE,
					languages: {
						create: [
							{ language_id: english.id },
							{ language_id: arabic.id },
						],
					},
				},
			},
			patients: {
				create: {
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

	// 4. Create 5 Test Counselors for Matching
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
			price: 200, // Excluded (budget is 120)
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
			languageIds: [japanese.id], // Excluded (language mismatch)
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
				hashed_password: hashedPassword,
				email_verified_at: new Date(),
				profile: {
					create: {
						gender: c.gender,
						bio: c.bio,
						languages: {
							create: c.languageIds.map((id) => ({ language_id: id })),
						},
					},
				},
				counselors: {
					create: {
						exp_years: c.exp_years,
						price: c.price,
						specialties: {
							create: c.specialtyIds.map((id) => ({ specialty_id: id })),
						},
					},
				},
			},
		});
	}

	console.log(
		`Seed complete! Seeded ${seedUsers.length} base users (password: ${SEED_PASSWORD}) + matching test profiles (Test Patient ID: ${patientUser.patients?.id}).`,
	);
}

main()
	.catch((error) => {
		console.error(error);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
		await pool.end();
	});
