import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../prisma/prisma.module.js';
import { DeviceInfoRepository } from './repositories/device-info.repository.js';
import { UserRepository } from './repositories/user.repository.js';

@Module({
  imports: [PrismaModule],
  providers: [UserRepository, DeviceInfoRepository],
})
export class UserModule {}
