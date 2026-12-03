import { SetMetadata } from '@nestjs/common';

export const IS_TEMP_TOKEN_AUTH_KEY = 'isTempTokenAuth';
export const TempTokenAuth = () => SetMetadata(IS_TEMP_TOKEN_AUTH_KEY, true);
