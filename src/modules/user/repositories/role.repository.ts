import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '@test-chat-app/prisma/prisma.service.js';

@Injectable()
export class RoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Retrieves one active role by a database-unique identifier. */
  async findUnique<T extends Prisma.RoleFindUniqueArgs>(
    args: T,
    tx?: Prisma.TransactionClient,
  ): Promise<Prisma.RoleGetPayload<T> | null> {
    const client = tx ?? this.prisma.client;

    const role = await client.role.findUnique(
      args as Prisma.RoleFindUniqueArgs,
    );

    return role as Prisma.RoleGetPayload<T> | null;
  }
}
