import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher } from '@nestjs/authentication';
import { type MailSendResult } from '@nestjs/mail';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  EMAIL_VERIFICATION_TOKEN_EXPIRY_MS,
  PASSWORD_RESET_TOKEN_EXPIRY_MS,
} from '@test-chat-app/utils/constants.js';
import {
  AccountIsInactive,
  EmailVerificationLinkSent,
  EmailVerificationSubject,
  EmailVerificationTokenExpired,
  EmailAlreadyVerified,
  EmailVerifiedSuccessfully,
  InvalidEmailVerificationToken,
  InvalidEmailOrPassword,
  InvalidPasswordResetToken,
  LoginSuccessful,
  PasswordResetSubject,
  PasswordResetTokenExpired,
} from '@test-chat-app/utils/string.constants.js';
import { AuthProvider } from '../../../generated/prisma/client.js';
import { MailService } from '../../mail/mail.service.js';
import { type LoginDto } from '../dtos/login.dto.js';
import { type RegisterDto } from '../dtos/register.dto.js';
import { AuthTokenService } from './auth-token.service.js';
import { UserService, type UserWithRole } from '../../user/services/user.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly passwordHasher: PasswordHasher,
    private readonly userService: UserService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  async getTempToken() {
    const signupSessionId = randomUUID();
    const tempToken = await this.authTokenService.generateTempToken(
      signupSessionId,
    );

    return { tempToken };
  }

  async register(signupSessionId: string, registerDto: RegisterDto) {
    const roleId = await this.userService.prepareSignup(
      signupSessionId,
      registerDto.username,
      registerDto.email,
    );

    const passwordHash = await this.passwordHasher.hash(registerDto.password);
    const { verificationToken, url } = this.generateEmailVerificationLink();
    const emailVerificationTokenHash = this.hashOpaqueToken(verificationToken);
    const emailVerificationTokenExpiry = new Date(
      Date.now() + EMAIL_VERIFICATION_TOKEN_EXPIRY_MS,
    );

    const createdUser = await this.userService.createRegisteredUser({
      signupSessionId,
      username: registerDto.username,
      email: registerDto.email,
      passwordHash,
      roleId,
      emailVerificationToken: emailVerificationTokenHash,
      emailVerificationTokenExpiry,
    });

    await this.sendEmailVerificationLink(createdUser.email, url);
    const emailVerificationToken =
      await this.authTokenService.generateEmailVerificationToken(
        createdUser.id,
      );

    return { emailVerificationToken };
  }

  generateEmailVerificationLink() {
    const verificationToken = randomBytes(32).toString('base64url');

    return {
      verificationToken,
      url: this.buildFrontendUrl(undefined, verificationToken),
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

  async resendEmailVerificationLink(userId: number): Promise<void> {
    const user = await this.userService.findUserById(userId);

    if (user === null || user.isEmailVerified) {
      ResponseHandler.sendUnAuthorised(InvalidEmailVerificationToken);
    }

    await this.resetEmailVerificationToken(user.id, user.email);
  }

  async verifyEmail(userId: number, emailVerificationToken: string) {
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

  async login(loginDto: LoginDto) {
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

  async refreshAccessToken(userId: number, sessionId: string) {
    const accessToken = await this.authTokenService.issueAccessToken(
      userId,
      sessionId,
    );

    return { accessToken };
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.userService.findUserByEmail(email);

    if (
      user !== null &&
      user.isActive &&
      user.isEmailVerified &&
      user.authProvider === AuthProvider.manual
    ) {
      const { token, tokenHash } = this.createOpaqueToken();
      const url = this.buildFrontendUrl('reset-password', token);
      const passwordResetTokenExpiry = new Date(
        Date.now() + PASSWORD_RESET_TOKEN_EXPIRY_MS,
      );

      await this.userService.setPasswordResetToken(
        user.id,
        tokenHash,
        passwordResetTokenExpiry,
      );
      await this.mailService.send({
        to: user.email,
        subject: PasswordResetSubject,
        template: 'reset-password',
        context: { url },
      });
    }
  }

  async resetPassword(
    resetPasswordToken: string,
    newPassword: string,
  ): Promise<void> {
    const tokenHash = this.hashOpaqueToken(resetPasswordToken);
    const user = await this.userService.findUserByPasswordResetToken(tokenHash);

    if (
      user === null ||
      user.passwordResetTokenExpiry === null ||
      !user.isActive ||
      !user.isEmailVerified ||
      user.authProvider !== AuthProvider.manual
    ) {
      ResponseHandler.sendUnAuthorised(InvalidPasswordResetToken);
    }

    if (user.passwordResetTokenExpiry <= new Date()) {
      ResponseHandler.sendUnAuthorised(PasswordResetTokenExpired);
    }

    const passwordHash = await this.passwordHasher.hash(newPassword);
    const resetCompleted =
      await this.userService.resetPasswordAndRevokeSessions(
        user.id,
        tokenHash,
        passwordHash,
      );

    if (!resetCompleted) {
      ResponseHandler.sendUnAuthorised(InvalidPasswordResetToken);
    }
  }

  private sanitizeUser(user: UserWithRole) {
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
    const emailVerificationToken = this.hashOpaqueToken(verificationToken);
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

  private createOpaqueToken(): { token: string; tokenHash: string } {
    const token = randomBytes(32).toString('base64url');
    return {
      token,
      tokenHash: this.hashOpaqueToken(token),
    };
  }

  private hashOpaqueToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private buildFrontendUrl(pathSegment: string | undefined, token: string): string {
    const frontendUrl = this.configService.getOrThrow<string>('frontendUrl');
    const baseUrl = frontendUrl.replace(/\/+$/, '');
    const encodedToken = encodeURIComponent(token);

    return pathSegment
      ? `${baseUrl}/${pathSegment}/${encodedToken}`
      : `${baseUrl}/${encodedToken}`;
  }
}
