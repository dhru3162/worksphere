import { ApiProperty } from '@nestjs/swagger';
import type {
  ChatReactionKind,
  ChatReactionSummary,
  ChatReactionUpdate,
} from '@repo/types/chat';
import { IsBoolean, IsIn, IsString, Matches } from 'class-validator';

const kinds = [
  'like',
  'love',
  'laugh',
  'celebrate',
  'surprised',
  'sad',
  'fire',
  'eyes',
] as const satisfies readonly ChatReactionKind[];

export class SetChatReactionDto {
  @ApiProperty({ enum: kinds })
  @IsIn(kinds)
  kind: ChatReactionKind;

  @ApiProperty()
  @IsBoolean()
  active: boolean;
}

export class ChatReactionQueryDto {
  @ApiProperty({ description: 'Up to 20 comma-separated message IDs' })
  @IsString()
  @Matches(/^[a-f0-9]{24}(?:,[a-f0-9]{24}){0,19}$/i)
  ids: string;
}

class ChatReactionSummaryDto implements ChatReactionSummary {
  @ApiProperty({ enum: kinds })
  kind: ChatReactionKind;

  @ApiProperty({ minimum: 1 })
  count: number;

  @ApiProperty()
  reacted: boolean;
}

export class ChatReactionUpdateDto implements ChatReactionUpdate {
  @ApiProperty()
  messageId: string;

  @ApiProperty({ type: [ChatReactionSummaryDto] })
  reactions: ChatReactionSummary[];
}
