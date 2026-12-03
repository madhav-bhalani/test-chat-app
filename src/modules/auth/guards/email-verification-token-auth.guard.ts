import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ResponseHandler } from '../../../libs/dtos/response.dto.js';
import {
  EmailVerificationTokenExpired,
  EmailVerificationTokenRequired,
  InvalidEmailVerificationToken,
} from '@test-chat-app/utils/string.constants.js';
import { type EmailVerificationTokenPayload } from '../services/auth-token.service.js';

export interface EmailVerificationTokenRequest {
  headers: { authorization?: string | string[] };
  emailVerificationToken?: { userId: number };
}

@Injectable()
export class EmailVerificationTokenAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<EmailVerificationTokenRequest>();
    const emailVerificationToken = this.extractBearerToken(
      request.headers.authorization,
    );

    if (emailVerificationToken === undefined) {
      ResponseHandler.sendUnAuthorised(EmailVerificationTokenRequired);
    }

    let payload: EmailVerificationTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<EmailVerificationTokenPayload>(
        emailVerificationToken,
        {
          secret: this.configService.getOrThrow<string>(
            'jwt.emailVerificationSecret',
          ),
          issuer: this.configService.getOrThrow<string>('jwt.issuer'),
          audience: this.configService.getOrThrow<string>('jwt.audience'),
        },
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        ResponseHandler.sendUnAuthorised(EmailVerificationTokenExpired);
      }

      ResponseHandler.sendUnAuthorised(InvalidEmailVerificationToken);
    }

    if (
      payload.tokenType !== 'emailVerificationToken' ||
      !Number.isInteger(payload.sub) ||
      typeof payload.jti !== 'string'
    ) {
      ResponseHandler.sendUnAuthorised(InvalidEmailVerificationToken);
    }

    request.emailVerificationToken = { userId: payload.sub };
    return true;
  }

  private extractBearerToken(
    authorization: string | string[] | undefined,
  ): string | undefined {
    if (typeof authorization !== 'string') {
      return undefined;
    }

    const [scheme, token] = authorization.split(' ');
    return scheme === 'Bearer' && token !== undefined ? token : undefined;
  }
}
