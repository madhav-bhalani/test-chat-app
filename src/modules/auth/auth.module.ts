import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PasswordHasher } from '@nestjs/authentication';
import { JwtModule } from '@nestjs/jwt';
import { MailModule } from '../mail/mail.module.js';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './controllers/auth.controller.js';
import { UserController } from './controllers/user.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RefreshTokenAuthGuard } from './guards/refresh-token-auth.guard.js';
import { TempTokenAuthGuard } from './guards/temp-token-auth.guard.js';
import { EmailVerificationTokenAuthGuard } from './guards/email-verification-token-auth.guard.js';
import { AuthService } from './services/auth.service.js';
import { AuthTokenService } from './services/auth-token.service.js';

@Module({
  imports: [JwtModule.register({}), MailModule, UserModule],
  controllers: [AuthController, UserController],
  providers: [
    AuthService,
    AuthTokenService,
    PasswordHasher,
    RefreshTokenAuthGuard,
    TempTokenAuthGuard,
    EmailVerificationTokenAuthGuard,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  exports: [AuthService],
})
export class AuthModule {}
