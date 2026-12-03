import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '@test-chat-app/prisma/prisma.service.js';

@Injectable()
export class DeviceInfoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(
    id: number,
    options: Omit<Prisma.DeviceInfoFindUniqueArgs, 'where'> = {},
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.findUnique({
      ...options,
      where: { id },
    });
  }

  async findAll(
    args: Prisma.DeviceInfoFindManyArgs = {},
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.findMany(args);
  }

  async findOne(
    args: Prisma.DeviceInfoFindFirstArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.findFirst(args);
  }

  async findUnique<T extends Prisma.DeviceInfoFindUniqueArgs>(
    args: T,
    tx?: Prisma.TransactionClient,
  ): Promise<Prisma.DeviceInfoGetPayload<T> | null> {
    const client = tx ?? this.prisma.client;

    const deviceInfo = await client.deviceInfo.findUnique(
      args as Prisma.DeviceInfoFindUniqueArgs,
    );

    return deviceInfo as Prisma.DeviceInfoGetPayload<T> | null;
  }

  async create(
    args: Prisma.DeviceInfoCreateArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.create(args);
  }

  async createMany(
    args: Prisma.DeviceInfoCreateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.createMany(args);
  }

  async update(
    args: Prisma.DeviceInfoUpdateArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.update(args);
  }

  async updateMany(
    args: Prisma.DeviceInfoUpdateManyArgs,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.updateMany(args);
  }

  async hardDelete(
    where: Prisma.DeviceInfoWhereUniqueInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma.client;

    return client.deviceInfo.delete({ where });
  }
}
