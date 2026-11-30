import 'dotenv/config';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from './create-prisma-client.js';

type Seeder = (prisma: PrismaClient) => Promise<void>;

function isSeeder(value: unknown): value is Seeder {
  return typeof value === 'function';
}

function getSeederFilename(): string {
  const filename = process.argv.slice(2).find((argument) => argument !== '--');

  if (filename === undefined || !/^[a-z0-9-]+\.seeder\.ts$/.test(filename)) {
    throw new Error(
      'Provide a seeder filename, for example: pnpm run prisma:seed:specific -- roles.seeder.ts',
    );
  }

  return filename;
}

async function main(): Promise<void> {
  const filename = getSeederFilename();
  const moduleUrl = new URL(`./${filename}`, import.meta.url);
  const seederModule: unknown = await import(moduleUrl.href);

  if (
    typeof seederModule !== 'object' ||
    seederModule === null ||
    !('default' in seederModule) ||
    !isSeeder(seederModule.default)
  ) {
    throw new Error(`${filename} must have a default seeder function export.`);
  }

  const seeder = seederModule.default;
  const prisma = createPrismaClient();

  try {
    await seeder(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
