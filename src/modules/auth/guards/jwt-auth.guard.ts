import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../libs/decorators/public.decorator.js';
import { UserService } from '../../user/services/user.service.js';
import { type AuthTokenPayload } from '../services/auth-token.service.js';
import { IS_REFRESH_TOKEN_AUTH_KEY } from '../decorators/refresh-token-auth.decorator.js';
import { IS_TEMP_TOKEN_AUTH_KEY } from '../decorators/temp-token-auth.decorator.js';
import { IS_EMAIL_VERIFICATION_TOKEN_AUTH_KEY } from '../decorators/email-verification-token-auth.decorator.js';
import { type AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  AccessTokenRequired,
  InvalidAccessToken,
  InvalidOrExpiredAccessToken,
  SessionIsNoLongerActive,
} from '@test-chat-app/utils/string.constants.js';

interface AuthenticatedRequest {
  headers: { authorization?: string | string[] };
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const usesRefreshToken = this.reflector.getAllAndOverride<boolean>(
      IS_REFRESH_TOKEN_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );
    const usesTempToken = this.reflector.getAllAndOverride<boolean>(
      IS_TEMP_TOKEN_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );
    const usesEmailVerificationToken =
      this.reflector.getAllAndOverride<boolean>(
        IS_EMAIL_VERIFICATION_TOKEN_AUTH_KEY,
        [context.getHandler(), context.getClass()],
      );

    if (
      isPublic ||
      usesRefreshToken ||
      usesTempToken ||
      usesEmailVerificationToken
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractAccessToken(request.headers.authorization);

    if (token === undefined) {
      ResponseHandler.sendUnAuthorised(AccessTokenRequired);
    }

    let payload: AuthTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AuthTokenPayload>(token, {
        secret: this.configService.getOrThrow<string>('jwt.accessSecret'),
        issuer: this.configService.getOrThrow<string>('jwt.issuer'),
        audience: this.configService.getOrThrow<string>('jwt.audience'),
      });
    } catch {
      ResponseHandler.sendUnAuthorised(InvalidOrExpiredAccessToken);
    }

    if (
      payload.tokenType !== 'accessToken' ||
      !Number.isInteger(payload.sub) ||
      typeof payload.sessionId !== 'string'
    ) {
      ResponseHandler.sendUnAuthorised(InvalidAccessToken);
    }

    const hasActiveSession = await this.userService.hasActiveDeviceSession(
      payload.sub,
      payload.sessionId,
    );

    if (!hasActiveSession) {
      ResponseHandler.sendUnAuthorised(SessionIsNoLongerActive);
    }

    request.user = {
      userId: payload.sub,
      sessionId: payload.sessionId,
    };
    return true;
  }

  private extractAccessToken(
    authorization: string | string[] | undefined,
  ): string | undefined {
    if (typeof authorization !== 'string') {
      return undefined;
    }

    const [scheme, token] = authorization.split(' ');
    return scheme === 'Bearer' && token !== undefined ? token : undefined;
  }
}
