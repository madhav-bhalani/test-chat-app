import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';

export interface AuthTokenPayload {
  sub: number;
  sessionId: string;
  tokenType: 'accessToken' | 'refreshToken';
}

export interface TempTokenPayload {
  sub: string;
  tokenType: 'tempToken';
}

export interface EmailVerificationTokenPayload {
  sub: number;
  jti: string;
  tokenType: 'emailVerificationToken';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthTokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async issueTokens(userId: number, sessionId: string): Promise<AuthTokens> {
    const accessToken = await this.issueAccessToken(userId, sessionId);
    const refreshToken = await this.jwtService.signAsync(
      { sub: userId, sessionId, tokenType: 'refreshToken' },
      {
        ...this.commonOptions,
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: this.configService.getOrThrow<JwtSignOptions['expiresIn']>(
          'jwt.refreshTokenExpiresIn',
        ),
      },
    );

    return { accessToken, refreshToken };
  }

  async issueAccessToken(userId: number, sessionId: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, sessionId, tokenType: 'accessToken' },
      {
        ...this.commonOptions,
        secret: this.configService.getOrThrow<string>('jwt.accessSecret'),
        expiresIn: this.configService.getOrThrow<JwtSignOptions['expiresIn']>(
          'jwt.accessTokenExpiresIn',
        ),
      },
    );
  }

  async generateTempToken(signupSessionId: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: signupSessionId, tokenType: 'tempToken' },
      {
        ...this.commonOptions,
        secret: this.configService.getOrThrow<string>('jwt.tempTokenSecret'),
        expiresIn: this.configService.getOrThrow<JwtSignOptions['expiresIn']>(
          'jwt.tempTokenExpiresIn',
        ),
      },
    );
  }

  async generateEmailVerificationToken(userId: number): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: userId,
        jti: randomUUID(),
        tokenType: 'emailVerificationToken',
      },
      {
        ...this.commonOptions,
        secret: this.configService.getOrThrow<string>(
          'jwt.emailVerificationSecret',
        ),
        expiresIn: this.configService.getOrThrow<JwtSignOptions['expiresIn']>(
          'jwt.emailVerificationTokenExpiresIn',
        ),
      },
    );
  }

  private get commonOptions() {
    return {
      issuer: this.configService.getOrThrow<string>('jwt.issuer'),
      audience: this.configService.getOrThrow<string>('jwt.audience'),
      algorithm: this.configService.getOrThrow<JwtSignOptions['algorithm']>(
        'jwt.algorithm',
      ),
    };
  }
}
