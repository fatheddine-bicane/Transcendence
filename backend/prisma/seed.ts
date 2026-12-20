import 'dotenv/config';
import { hash } from 'argon2';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import {
	PrismaClient,
	counselors_review_status,
	gender,
	slot_state,
} from '../src/generated/prisma/client.js';
import {
	SystemRole,
	type SystemRoleName,
} from '../src/auth/constants/permissions.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { seedReferenceCatalog } from './seed-reference-catalog.js';

const SEED_PASSWORD = 'Password123!';

const MOROCCAN_CITIES = [
	'casablanca',
	'rabat',
	'marrakech',
	'fes',
	'tangier',
	'agadir',
	'meknes',
	'oujda',
	'kenitra',
	'tetouan',
] as const;

const MOROCCAN_PHONE_PREFIXES = ['06', '07', '05'] as const;

function randomCity(): string {
	return MOROCCAN_CITIES[Math.floor(Math.random() * MOROCCAN_CITIES.length)]!;
}

function randomMoroccanPhone(): string {
	const prefix =
		MOROCCAN_PHONE_PREFIXES[
			Math.floor(Math.random() * MOROCCAN_PHONE_PREFIXES.length)
		]!;
	const subscriber = String(Math.floor(10_000_000 + Math.random() * 90_000_000));
	return `${prefix}${subscriber}`;
}

type SeedUser = {
	email: string;
	first_name: string;
	last_name: string;
	relation: 'internals' | 'counselors' | 'patients';
	role: SystemRoleName;
};

const seedUsers: SeedUser[] = [
	{
		email: 'internal1@example.com',
		first_name: 'Alice',
		last_name: 'Admin',
		relation: 'internals',
		role: SystemRole.ADMIN,
	},
	{
		email: 'internal2@example.com',
		first_name: 'Bob',
		last_name: 'Ops',
		relation: 'internals',
		role: SystemRole.MODERATOR,
	},
	{
		email: 'internal3@example.com',
		first_name: 'Carol',
		last_name: 'Support',
		relation: 'internals',
		role: SystemRole.STAFF,
	},
	{
		email: 'counselor1@example.com',
		first_name: 'Diana',
		last_name: 'Guide',
		relation: 'counselors',
		role: SystemRole.COUNSELOR,
	},
	{
		email: 'counselor2@example.com',
		first_name: 'Ethan',
		last_name: 'Mentor',
		relation: 'counselors',
		role: SystemRole.COUNSELOR,
	},
	{
		email: 'counselor3@example.com',
		first_name: 'Fiona',
		last_name: 'Coach',
		relation: 'counselors',
		role: SystemRole.COUNSELOR,
	},
	{
		email: 'patient1@example.com',
		first_name: 'Grace',
		last_name: 'Client',
		relation: 'patients',
		role: SystemRole.PATIENT,
	},
	{
		email: 'patient2@example.com',
		first_name: 'Henry',
		last_name: 'Member',
		relation: 'patients',
		role: SystemRole.PATIENT,
	},
	{
		email: 'patient3@example.com',
		first_name: 'Ivy',
		last_name: 'Visitor',
		relation: 'patients',
		role: SystemRole.PATIENT,
	},
];

const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	max: Number(process.env.MAX_POOL_CONNECTIONS) || 10,
	min: Number(process.env.MIN_POOL_CONNECTIONS) || 2,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function assignUserRole(userId: number, roleName: SystemRoleName) {
	const role = await prisma.roles.findUnique({
		where: { name: roleName },
		select: { id: true },
	});
	if (!role) {
		throw new Error(`Missing system role: ${roleName}`);
	}

	await prisma.user_roles.upsert({
		where: { user_id: userId },
		update: { role_id: role.id },
		create: {
			user_id: userId,
			role_id: role.id,
		},
	});
}

function buildFutureOpenSlots(
	counselorId: number,
	count: number,
): Array<{
	counselor_id: number;
	start_time: Date;
	end_time: Date;
	slot_state: typeof slot_state.LIVE;
}> {
	const hourMs = 60 * 60 * 1000;

	return Array.from({ length: count }, (_, slotIndex) => {
		const start = new Date();
		start.setDate(start.getDate() + 1 + slotIndex);
		start.setHours(10 + (slotIndex % 4), 0, 0, 0);

		return {
			counselor_id: counselorId,
			start_time: start,
			end_time: new Date(start.getTime() + hourMs),
			slot_state: slot_state.LIVE,
		};
	});
}

