import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../prisma/prisma.module.js';
import { UserRepository } from './repositories/user.repository.js';

@Module({
  imports: [PrismaModule],
  providers: [UserRepository],
})
export class UserModule {}
