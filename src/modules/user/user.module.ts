import { Module } from '@nestjs/common';
import { PrismaModule } from '@test-chat-app/prisma/prisma.module.js';
import { DeviceInfoRepository } from './repositories/device-info.repository.js';
import { RoleRepository } from './repositories/role.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { UserService } from './services/user.service.js';

@Module({
  imports: [PrismaModule],
  providers: [
    UserRepository,
    RoleRepository,
    DeviceInfoRepository,
    UserService,
  ],
  exports: [UserService],
})
export class UserModule {}
