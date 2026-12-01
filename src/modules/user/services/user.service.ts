import { Injectable } from '@nestjs/common';
import { type User } from '../../../generated/prisma/client.js';
import { UserRepository } from '../repositories/user.repository.js';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  async findUserByUsername(username: string): Promise<User | null> {
    return this.userRepository.findUnique({
      where: { username },
    });
  }
}
