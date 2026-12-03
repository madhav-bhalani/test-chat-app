import { SetMetadata } from '@nestjs/common';

export const IS_REFRESH_TOKEN_AUTH_KEY = 'isRefreshTokenAuth';
export const RefreshTokenAuth = () => SetMetadata(IS_REFRESH_TOKEN_AUTH_KEY, true);
