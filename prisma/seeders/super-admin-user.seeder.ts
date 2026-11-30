import { PasswordHasher } from '@nestjs/authentication';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { DefaultRole } from '@test-chat-app/utils/enums/role.enum.js';


function getRequiredEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();

  if (value === undefined || value.length === 0) {
    throw new Error(`${name} must be set to seed the super-admin user.`);
  }

  return value;
}

export default async function seedSuperAdminUser(
  prisma: PrismaClient,
): Promise<void> {
  const email = getRequiredEnvironmentVariable('SUPER_ADMIN_EMAIL');
  const plainTextPassword = getRequiredEnvironmentVariable(
    'SUPER_ADMIN_PASSWORD',
  );
  const username = getRequiredEnvironmentVariable('SUPER_ADMIN_USERNAME')
  const role = await prisma.role.findUnique({
    where: { slug: DefaultRole.SUPER_ADMIN, deletedAt: null },
    select: { id: true },
  });

  if (!role) {
    throw new Error(
      `The ${DefaultRole.SUPER_ADMIN} role must be seeded before the super-admin user.`,
    );
  }

  const passwordHasher = new PasswordHasher();
  const password = await passwordHasher.hash(plainTextPassword);

  await prisma.user.upsert({
    where: { email, deletedAt: null },
    create: {
      username: username,
      email,
      password,
      roleId: role.id,
    },
    update: {
      roleId: role.id,
      isActive: true,
      deletedAt: null,
    },
  });
}
