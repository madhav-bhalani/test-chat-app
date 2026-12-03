import {
  DevicePlatform,
  MobileOS,
} from '@test-chat-app/utils/enums/common.enum.js';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  readonly email: string;

  @IsString()
  @IsNotEmpty()
  readonly password: string;

  @IsEnum(DevicePlatform)
  readonly devicePlatform: DevicePlatform;

  @IsOptional()
  @IsString()
  readonly deviceToken?: string;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.WEB)
  @IsString()
  @IsNotEmpty()
  readonly browserName?: string;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.WEB)
  @IsString()
  @IsNotEmpty()
  readonly browserVersion?: string;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.MOBILE)
  @IsString()
  @IsNotEmpty()
  readonly appVersion?: string;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.MOBILE)
  @IsEnum(MobileOS)
  @IsNotEmpty()
  readonly os?: MobileOS;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.MOBILE)
  @IsString()
  @IsNotEmpty()
  readonly deviceModel?: string;

  @ValidateIf(({ devicePlatform }: LoginDto) => devicePlatform === DevicePlatform.MOBILE)
  @IsString()
  @IsNotEmpty()
  readonly deviceUniqueId?: string;
}
