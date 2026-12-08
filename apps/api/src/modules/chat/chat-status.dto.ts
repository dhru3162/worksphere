import { ApiProperty } from '@nestjs/swagger';
import type {
  ChatAvailability,
  ChatPresence,
  ChatStatus,
} from '@repo/types/chat';
import {
  IsIn,
  IsISO8601,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const availability: ChatAvailability[] = ['AUTO', 'AWAY', 'BUSY', 'FOCUS'];

export class ChatStatusDto implements ChatStatus {
  @ApiProperty({ enum: availability, enumName: 'ChatAvailability' })
  @IsIn(availability)
  availability: ChatAvailability;

  @ApiProperty({ type: String, nullable: true, maxLength: 120 })
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(120)
  @Matches(/^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}]*$/u, {
    message: 'Status must be a single line of text',
  })
  text: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  @ValidateIf((_object, value) => value !== null)
  @IsISO8601({ strict: true })
  @Matches(/Z$/)
  expiresAt: string | null;
}

export class ChatPresenceDto extends ChatStatusDto implements ChatPresence {
  @ApiProperty()
  userId: string;

  @ApiProperty({ type: Boolean, nullable: true })
  online: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'All connected sessions are inactive',
  })
  idle: boolean | null;
}

export class ChatPresenceQueryDto {
  @ApiProperty({ description: 'Up to 100 comma-separated user IDs' })
  @IsString()
  @Matches(/^[a-z0-9]{1,64}(?:,[a-z0-9]{1,64}){0,99}$/i)
  ids: string;
}
