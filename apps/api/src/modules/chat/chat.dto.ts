import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ChatMention } from '@repo/types/chat';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Max,
  Min,
  MinLength,
  ValidateNested,
  ValidateIf,
} from 'class-validator';

export const MAX_CHAT_TEXT_LENGTH = 40_000;
export const MAX_CHAT_MENTIONS = 30;

export class ChatMentionDto implements ChatMention {
  @ApiProperty()
  @IsString()
  @Length(1, 64)
  userId: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(MAX_CHAT_TEXT_LENGTH - 1)
  start: number;

  @ApiProperty()
  @IsInt()
  @Min(2)
  @Max(MAX_CHAT_TEXT_LENGTH)
  length: number;
}

export class CreateConversationDto {
  @ApiProperty({ enum: ['DIRECT', 'GROUP', 'PUBLIC', 'PRIVATE', 'PROJECT'] })
  @IsIn(['DIRECT', 'GROUP', 'PUBLIC', 'PRIVATE', 'PROJECT'])
  kind: 'DIRECT' | 'GROUP' | 'PUBLIC' | 'PRIVATE' | 'PROJECT';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(49)
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  memberIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  projectId?: string;
}

export class ChatContentDto {
  @ApiProperty({ maxLength: MAX_CHAT_TEXT_LENGTH })
  @IsString()
  @MaxLength(MAX_CHAT_TEXT_LENGTH)
  @Matches(/^[^\p{Surrogate}]*$/u, {
    message: 'Message contains invalid characters',
  })
  @Matches(/\S/, { message: 'Message cannot be empty' })
  content: string;

  @ApiPropertyOptional({ type: [ChatMentionDto], maxItems: MAX_CHAT_MENTIONS })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_CHAT_MENTIONS)
  @ValidateNested({ each: true })
  @Type(() => ChatMentionDto)
  mentions?: ChatMentionDto[];
}

export class RenameConversationDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  @Matches(/\S/, { message: 'Enter a conversation name' })
  @Matches(/^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}]*$/u, {
    message: 'The conversation name must be a single line',
  })
  name: string;
}

export class UploadChatMessageDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  clientMessageId: string;

  @ApiPropertyOptional({ maxLength: MAX_CHAT_TEXT_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_CHAT_TEXT_LENGTH)
  @Matches(/^[^\p{Surrogate}]*$/u)
  content?: string;

  @ApiPropertyOptional({
    description:
      'ID of the message being quoted, including an existing reply in the same conversation',
  })
  @IsOptional()
  @IsMongoId()
  replyTo?: string;
}

export class SendChatMessageDto extends UploadChatMessageDto {
  @ApiPropertyOptional({ type: [ChatMentionDto], maxItems: MAX_CHAT_MENTIONS })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(MAX_CHAT_MENTIONS)
  @ValidateNested({ each: true })
  @Type(() => ChatMentionDto)
  mentions?: ChatMentionDto[];
  @ApiPropertyOptional({ type: [String], maxItems: 4 })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];
}

export class StageChatUploadDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  draftId: string;
}

export class ChatMemberDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  userId: string;
}

export class ChatReadDto {
  @ApiProperty()
  @IsMongoId()
  messageId: string;
}

export class ConversationPageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  after?: string;
}

export class ChatConversationQueryDto extends ConversationPageDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['1'] })
  @IsOptional()
  @IsIn(['1'])
  recent?: '1';

  @ApiPropertyOptional({ description: 'A batch of up to 20 conversation IDs' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]{1,64}(?:,[a-z0-9]{1,64}){0,19}$/i)
  ids?: string;
}

export class ChatPeopleQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class MessagePageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class SearchChatMessagesDto extends MessagePageDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Length(2, 120)
  @Matches(/[\p{L}\p{N}]/u)
  q: string;
}
