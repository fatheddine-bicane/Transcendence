import 'dotenv/config';
import { hash } from 'argon2';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, gender } from '../src/generated/prisma/client.js';
import {
	ALL_PERMISSION_KEYS,
	PERMISSION_DESCRIPTIONS,
	SYSTEM_ROLE_DESCRIPTIONS,
	SYSTEM_ROLE_PERMISSIONS,
	SystemRole,
	type SystemRoleName,
} from '../src/auth/constants/permissions.js';

const SEED_PASSWORD = 'Password123!';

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

async function seedPermissions() {
	for (const key of ALL_PERMISSION_KEYS) {
		await prisma.permissions.upsert({
			where: { key },
			update: { description: PERMISSION_DESCRIPTIONS[key] },
			create: {
				key,
				description: PERMISSION_DESCRIPTIONS[key],
			},
		});
	}
}

async function seedRoles() {
	const permissions = await prisma.permissions.findMany({
		select: { id: true, key: true },
	});
	const permissionIdByKey = new Map(
		permissions.map((permission) => [permission.key, permission.id]),
	);

	for (const [roleName, permissionKeys] of Object.entries(
		SYSTEM_ROLE_PERMISSIONS,
	) as Array<[SystemRoleName, string[]]>) {
		const role = await prisma.roles.upsert({
			where: { name: roleName },
			update: {
				description: SYSTEM_ROLE_DESCRIPTIONS[roleName],
				is_system: true,
			},
			create: {
				name: roleName,
				description: SYSTEM_ROLE_DESCRIPTIONS[roleName],
				is_system: true,
			},
		});

		await prisma.role_permissions.deleteMany({
			where: { role_id: role.id },
		});

		await prisma.role_permissions.createMany({
			data: permissionKeys.map((key) => {
				const permissionId = permissionIdByKey.get(key);
				if (!permissionId) {
					throw new Error(`Missing permission key in DB: ${key}`);
				}
				return {
					role_id: role.id,
					permission_id: permissionId,
				};
			}),
		});
	}
}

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

async function seedUsersWithRoles(hashedPassword: string) {
	for (const user of seedUsers) {
		const dbUser = await prisma.users.upsert({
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
			select: { id: true },
		});

		await assignUserRole(dbUser.id, user.role);
	}
}

async function seedMatchingFixtures(hashedPassword: string) {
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
	await assignUserRole(patientUser.id, SystemRole.PATIENT);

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
		const counselorUser = await prisma.users.upsert({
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
			select: { id: true },
		});
		await assignUserRole(counselorUser.id, SystemRole.COUNSELOR);
	}

	return patientUser;
}

async function main() {
	const hashedPassword = await hash(SEED_PASSWORD);

	await seedPermissions();
	await seedRoles();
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
