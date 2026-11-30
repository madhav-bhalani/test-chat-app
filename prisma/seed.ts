import 'dotenv/config';
import { createPrismaClient } from './seeders/create-prisma-client.js';
import seedRoles from './seeders/roles.seeder.js';
import seedSuperAdminUser from './seeders/super-admin-user.seeder.js';

async function main(): Promise<void> {
  const prisma = createPrismaClient();

  try {
    await seedRoles(prisma);
    await seedSuperAdminUser(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
