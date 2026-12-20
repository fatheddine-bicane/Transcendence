import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedSystemRoles } from '../src/roles/seed-system-roles.js';
import { seedReferenceCatalog } from './seed-reference-catalog.js';

/**
 * Essential catalog only (permissions + system roles + reference specialties/languages).
 * Idempotent via upsert — safe to run on every migrate Job.
 * Local fake users stay in prisma/seed.ts.
 */
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
    await seedSystemRoles(prisma);
    await seedReferenceCatalog(prisma);
    console.log(
        'System permissions, roles, and reference catalog seeded.',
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
