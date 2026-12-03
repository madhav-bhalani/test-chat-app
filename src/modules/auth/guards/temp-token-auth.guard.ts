import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  InvalidOrExpiredTempToken,
  InvalidTempToken,
  TempTokenRequired,
} from '@test-chat-app/utils/string.constants.js';
import { type TempTokenPayload } from '../services/auth-token.service.js';

export interface TempTokenRequest {
  headers: { authorization?: string | string[] };
  tempToken?: { signupSessionId: string };
}

@Injectable()
export class TempTokenAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TempTokenRequest>();
    const tempToken = this.extractToken(request.headers.authorization);

    if (tempToken === undefined) {
      ResponseHandler.sendUnAuthorised(TempTokenRequired);
    }

    let payload: TempTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<TempTokenPayload>(tempToken, {
        secret: this.configService.getOrThrow<string>('jwt.tempTokenSecret'),
        issuer: this.configService.getOrThrow<string>('jwt.issuer'),
        audience: this.configService.getOrThrow<string>('jwt.audience'),
      });
    } catch {
      ResponseHandler.sendUnAuthorised(InvalidOrExpiredTempToken);
    }

    if (payload.tokenType !== 'tempToken' || typeof payload.sub !== 'string') {
      ResponseHandler.sendUnAuthorised(InvalidTempToken);
    }

    request.tempToken = { signupSessionId: payload.sub };
    return true;
  }

  private extractToken(
    authorization: string | string[] | undefined,
  ): string | undefined {
    if (typeof authorization !== 'string') {
      return undefined;
    }

    const [scheme, token] = authorization.split(' ');
    return scheme === 'Bearer' && token !== undefined ? token : undefined;
  }
}
