import { IsNotEmpty, IsString } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  readonly resetPasswordToken: string;

  @IsString()
  @IsNotEmpty()
  readonly newPassword: string;
}
