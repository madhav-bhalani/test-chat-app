import type { PrismaClient } from '../../src/generated/prisma/client.js';
import roles from '../../src/libs/jsons/roles.json' with { type: 'json' };

export default async function seedRoles(prisma: PrismaClient): Promise<void> {
  await Promise.all(
    roles.map(({ name, slug }) =>
      prisma.role.upsert({
        where: { slug },
        update: { name, isDefault: true },
        create: { name, slug, isDefault: true },
      }),
    ),
  );
}
