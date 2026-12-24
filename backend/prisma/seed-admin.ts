import 'dotenv/config';
import { hash } from 'argon2';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { SystemRole } from '../src/auth/constants/permissions.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';

const rawEmail = process.env.ADMIN_EMAIL?.trim();
const rawPassword = process.env.ADMIN_PASSWORD;
const firstName = process.env.ADMIN_FIRST_NAME?.trim() || 'Admin';
const lastName = process.env.ADMIN_LAST_NAME?.trim() || 'User';

if (!rawEmail || !rawPassword) {
    console.error('ADMIN_EMAIL and ADMIN_PASSWORD env vars are required.');
    process.exit(1);
}

const email: string = rawEmail;
const password: string = rawPassword;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.MAX_POOL_CONNECTIONS) || 10,
    min: Number(process.env.MIN_POOL_CONNECTIONS) || 2,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
    await seedSystemRoles(prisma);

    const hashedPassword = await hash(password);
    const adminUser = await prisma.users.upsert({
        where: { email },
        update: {
            hashed_password: hashedPassword,
            first_name: firstName,
            last_name: lastName,
            email_verified_at: new Date(),
        },
        create: {
            email,
            first_name: firstName,
            last_name: lastName,
            hashed_password: hashedPassword,
            email_verified_at: new Date(),
            profile: { create: {} },
            internals: { create: {} },
        },
        select: { id: true, email: true },
    });

    const adminRole = await prisma.roles.findUniqueOrThrow({
        where: { name: SystemRole.ADMIN },
        select: { id: true },
    });

    await prisma.user_roles.upsert({
        where: { user_id: adminUser.id },
        update: { role_id: adminRole.id },
        create: {
            user_id: adminUser.id,
            role_id: adminRole.id,
        },
    });

    console.log(`Admin user ready: ${adminUser.email} (id=${adminUser.id})`);
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });
