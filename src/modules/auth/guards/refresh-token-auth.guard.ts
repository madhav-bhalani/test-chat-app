import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../../user/services/user.service.js';
import { type AuthTokenPayload } from '../services/auth-token.service.js';
import { type AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  InvalidOrExpiredRefreshToken,
  InvalidRefreshToken,
  RefreshTokenRequired,
  SessionIsNoLongerActive,
} from '@test-chat-app/utils/string.constants.js';

interface RefreshTokenRequest {
  headers: { authorization?: string | string[] };
  user?: AuthenticatedUser;
}

@Injectable()
export class RefreshTokenAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RefreshTokenRequest>();
    const refreshToken = this.extractRefreshToken(request.headers.authorization);

    if (refreshToken === undefined) {
      ResponseHandler.sendUnAuthorised(RefreshTokenRequired);
    }

    let payload: AuthTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AuthTokenPayload>(
        refreshToken,
        {
          secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
          issuer: this.configService.getOrThrow<string>('jwt.issuer'),
          audience: this.configService.getOrThrow<string>('jwt.audience'),
        },
      );

    } catch {
      ResponseHandler.sendUnAuthorised(InvalidOrExpiredRefreshToken);
    }

    if (
      payload.tokenType !== 'refreshToken' ||
      !Number.isInteger(payload.sub) ||
      typeof payload.sessionId !== 'string'
    ) {
      ResponseHandler.sendUnAuthorised(InvalidRefreshToken);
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

  private extractRefreshToken(
    authorization: string | string[] | undefined,
  ): string | undefined {
    if (typeof authorization !== 'string') {
      return undefined;
    }

    const [scheme, token] = authorization.split(' ');
    return scheme === 'Bearer' && token !== undefined ? token : undefined;
  }
}
