import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestEmailChangeDto {
  @ApiProperty({
    example: 'new.email@example.com',
    description: 'New email address to associate with the account',
    maxLength: 254,
  })
  @IsEmail()
  @MaxLength(254)
  newEmail: string;

  @ApiProperty({
    example: 'CurrentP@ssw0rd123!',
    description: 'Current account password for security verification',
    minLength: 1,
    maxLength: 128,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword: string;
}
