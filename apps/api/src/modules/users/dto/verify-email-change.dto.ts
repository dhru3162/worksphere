import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class VerifyEmailChangeDto {
  @ApiProperty({
    example: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
    description: '64-character verification token received via email',
    minLength: 64,
    maxLength: 64,
  })
  @IsString()
  @Length(64, 64)
  token: string;
}
