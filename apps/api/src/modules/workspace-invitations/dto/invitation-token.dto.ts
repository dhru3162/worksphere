import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class InvitationTokenDto {
  @ApiProperty({ description: 'Secret token from the invitation link' })
  @IsString()
  @Length(20, 200, { message: 'Invitation token is invalid' })
  token!: string;
}
