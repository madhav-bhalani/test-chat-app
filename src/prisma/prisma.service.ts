import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { paranoidExtension } from './prisma.extensions.js';

const extendPrismaClient = (client: PrismaClient) => client.$extends(paranoidExtension);

export type ExtendedPrismaClient = ReturnType<typeof extendPrismaClient>;

@Injectable()
export class PrismaService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly baseClient: PrismaClient;
  readonly client: ExtendedPrismaClient;

  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('database.url');

    this.baseClient = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    this.client = extendPrismaClient(this.baseClient);
  }

  async onModuleInit(): Promise<void> {
    await this.baseClient.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.baseClient.$disconnect();
  }
}
