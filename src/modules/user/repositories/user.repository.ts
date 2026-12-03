import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '@test-chat-app/prisma/prisma.service.js';

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves one active user by its primary key.
   *
   * The optional arguments support an explicit projection or relation include.
   * The Prisma extension applies `deletedAt: null` to this query.
   */
  async findById(
    id: number,
    options: Omit<Prisma.UserFindUniqueArgs, 'where'> = {},
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.findUnique({
      ...options,
      where: { id },
    });
  }

  /**
   * Retrieves active users with Prisma-supported filtering, ordering, cursor
   * pagination, projection, and relation-loading options.
   */
  async findAll(
    args: Prisma.UserFindManyArgs = {},
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.findMany(args);
  }

  /**
   * Retrieves the first active user matching a non-unique filter.
   * Supply `orderBy` whenever more than one record could match.
   */
  async findOne(
    args: Prisma.UserFindFirstArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.findFirst(args);
  }

  /** Retrieves one active user by a database-unique identifier. */
  async findUnique<T extends Prisma.UserFindUniqueArgs>(
    args: T,
    tx?: Prisma.TransactionClient,
  ): Promise<Prisma.UserGetPayload<T> | null> {
    const client = tx ?? this.prisma.client;

    const user = await client.user.findUnique(
      args as Prisma.UserFindUniqueArgs,
    );

    return user as Prisma.UserGetPayload<T> | null;
  }

  async create(
    args: Prisma.UserCreateArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.create(args);
  }

  async createMany(
    args: Prisma.UserCreateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.createMany(args);
  }

  async update(
    args: Prisma.UserUpdateArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.update(args);
  }

  async updateMany(
    args: Prisma.UserUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.updateMany(args);
  }

  /**
   * Marks one active user as deleted within the supplied transaction.
   * This uses `update` directly so an interactive transaction retains its
   * connection and rollback behavior.
   */
  async softDelete(
    where: Prisma.UserWhereUniqueInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.update({
      where,
      data: { deletedAt: new Date() },
    });
  }

  /**
   * Permanently removes one user. Callers must apply the required retention
   * and authorization policy before using this method.
   */
  async hardDelete(
    where: Prisma.UserWhereUniqueInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.user.delete({ where });
  }
}