async function seedUsersWithRoles(hashedPassword: string) {
	for (const user of seedUsers) {
		const phone = randomMoroccanPhone();
		const city = randomCity();
		const dbUser = await prisma.users.upsert({
			where: { email: user.email },
			update: {
				phone,
				city,
				...(user.relation === 'counselors' && {
					counselors: {
						upsert: {
							create: { city },
							update: { city },
						},
					},
				}),
			},
			create: {
				email: user.email,
				first_name: user.first_name,
				last_name: user.last_name,
				phone,
				city,
				hashed_password: hashedPassword,
				email_verified_at: new Date(),
				profile: { create: {} },
				[user.relation]: {
					create: user.relation === 'counselors' ? { city } : {},
				},
			},
			select: { id: true },
		});

		await assignUserRole(dbUser.id, user.role);
	}
}

async function seedMatchingFixtures(hashedPassword: string) {
	await seedReferenceCatalog(prisma);

	const [anxiety, ptsd, depression] = await Promise.all([
		prisma.specialties.findUniqueOrThrow({ where: { name: 'Anxiety' } }),
		prisma.specialties.findUniqueOrThrow({ where: { name: 'PTSD' } }),
		prisma.specialties.findUniqueOrThrow({
			where: { name: 'Depression' },
		}),
	]);

	const [english, arabic, japanese] = await Promise.all([
		prisma.languages.findUniqueOrThrow({ where: { name: 'English' } }),
		prisma.languages.findUniqueOrThrow({ where: { name: 'Arabic' } }),
		prisma.languages.findUniqueOrThrow({ where: { name: 'Japanese' } }),
	]);

	async function ensurePatientMatchingProfile(input: {
		email: string;
		firstName: string;
		lastName: string;
		languageIds: number[];
	}) {
		const phone = randomMoroccanPhone();
		const city = randomCity();
		const user = await prisma.users.upsert({
			where: { email: input.email },
			update: {
				first_name: input.firstName,
				last_name: input.lastName,
				phone,
				city,
			},
			create: {
				first_name: input.firstName,
				last_name: input.lastName,
				email: input.email,
				phone,
				city,
				hashed_password: hashedPassword,
				email_verified_at: new Date(),
				profile: {
					create: {
						gender: gender.MALE,
					},
				},
				patients: {
					create: {},
				},
			},
			select: {
				id: true,
				profile: { select: { id: true } },
				patients: { select: { id: true } },
			},
		});

		if (!user.profile || !user.patients) {
			throw new Error(`Missing profile/patient for ${input.email}`);
		}

		await prisma.profiles.update({
			where: { id: user.profile.id },
			data: { gender: gender.MALE },
		});

		await prisma.profile_languages.deleteMany({
			where: { profile_id: user.profile.id },
		});
		await prisma.profile_languages.createMany({
			data: input.languageIds.map((language_id) => ({
				profile_id: user.profile!.id,
				language_id,
			})),
		});

		const existingPref = await prisma.patient_preferences.findFirst({
			where: { patient_id: user.patients.id },
			orderBy: { created_at: 'desc' },
		});
		if (existingPref) {
			await prisma.patient_preferences.update({
				where: { id: existingPref.id },
				data: {
					primary_concern_id: anxiety.id,
					preferred_gender: gender.FEMALE,
					max_budget: 600,
				},
			});
		} else {
			await prisma.patient_preferences.create({
				data: {
					patient_id: user.patients.id,
					primary_concern_id: anxiety.id,
					preferred_gender: gender.FEMALE,
					max_budget: 600,
				},
			});
		}

		await assignUserRole(user.id, SystemRole.PATIENT);
		return user;
	}

	const patientUser = await ensurePatientMatchingProfile({
		email: 'patient.test@example.com',
		firstName: 'Taha',
		lastName: 'Test',
		languageIds: [english.id, arabic.id],
	});
	await ensurePatientMatchingProfile({
		email: 'patient1@example.com',
		firstName: 'Grace',
		lastName: 'Client',
		languageIds: [english.id, arabic.id],
	});
	await ensurePatientMatchingProfile({
		email: 'patient2@example.com',
		firstName: 'Henry',
		lastName: 'Member',
		languageIds: [english.id],
	});
	await ensurePatientMatchingProfile({
		email: 'patient3@example.com',
		firstName: 'Ivy',
		lastName: 'Visitor',
		languageIds: [arabic.id],
	});

	// Listing fixtures: APPROVED counselors cover each specialty, language, and fee band.
	// One PENDING counselor stays hidden from patient search.
	const mockCounselors = [
		{
			email: 'sara@example.com',
			first_name: 'Sara',
			last_name: 'Amrani',
			gender: gender.FEMALE,
			exp_years: 12,
			price: 280,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Senior anxiety and depression specialist.',
			specialtyIds: [anxiety.id, depression.id],
			languageIds: [arabic.id],
		},
		{
			email: 'lina@example.com',
			first_name: 'Lina',
			last_name: 'Bennani',
			gender: gender.FEMALE,
			exp_years: 4,
			price: 320,
			reviewStatus: counselors_review_status.APPROVED,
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
			price: 400,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Trauma and PTSD counselor.',
			specialtyIds: [ptsd.id],
			languageIds: [english.id, arabic.id],
		},
		{
			email: 'maya@example.com',
			first_name: 'Maya',
			last_name: 'El Fassi',
			gender: gender.FEMALE,
			exp_years: 10,
			price: 550,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Executive depression and anxiety therapist.',
			specialtyIds: [depression.id, anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'kenji@example.com',
			first_name: 'Kenji',
			last_name: 'Sato',
			gender: gender.MALE,
			exp_years: 8,
			price: 300,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Anxiety counselor practicing in Japanese.',
			specialtyIds: [anxiety.id],
			languageIds: [japanese.id],
		},
		{
			email: 'nadia@example.com',
			first_name: 'Nadia',
			last_name: 'Cherkaoui',
			gender: gender.FEMALE,
			exp_years: 9,
			price: 480,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Bilingual PTSD and anxiety specialist.',
			specialtyIds: [ptsd.id, anxiety.id],
			languageIds: [arabic.id, english.id],
		},
		{
			email: 'imane@example.com',
			first_name: 'Imane',
			last_name: 'Benjelloun',
			gender: gender.FEMALE,
			exp_years: 7,
			price: 300,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Empowering sustainable recovery and emotional balance at your own pace.',
			specialtyIds: [depression.id],
			languageIds: [arabic.id, english.id],
		},
		{
			email: 'omar@example.com',
			first_name: 'Omar',
			last_name: 'Alami',
			gender: gender.MALE,
			exp_years: 12,
			price: 550,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Gentle, trauma-informed care to help you process the past safely.',
			specialtyIds: [ptsd.id, anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'salma@example.com',
			first_name: 'Salma',
			last_name: 'Tazi',
			gender: gender.FEMALE,
			exp_years: 6,
			price: 260,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Creating a calm space for anxiety and everyday overwhelm.',
			specialtyIds: [anxiety.id],
			languageIds: [arabic.id],
		},
		{
			email: 'youssef.chaoui@example.com',
			first_name: 'Youssef',
			last_name: 'Chaoui',
			gender: gender.MALE,
			exp_years: 14,
			price: 420,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Practical guidance for mood changes and life transitions.',
			specialtyIds: [depression.id, anxiety.id],
			languageIds: [english.id, arabic.id],
		},
		{
			email: 'fatima@example.com',
			first_name: 'Fatima',
			last_name: 'Zahraoui',
			gender: gender.FEMALE,
			exp_years: 11,
			price: 360,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Supportive therapy for depression with a culturally grounded approach.',
			specialtyIds: [depression.id],
			languageIds: [arabic.id, english.id],
		},
		{
			email: 'amine@example.com',
			first_name: 'Amine',
			last_name: 'Kadiri',
			gender: gender.MALE,
			exp_years: 5,
			price: 290,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Helping young adults navigate anxiety and academic pressure.',
			specialtyIds: [anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'hiba@example.com',
			first_name: 'Hiba',
			last_name: 'Lahlou',
			gender: gender.FEMALE,
			exp_years: 13,
			price: 500,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Trauma-focused counseling with an emphasis on safety and trust.',
			specialtyIds: [ptsd.id],
			languageIds: [arabic.id],
		},
		{
			email: 'rachid@example.com',
			first_name: 'Rachid',
			last_name: 'Bennani',
			gender: gender.MALE,
			exp_years: 18,
			price: 600,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Senior clinician for complex trauma and long-term recovery.',
			specialtyIds: [ptsd.id, depression.id],
			languageIds: [english.id, arabic.id],
		},
		{
			email: 'aicha@example.com',
			first_name: 'Aicha',
			last_name: 'Idrissi',
			gender: gender.FEMALE,
			exp_years: 8,
			price: 340,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Warm, structured sessions for panic and worry.',
			specialtyIds: [anxiety.id, depression.id],
			languageIds: [arabic.id, english.id],
		},
		{
			email: 'mehdi@example.com',
			first_name: 'Mehdi',
			last_name: 'Sefrioui',
			gender: gender.MALE,
			exp_years: 9,
			price: 380,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'CBT-informed support for mood and workplace stress.',
			specialtyIds: [depression.id],
			languageIds: [english.id],
		},
		{
			email: 'soukaina@example.com',
			first_name: 'Soukaina',
			last_name: 'El Ouardi',
			gender: gender.FEMALE,
			exp_years: 4,
			price: 270,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Accessible counseling for first-time therapy seekers.',
			specialtyIds: [anxiety.id],
			languageIds: [arabic.id],
		},
		{
			email: 'tarik@example.com',
			first_name: 'Tarik',
			last_name: 'Naciri',
			gender: gender.MALE,
			exp_years: 16,
			price: 470,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Integrative care for PTSD and anxiety in bilingual clients.',
			specialtyIds: [ptsd.id, anxiety.id],
			languageIds: [english.id, arabic.id],
		},
		{
			email: 'zineb@example.com',
			first_name: 'Zineb',
			last_name: 'Alaoui',
			gender: gender.FEMALE,
			exp_years: 10,
			price: 410,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Strength-based work around self-esteem and low mood.',
			specialtyIds: [depression.id, anxiety.id],
			languageIds: [english.id],
		},
		{
			email: 'hassan@example.com',
			first_name: 'Hassan',
			last_name: 'Bouzidi',
			gender: gender.MALE,
			exp_years: 7,
			price: 330,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Clear, collaborative sessions for anxiety management.',
			specialtyIds: [anxiety.id],
			languageIds: [arabic.id, english.id],
		},
		{
			email: 'meriem@example.com',
			first_name: 'Meriem',
			last_name: 'Chraibi',
			gender: gender.FEMALE,
			exp_years: 15,
			price: 520,
			reviewStatus: counselors_review_status.APPROVED,
			bio: 'Experienced support for trauma recovery and emotional regulation.',
			specialtyIds: [ptsd.id, depression.id],
			languageIds: [arabic.id, english.id, japanese.id],
		},
		{
			email: 'youssef@example.com',
			first_name: 'Youssef',
			last_name: 'Pending',
			gender: gender.MALE,
			exp_years: 3,
			price: 260,
			reviewStatus: counselors_review_status.PENDING,
			bio: 'Pending review — should not appear in patient listings.',
			specialtyIds: [depression.id],
			languageIds: [arabic.id],
		},
	];

	for (const [index, c] of mockCounselors.entries()) {
		const phone = randomMoroccanPhone();
		const city = randomCity();
		const counselorUser = await prisma.users.upsert({
			where: { email: c.email },
			update: {
				first_name: c.first_name,
				last_name: c.last_name,
				phone,
				city,
				profile: {
					upsert: {
						create: {
							gender: c.gender,
							bio: c.bio,
						},
						update: {
							gender: c.gender,
							bio: c.bio,
						},
					},
				},
				counselors: {
					upsert: {
						create: {
							exp_years: c.exp_years,
							price: c.price,
							city,
							review_status: c.reviewStatus,
						},
						update: {
							exp_years: c.exp_years,
							price: c.price,
							city,
							review_status: c.reviewStatus,
						},
					},
				},
			},
			create: {
				first_name: c.first_name,
				last_name: c.last_name,
				email: c.email,
				phone,
				city,
				hashed_password: hashedPassword,
				email_verified_at: new Date(),
				profile: {
					create: {
						gender: c.gender,
						bio: c.bio,
					},
				},
				counselors: {
					create: {
						exp_years: c.exp_years,
						price: c.price,
						city,
						review_status: c.reviewStatus,
					},
				},
			},
			select: {
				id: true,
				profile: { select: { id: true } },
				counselors: { select: { id: true } },
			},
		});

		if (!counselorUser.profile || !counselorUser.counselors) {
			throw new Error(`Missing profile/counselor for ${c.email}`);
		}

		await prisma.profile_languages.deleteMany({
			where: { profile_id: counselorUser.profile.id },
		});
		await prisma.profile_languages.createMany({
			data: c.languageIds.map((language_id) => ({
				profile_id: counselorUser.profile!.id,
				language_id,
			})),
		});

		await prisma.counselor_specialties.deleteMany({
			where: { counselor_id: counselorUser.counselors.id },
		});
		await prisma.counselor_specialties.createMany({
			data: c.specialtyIds.map((specialty_id) => ({
				counselor_id: counselorUser.counselors!.id,
				specialty_id,
			})),
		});

		await prisma.slots.deleteMany({
			where: { counselor_id: counselorUser.counselors.id },
		});

		if (c.reviewStatus === counselors_review_status.APPROVED) {
			const openSlotCount = [3, 2, 1, 0, 3, 2][index % 6];
			if (openSlotCount > 0) {
				await prisma.slots.createMany({
					data: buildFutureOpenSlots(
						counselorUser.counselors.id,
						openSlotCount,
					),
				});
			}
		}

		await assignUserRole(counselorUser.id, SystemRole.COUNSELOR);
	}

	return patientUser;
}

async function main() {
	const hashedPassword = await hash(SEED_PASSWORD);

	await seedSystemRoles(prisma);
	await seedUsersWithRoles(hashedPassword);
	const patientUser = await seedMatchingFixtures(hashedPassword);

	console.log(
		`Seed complete! Seeded permissions, system roles, ${seedUsers.length} base users (password: ${SEED_PASSWORD}) + matching test profiles (Test Patient ID: ${patientUser.patients?.id}).`,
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
