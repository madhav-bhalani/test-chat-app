import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher } from '@nestjs/authentication';
import { type MailSendResult } from '@nestjs/mail';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  AccessTokenRefreshedSuccessfully,
  AccountIsInactive,
  EmailVerificationLinkSent,
  EmailVerificationSubject,
  EmailVerificationTokenExpired,
  EmailAlreadyVerified,
  EmailVerifiedSuccessfully,
  InvalidEmailVerificationToken,
  InvalidEmailOrPassword,
  LoginSuccessful,
  TempTokenGenerated,
} from '@test-chat-app/utils/string.constants.js';
import { MailService } from '../../mail/mail.service.js';
import { type LoginDto } from '../dtos/login.dto.js';
import { AuthTokenService, type AuthTokens } from './auth-token.service.js';
import { UserService, type UserWithRole } from '../../user/services/user.service.js';

export interface EmailVerificationLink {
  verificationToken: string;
  url: string;
}

type SanitizedUser = Omit<
  UserWithRole,
  | 'password'
  | 'passwordResetToken'
  | 'passwordResetTokenExpiry'
  | 'emailVerificationToken'
  | 'emailVerificationTokenExpiry'
>;

export type LoginResult =
  | {
      message: typeof EmailVerificationLinkSent;
      result: { emailVerificationToken: string };
    }
  | {
      message: typeof LoginSuccessful;
      result: { user: SanitizedUser } & AuthTokens;
    };

export interface TempTokenResult {
  message: typeof TempTokenGenerated;
  result: { tempToken: string };
}

export interface EmailVerificationResult {
  message:
    | typeof EmailVerificationLinkSent
    | typeof EmailVerifiedSuccessfully
    | typeof EmailAlreadyVerified;
  result: null;
}

const EMAIL_VERIFICATION_TOKEN_EXPIRY_MS = 30 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly passwordHasher: PasswordHasher,
    private readonly userService: UserService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  async getTempToken(): Promise<TempTokenResult> {
    const signupSessionId = randomUUID();
    const tempToken = await this.authTokenService.generateTempToken(
      signupSessionId,
    );

    return {
      message: TempTokenGenerated,
      result: { tempToken },
    };
  }

  generateEmailVerificationLink(): EmailVerificationLink {
    const frontendUrl = this.configService.getOrThrow<string>('frontendUrl');
    const verificationToken = randomBytes(32).toString('base64url');

    return {
      verificationToken,
      url: `${frontendUrl.replace(/\/+$/, '')}/${encodeURIComponent(verificationToken)}`,
    };
  }

  async sendEmailVerificationLink(
    email: string,
    url: string,
  ): Promise<MailSendResult> {
    return this.mailService.send({
      to: email,
      subject: EmailVerificationSubject,
      template: 'verify-email',
      context: { url },
    });
  }

  async resendEmailVerificationLink(
    userId: number,
  ): Promise<EmailVerificationResult> {
    const user = await this.userService.findUserById(userId);

    if (user === null || user.isEmailVerified) {
      ResponseHandler.sendUnAuthorised(InvalidEmailVerificationToken);
    }

    await this.resetEmailVerificationToken(user.id, user.email);

    return {
      message: EmailVerificationLinkSent,
      result: null,
    };
  }

  async verifyEmail(
    userId: number,
    emailVerificationToken: string,
  ): Promise<EmailVerificationResult> {
    const user = await this.userService.findUserById(userId);

    if (user?.isEmailVerified) {
      await this.userService.markEmailAsVerified(userId);

      return {
        message: EmailAlreadyVerified,
        result: null,
      };
    }

    const tokenStatus = await this.userService.getEmailVerificationTokenStatus(
      userId,
      emailVerificationToken,
    );

    if (tokenStatus === 'expired') {
      ResponseHandler.sendUnAuthorised(EmailVerificationTokenExpired);
    }

    if (tokenStatus === 'invalid') {
      ResponseHandler.sendUnAuthorised(InvalidEmailVerificationToken);
    }

    await this.userService.markEmailAsVerified(userId);

    return {
      message: EmailVerifiedSuccessfully,
      result: null,
    };
  }

  async login(loginDto: LoginDto): Promise<LoginResult> {
    const user = await this.userService.findUserByEmailWithRole(loginDto.email);
    const passwordMatches = await this.passwordHasher.verify(
      loginDto.password,
      user?.password,
    );

    if (!passwordMatches || user === null) {
      ResponseHandler.sendUnAuthorised(InvalidEmailOrPassword);
    }

    if (!user.isEmailVerified) {
      await this.resetEmailVerificationToken(user.id, user.email);
      const emailVerificationToken =
        await this.authTokenService.generateEmailVerificationToken(user.id);

      return {
        message: EmailVerificationLinkSent,
        result: { emailVerificationToken },
      };
    }

    if (!user.isActive) {
      ResponseHandler.sendForbidden(AccountIsInactive);
    }

    const sessionId = randomBytes(32).toString('base64url');
    await this.userService.createDeviceSession({
      userId: user.id,
      sessionId,
      devicePlatform: loginDto.devicePlatform,
      deviceToken: loginDto.deviceToken,
      deviceUniqueId: loginDto.deviceUniqueId,
      deviceModel: loginDto.deviceModel,
      os: loginDto.os,
      appVersion: loginDto.appVersion,
      browserName: loginDto.browserName,
      browserVersion: loginDto.browserVersion,
    });
    const tokens = await this.authTokenService.issueTokens(user.id, sessionId);

    return {
      message: LoginSuccessful,
      result: {
        user: this.sanitizeUser(user),
        ...tokens,
      },
    };
  }

  async refreshAccessToken(
    userId: number,
    sessionId: string,
  ): Promise<{ message: string; result: { accessToken: string } }> {
    const accessToken = await this.authTokenService.issueAccessToken(
      userId,
      sessionId,
    );

    return {
      message: AccessTokenRefreshedSuccessfully,
      result: { accessToken },
    };
  }

  private sanitizeUser(user: UserWithRole): SanitizedUser {
    const {
      password,
      passwordResetToken,
      passwordResetTokenExpiry,
      emailVerificationToken,
      emailVerificationTokenExpiry,
      ...sanitizedUser
    } = user;

    return sanitizedUser;
  }

  private async resetEmailVerificationToken(
    userId: number,
    email: string,
  ): Promise<void> {
    const { verificationToken, url } = this.generateEmailVerificationLink();
    const emailVerificationToken = createHash('sha256')
      .update(verificationToken)
      .digest('hex');
    const emailVerificationTokenExpiry = new Date(
      Date.now() + EMAIL_VERIFICATION_TOKEN_EXPIRY_MS,
    );

    await this.userService.setEmailVerificationToken(
      userId,
      emailVerificationToken,
      emailVerificationTokenExpiry,
    );
    await this.sendEmailVerificationLink(email, url);
  }
}
