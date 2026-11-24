import { IsString, MaxLength, MinLength } from 'class-validator';

export class DeactivateAccountDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword: string;
}
