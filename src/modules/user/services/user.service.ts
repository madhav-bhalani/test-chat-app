import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  adjectives,
  animals,
  colors,
  NumberDictionary,
  uniqueNamesGenerator,
} from 'unique-names-generator';
import {
  AuthProvider,
  type DeviceInfo,
  Prisma,
  type User,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '@test-chat-app/prisma/prisma.service.js';
import { DeviceInfoRepository } from '../repositories/device-info.repository.js';
import { RoleRepository } from '../repositories/role.repository.js';
import { UserRepository } from '../repositories/user.repository.js';
import {
  DevicePlatform,
  MobileOS,
} from '@test-chat-app/utils/enums/common.enum.js';
import { DefaultRole } from '@test-chat-app/utils/enums/role.enum.js';
import { RedisService } from '../../redis/redis.service.js';
import {
  DefaultRoleNotFound,
  EmailAlreadyExists,
  UnableToGenerateRandomUsername,
  UsernameAlreadyExists,
} from '@test-chat-app/utils/string.constants.js';

const USERNAME_RESERVATION_TTL_SECONDS = 15 * 60;
const MAX_USERNAME_GENERATION_ATTEMPTS = 20;
const USERNAME_RESERVATION_KEY_PREFIX = 'signup:username:';

const USER_ROLE_SELECTION = {
  id: true,
  name: true,
  slug: true,
} satisfies Prisma.RoleSelect;

export type UserWithRole = Prisma.UserGetPayload<{
  include: { role: { select: typeof USER_ROLE_SELECTION } };
}>;

export interface CreateDeviceSessionParams {
  userId: number;
  sessionId: string;
  devicePlatform: DevicePlatform;
  deviceToken?: string;
  deviceUniqueId?: string;
  deviceModel?: string;
  os?: MobileOS;
  appVersion?: string;
  browserName?: string;
  browserVersion?: string;
}

export type EmailVerificationTokenStatus = 'valid' | 'invalid' | 'expired';

export interface CreateRegisteredUserParams {
  signupSessionId: string;
  username: string;
  email: string;
  passwordHash: string;
  roleId: number;
  emailVerificationToken: string;
  emailVerificationTokenExpiry: Date;
}

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userRepository: UserRepository,
    private readonly roleRepository: RoleRepository,
    private readonly deviceInfoRepository: DeviceInfoRepository,
    private readonly redisService: RedisService,
  ) {}

  generateUsername(): string {
    const wordDictionaries = [adjectives, animals, colors];
    const firstDictionaryIndex = Math.floor(
      Math.random() * wordDictionaries.length,
    );
    let secondDictionaryIndex = Math.floor(
      Math.random() * (wordDictionaries.length - 1),
    );

    if (secondDictionaryIndex >= firstDictionaryIndex) {
      secondDictionaryIndex += 1;
    }

    return uniqueNamesGenerator({
      dictionaries: [
        wordDictionaries[firstDictionaryIndex],
        wordDictionaries[secondDictionaryIndex],
        NumberDictionary.generate({ min: 10, max: 99 }),
      ],
      separator: '',
      style: 'capital',
    });
  }

  async getRandomUsername(signupSessionId: string): Promise<string> {
    for (
      let attempt = 0;
      attempt < MAX_USERNAME_GENERATION_ATTEMPTS;
      attempt += 1
    ) {
      const username = this.generateUsername();
      const reserved = await this.reserveUsername(username, signupSessionId);

      if (!reserved) {
        continue;
      }

      const existingUser = await this.findUserByUsername(username);
      if (existingUser !== null) {
        await this.releaseUsernameReservation(username, signupSessionId);
        continue;
      }

      const reservationReplaced = await this.replaceUsernameReservation(
        username,
        signupSessionId,
      );

      if (reservationReplaced) {
        return username;
      }
    }

    return ResponseHandler.sendInternalServerError(UnableToGenerateRandomUsername);
  }

  async prepareSignup(
    signupSessionId: string,
    username: string,
    email: string,
  ): Promise<number> {
    const reservedSessionId = await this.redisService.client.get(
      this.usernameReservationKey(username),
    );

    if (reservedSessionId !== signupSessionId) {
      return ResponseHandler.sendBadRequest(UsernameAlreadyExists);
    }

    const existingEmail = await this.findUserByEmail(email);
    if (existingEmail) {
      return ResponseHandler.sendBadRequest(EmailAlreadyExists);
    }

    const defaultRole = await this.roleRepository.findUnique({
      where: { slug: DefaultRole.USER },
      select: { id: true, isActive: true },
    });

    if (!defaultRole || !defaultRole.isActive) {
      return ResponseHandler.sendInternalServerError(DefaultRoleNotFound);
    }

    return defaultRole.id;
  }

  async createRegisteredUser(
    params: CreateRegisteredUserParams,
  ): Promise<{ id: number; email: string }> {
    try {
      const user = await this.userRepository.create({
        data: {
          username: params.username,
          email: params.email,
          password: params.passwordHash,
          roleId: params.roleId,
          authProvider: AuthProvider.manual,
          isActive: false,
          isEmailVerified: false,
          emailVerificationToken: params.emailVerificationToken,
          emailVerificationTokenExpiry: params.emailVerificationTokenExpiry,
        },
        select: {
          id: true,
          email: true,
        },
      });

      await this.releaseUsernameReservation(
        params.username,
        params.signupSessionId,
      );

      return user;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const metaText = JSON.stringify(error.meta ?? '');

        if (metaText.includes('username')) {
          await this.releaseUsernameReservation(
            params.username,
            params.signupSessionId,
          );
          return ResponseHandler.sendBadRequest(UsernameAlreadyExists);
        }

        return ResponseHandler.sendBadRequest(EmailAlreadyExists);
      }

      throw error;
    }
  }

  async findUserByUsername(username: string): Promise<User | null> {
    return this.userRepository.findUnique({
      where: { username },
    });
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findUnique({
      where: { email },
    });
  }

  async findUserById(userId: number): Promise<User | null> {
    return this.userRepository.findUnique({
      where: { id: userId },
    });
  }

  async findUserByEmailWithRole(email: string): Promise<UserWithRole | null> {
    return this.userRepository.findUnique({
      where: { email },
      include: {
        role: {
          select: USER_ROLE_SELECTION,
        },
      },
    });
  }

  async setEmailVerificationToken(
    userId: number,
    emailVerificationToken: string,
    emailVerificationTokenExpiry: Date,
  ): Promise<void> {
    await this.userRepository.update({
      where: { id: userId },
      data: {
        emailVerificationToken,
        emailVerificationTokenExpiry,
      },
    });
  }

  async getEmailVerificationTokenStatus(
    userId: number,
    token: string,
  ): Promise<EmailVerificationTokenStatus> {
    const user = await this.userRepository.findUnique({
      where: { id: userId },
      select: {
        emailVerificationToken: true,
        emailVerificationTokenExpiry: true,
        isEmailVerified: true,
      },
    });

    const tokenHash = createHash('sha256').update(token).digest('hex');

    if (
      user === null ||
      user.isEmailVerified ||
      user.emailVerificationToken !== tokenHash ||
      user.emailVerificationTokenExpiry === null
    ) {
      return 'invalid';
    }

    return user.emailVerificationTokenExpiry > new Date()
      ? 'valid'
      : 'expired';
  }

  async markEmailAsVerified(userId: number): Promise<void> {
    await this.userRepository.update({
      where: { id: userId },
      data: {
        isActive: true,
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationTokenExpiry: null,
      },
    });
  }

  async setPasswordResetToken(
    userId: number,
    passwordResetToken: string,
    passwordResetTokenExpiry: Date,
  ): Promise<void> {
    await this.userRepository.update({
      where: { id: userId },
      data: {
        passwordResetToken,
        passwordResetTokenExpiry,
      },
    });
  }

  async findUserByPasswordResetToken(
    passwordResetToken: string,
  ): Promise<Pick<
    User,
    | 'id'
    | 'passwordResetToken'
    | 'passwordResetTokenExpiry'
    | 'isActive'
    | 'isEmailVerified'
    | 'authProvider'
  > | null> {
    return this.userRepository.findOne({
      where: { passwordResetToken },
      select: {
        id: true,
        passwordResetToken: true,
        passwordResetTokenExpiry: true,
        isActive: true,
        isEmailVerified: true,
        authProvider: true,
      },
    });
  }

  async resetPasswordAndRevokeSessions(
    userId: number,
    tokenHash: string,
    passwordHash: string,
  ): Promise<boolean> {
    return this.prisma.client.$transaction(async (tx) => {
      const updatedUsers = await this.userRepository.updateMany(
        {
          where: {
            id: userId,
            passwordResetToken: tokenHash,
          },
          data: {
            password: passwordHash,
            passwordResetToken: null,
            passwordResetTokenExpiry: null,
          },
        },
        tx,
      );

      if (updatedUsers.count === 0) {
        return false;
      }

      await this.deviceInfoRepository.updateMany(
        {
          where: {
            userId,
            isLogin: true,
          },
          data: {
            isLogin: false,
          },
        },
        tx,
      );

      return true;
    });
  }

  async createDeviceSession(
    params: CreateDeviceSessionParams,
  ): Promise<DeviceInfo> {
    return this.deviceInfoRepository.create({
      data: {
        ...params,
        isLogin: true,
      },
    });
  }

  async hasActiveDeviceSession(
    userId: number,
    sessionId: string,
  ): Promise<boolean> {
    const deviceInfo = await this.deviceInfoRepository.findUnique({
      where: { sessionId },
      select: {
        userId: true,
        isLogin: true,
        user: {
          select: { isActive: true },
        },
      },
    });

    return (
      deviceInfo !== null &&
      deviceInfo.userId === userId &&
      deviceInfo.isLogin &&
      deviceInfo.user.isActive
    );
  }

  private async reserveUsername(
    username: string,
    signupSessionId: string,
  ): Promise<boolean> {
    const result = await this.redisService.client.set(
      this.usernameReservationKey(username),
      signupSessionId,
      'EX',
      USERNAME_RESERVATION_TTL_SECONDS,
      'NX',
    );

    return result === 'OK';
  }

  private async releaseUsernameReservation(
    username: string,
    signupSessionId: string,
  ): Promise<void> {
    await this.redisService.client.eval(
      `
        if redis.call('GET', KEYS[1]) == ARGV[1] then
          redis.call('DEL', KEYS[1])
        end

        if redis.call('GET', KEYS[2]) == ARGV[2] then
          redis.call('DEL', KEYS[2])
        end

        return 1
      `,
      2,
      this.usernameReservationKey(username),
      this.sessionReservationKey(signupSessionId),
      signupSessionId,
      username,
    );
  }

  private async replaceUsernameReservation(
    username: string,
    signupSessionId: string,
  ): Promise<boolean> {
    const result = await this.redisService.client.eval(
      `
        if redis.call('GET', KEYS[2]) ~= ARGV[1] then
          return 0
        end

        local previousUsername = redis.call('GET', KEYS[1])
        redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
        redis.call('EXPIRE', KEYS[2], ARGV[3])

        if previousUsername and previousUsername ~= ARGV[2] then
          local previousReservationKey = ARGV[4] .. previousUsername
          if redis.call('GET', previousReservationKey) == ARGV[1] then
            redis.call('DEL', previousReservationKey)
          end
        end

        return 1
      `,
      2,
      this.sessionReservationKey(signupSessionId),
      this.usernameReservationKey(username),
      signupSessionId,
      username,
      USERNAME_RESERVATION_TTL_SECONDS,
      USERNAME_RESERVATION_KEY_PREFIX,
    );

    return result === 1;
  }

  private usernameReservationKey(username: string): string {
    return `${USERNAME_RESERVATION_KEY_PREFIX}${username}`;
  }

  private sessionReservationKey(signupSessionId: string): string {
    return `signup:session:${signupSessionId}:username`;
  }
}
