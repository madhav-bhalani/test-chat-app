import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../../libs/decorators/current-user.decorator.js';
import { Public } from '../../../libs/decorators/public.decorator.js';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  AccessTokenRefreshedSuccessfully,
  EmailVerificationLinkSent,
  ForgotPasswordLinkSent,
  PasswordResetSuccessfully,
  TempTokenGenerated,
} from '@test-chat-app/utils/string.constants.js';
import { EmailVerificationTokenAuth } from '../decorators/email-verification-token-auth.decorator.js';
import { RefreshTokenAuth } from '../decorators/refresh-token-auth.decorator.js';
import { TempTokenAuth } from '../decorators/temp-token-auth.decorator.js';
import { ForgotPasswordDto } from '../dtos/forgot-password.dto.js';
import { LoginDto } from '../dtos/login.dto.js';
import { RegisterDto } from '../dtos/register.dto.js';
import { ResetPasswordDto } from '../dtos/reset-password.dto.js';
import { VerifyEmailDto } from '../dtos/verify-email.dto.js';
import {
  EmailVerificationTokenAuthGuard,
  type EmailVerificationTokenRequest,
} from '../guards/email-verification-token-auth.guard.js';
import { RefreshTokenAuthGuard } from '../guards/refresh-token-auth.guard.js';
import {
  TempTokenAuthGuard,
  type TempTokenRequest,
} from '../guards/temp-token-auth.guard.js';
import { type AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { AuthService } from '../services/auth.service.js';

@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('temp-token')
  async getTempToken() {
    const result = await this.authService.getTempToken();
    return ResponseHandler.sendResponse(TempTokenGenerated, result);
  }

  @TempTokenAuth()
  @UseGuards(TempTokenAuthGuard)
  @Post('register')
  @HttpCode(HttpStatus.OK)
  async register(
    @Body() registerDto: RegisterDto,
    @Req() request: TempTokenRequest,
  ) {
    const result = await this.authService.register(
      request.tempToken!.signupSessionId,
      registerDto,
    );
    return ResponseHandler.sendResponse(EmailVerificationLinkSent, result);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    const { message, result } = await this.authService.login(loginDto);
    return ResponseHandler.sendResponse(message, result);
  }

  @EmailVerificationTokenAuth()
  @UseGuards(EmailVerificationTokenAuthGuard)
  @Post('resend-email-verification-link')
  @HttpCode(HttpStatus.OK)
  async resendEmailVerificationLink(
    @Req() request: EmailVerificationTokenRequest,
  ) {
    await this.authService.resendEmailVerificationLink(
      request.emailVerificationToken!.userId,
    );

    return ResponseHandler.sendResponse(EmailVerificationLinkSent, null);
  }

  @EmailVerificationTokenAuth()
  @UseGuards(EmailVerificationTokenAuthGuard)
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body() verifyEmailDto: VerifyEmailDto,
    @Req() request: EmailVerificationTokenRequest,
  ) {
    const { message, result } = await this.authService.verifyEmail(
      request.emailVerificationToken!.userId,
      verifyEmailDto.emailVerificationToken,
    );

    return ResponseHandler.sendResponse(message, result);
  }

  @RefreshTokenAuth()
  @UseGuards(RefreshTokenAuthGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshAccessToken(@CurrentUser() user: AuthenticatedUser) {
    const result = await this.authService.refreshAccessToken(
      user.userId,
      user.sessionId,
    );
    return ResponseHandler.sendResponse(
      AccessTokenRefreshedSuccessfully,
      result,
    );
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    await this.authService.forgotPassword(forgotPasswordDto.email);
    return ResponseHandler.sendResponse(ForgotPasswordLinkSent, null);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    await this.authService.resetPassword(
      resetPasswordDto.resetPasswordToken,
      resetPasswordDto.newPassword,
    );
    return ResponseHandler.sendResponse(PasswordResetSuccessfully, null);
  }
}
