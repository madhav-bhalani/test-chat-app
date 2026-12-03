import { SetMetadata } from '@nestjs/common';

export const IS_EMAIL_VERIFICATION_TOKEN_AUTH_KEY =
  'isEmailVerificationTokenAuth';
export const EmailVerificationTokenAuth = () =>
  SetMetadata(IS_EMAIL_VERIFICATION_TOKEN_AUTH_KEY, true);
