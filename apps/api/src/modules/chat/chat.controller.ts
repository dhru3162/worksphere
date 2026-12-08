import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Header,
  StreamableFile,
  UploadedFiles,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ApiResponseDto } from '../../common/dto/api-response.dto.js';
import {
  ChatContentDto,
  ChatConversationQueryDto,
  ChatMemberDto,
  ChatPeopleQueryDto,
  ChatReadDto,
  ConversationPageDto,
  CreateConversationDto,
  MessagePageDto,
  RenameConversationDto,
  SendChatMessageDto,
  SearchChatMessagesDto,
  StageChatUploadDto,
  UploadChatMessageDto,
} from './chat.dto.js';
import {
  attachmentBytes,
  attachmentCount,
  ChatAttachmentsService,
} from './chat-attachments.service.js';
import { conversationPhotoBytes } from './chat-conversation-photos.service.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';
import { ChatPresenceService } from './chat-presence.service.js';
import {
  ChatPresenceDto,
  ChatPresenceQueryDto,
  ChatStatusDto,
} from './chat-status.dto.js';
import { ChatRateLimit, ChatRateLimitGuard } from './chat-rate-limit.js';
import {
  ChatReactionQueryDto,
  ChatReactionUpdateDto,
  SetChatReactionDto,
} from './chat-reactions.dto.js';
import {
  ChatUploadCleanupInterceptor,
  chatDiskStorage,
} from './chat-disk-storage.js';

@ApiTags('Chat')
@ApiExtraModels(
  ApiResponseDto,
  ChatPresenceDto,
  ChatStatusDto,
  ChatReactionUpdateDto,
)
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'An active WorkSphere session is required',
})
@ApiServiceUnavailableResponse({
  description: 'Chat rate limiter is unavailable',
})
@UseGuards(ChatRateLimitGuard)
@Controller('workspaces/:workspaceId/chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly gateway: ChatGateway,
    private readonly attachments: ChatAttachmentsService,
    private readonly presence: ChatPresenceService,
  ) {}

  @Get('directory')
  @ChatRateLimit('READ_API')
  @ApiOperation({ summary: 'List people and projects available for chat' })
  @ApiOkResponse({
    description:
      'Workspace member and project directory, with available member avatar URLs',
  })
  directory(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
    @Query() query: ChatPeopleQueryDto,
  ) {
    return this.chat.directory(workspace, user, query.search);
  }

  @Get('unread')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'Count unread messages in accessible workspace conversations',
  })
  @ApiOkResponse({ description: 'Workspace unread count' })
  unread(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
  ) {
    return this.chat.unread(workspace, user);
  }

  @Get('presence')
  @ChatRateLimit('READ_API')
  @ApiOperation({ summary: 'List presence and statuses in the workspace' })
  @ApiOkResponse({
    schema: {
      allOf: [
        { $ref: getSchemaPath(ApiResponseDto) },
        {
          properties: {
            data: {
              type: 'array',
              items: { $ref: getSchemaPath(ChatPresenceDto) },
            },
          },
        },
      ],
    },
  })
  listPresence(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
    @Query() query: ChatPresenceQueryDto,
  ) {
    return this.presence.list(workspace, user, query.ids.split(','));
  }

  @Patch('status')
  @ChatRateLimit('STATUS')
  @ApiOperation({ summary: 'Set your status in the workspace' })
  @ApiOkResponse({
    schema: {
      allOf: [
        { $ref: getSchemaPath(ApiResponseDto) },
        { properties: { data: { $ref: getSchemaPath(ChatStatusDto) } } },
      ],
    },
  })
  async setStatus(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
    @Body() dto: ChatStatusDto,
  ) {
    const status = await this.presence.update(workspace, user, dto);
    this.gateway.publishPresence(workspace, user);
    return status;
  }

  @Get('conversations')
  @ChatRateLimit('READ_API')
  @ApiOperation({ summary: 'List accessible conversations' })
  @ApiOkResponse({
    description:
      'Conversation page with unread counts and latest message previews',
  })
  list(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
    @Query() query: ChatConversationQueryDto,
  ) {
    return this.chat.list(workspace, user, query);
  }

  @Post('conversations')
  @ChatRateLimit('CONVERSATION')
  @ApiOperation({ summary: 'Create or open a conversation' })
  async create(
    @Param('workspaceId') workspace: string,
    @CurrentUser('id') user: string,
    @Body() dto: CreateConversationDto,
  ) {
    const conversation = await this.chat.create(workspace, user, dto);
    this.gateway.publish(workspace, conversation.id);
    return conversation;
  }

  @Patch('conversations/:id')
  @ChatRateLimit('CONVERSATION')
  @ApiOperation({ summary: 'Rename a group or channel you manage' })
  @ApiOkResponse({ description: 'Updated conversation name' })
  async rename(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: RenameConversationDto,
  ) {
    const result = await this.chat.rename(workspace, id, user, dto.name);
    this.gateway.publish(workspace, id);
    return result;
  }

  @Get('conversations/:id/photo/:version')
  @ChatRateLimit('MEDIA_TICKET')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read a photo from an accessible group or channel' })
  @ApiOkResponse({
    content: { 'image/webp': { schema: { type: 'string', format: 'binary' } } },
  })
  async photo(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('version', new ParseUUIDPipe({ version: '4' })) version: string,
    @CurrentUser('id') user: string,
  ) {
    const image = await this.chat.readPhoto(workspace, id, user, version);
    return new StreamableFile(image, {
      type: 'image/webp',
      length: image.length,
    });
  }

  @Post('conversations/:id/photo')
  @ChatRateLimit('CONVERSATION_PHOTO')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: conversationPhotoBytes, files: 1, fields: 0 },
    }),
  )
  @ApiOperation({ summary: 'Set a photo for a group or channel you manage' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: { photo: { type: 'string', format: 'binary' } },
    },
  })
  async replacePhoto(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const result = await this.chat.replacePhoto(workspace, id, user, file);
    this.gateway.publish(workspace, id);
    return result;
  }

  @Delete('conversations/:id/photo')
  @ChatRateLimit('CONVERSATION')
  @ApiOperation({
    summary: 'Remove a photo from a group or channel you manage',
  })
  @ApiOkResponse({ description: 'The updated photo version is null' })
  async removePhoto(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
  ) {
    const result = await this.chat.removePhoto(workspace, id, user);
    this.gateway.publish(workspace, id);
    return result;
  }

  @Post('conversations/:id/members')
  @ChatRateLimit('CONVERSATION')
  @ApiOperation({
    summary: 'Add a workspace member to a group or channel roster',
  })
  async add(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: ChatMemberDto,
  ) {
    const result = await this.chat.changeMember(
      workspace,
      id,
      user,
      dto.userId,
      true,
    );
    this.gateway.publish(workspace, id);
    return result;
  }

  @Delete('conversations/:id/members/:memberId')
  @ChatRateLimit('CONVERSATION')
  @ApiOperation({ summary: 'Remove a member from a group or channel roster' })
  async remove(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('memberId') member: string,
    @CurrentUser('id') user: string,
  ) {
    const result = await this.chat.changeMember(
      workspace,
      id,
      user,
      member,
      false,
    );
    this.gateway.publish(
      workspace,
      id,
      result.kind === 'PUBLIC' ? undefined : member,
    );
    return result;
  }

  @Get('conversations/:id/members')
  @ChatRateLimit('READ_API')
  @ApiOperation({ summary: 'List explicit public channel roster members' })
  publicRoster(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: ConversationPageDto,
  ) {
    return this.chat.publicRoster(workspace, id, user, query.after);
  }

  @Get('conversations/:id/people')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'Search people who can be mentioned in the conversation',
  })
  people(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: ChatPeopleQueryDto,
  ) {
    return this.chat.people(workspace, id, user, query.search);
  }

  @Get('conversations/:id/messages')
  @ChatRateLimit('READ_API')
  @ApiOperation({ summary: 'List messages newest first using a before cursor' })
  @ApiOkResponse({
    description: 'Message history page and names for message senders',
  })
  history(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: MessagePageDto,
  ) {
    return this.chat.history(workspace, id, user, query.before);
  }

  @Get('conversations/:id/messages/search')
  @ChatRateLimit('SEARCH')
  @ApiOperation({
    summary: 'Search retained messages in an accessible conversation',
  })
  @ApiOkResponse({
    description: 'A page of matching messages, sender names and next cursor',
  })
  search(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: SearchChatMessagesDto,
  ) {
    return this.chat.searchMessages(workspace, id, user, query.q, query.before);
  }

  @Get('conversations/:id/messages/:messageId/context')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'Read a message and its surrounding conversation context',
  })
  @ApiOkResponse({
    description: 'Messages around the selected message in chronological order',
  })
  messageContext(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') message: string,
    @CurrentUser('id') user: string,
  ) {
    return this.chat.messageContext(workspace, id, user, message);
  }

  @Get('conversations/:id/messages/:messageId')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'Read a changed message in an accessible conversation',
  })
  messageById(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') message: string,
    @CurrentUser('id') user: string,
  ) {
    return this.chat.messageById(workspace, id, user, message);
  }

  @Get('conversations/:id/reactions')
  @ChatRateLimit('REACTION_READ')
  @ApiOperation({
    summary: 'Read reaction counts for messages in this conversation',
  })
  @ApiOkResponse({
    schema: {
      allOf: [
        { $ref: getSchemaPath(ApiResponseDto) },
        {
          properties: {
            data: {
              type: 'array',
              items: { $ref: getSchemaPath(ChatReactionUpdateDto) },
            },
          },
        },
      ],
    },
  })
  reactions(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: ChatReactionQueryDto,
  ) {
    return this.chat.reactionUpdates(workspace, id, user, query.ids.split(','));
  }

  @Put('conversations/:id/messages/:messageId/reactions')
  @ChatRateLimit('REACTION')
  @ApiOperation({ summary: 'Set or remove your emoji reaction to a message' })
  @ApiOkResponse({
    schema: {
      allOf: [
        { $ref: getSchemaPath(ApiResponseDto) },
        {
          properties: { data: { $ref: getSchemaPath(ChatReactionUpdateDto) } },
        },
      ],
    },
  })
  setReaction(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @CurrentUser('id') user: string,
    @Body() { kind, active }: SetChatReactionDto,
  ) {
    return this.chat.setReaction(
      workspace,
      id,
      user,
      messageId,
      kind,
      active,
      (canonicalId) => this.gateway.publishReaction(workspace, id, canonicalId),
    );
  }

  @Get('conversations/:id/pins')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'List shared pinned messages in an accessible conversation',
  })
  @ApiOkResponse({
    description: 'A page of pinned messages, participant names and next cursor',
  })
  pins(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Query() query: ConversationPageDto,
  ) {
    return this.chat.pins(workspace, id, user, query.after);
  }

  @Put('conversations/:id/messages/:messageId/pin')
  @ChatRateLimit('PIN')
  @ApiOperation({
    summary: 'Pin a message for everyone in an accessible conversation',
  })
  @ApiOkResponse({ description: 'The pinned message' })
  async pin(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') message: string,
    @CurrentUser('id') user: string,
  ) {
    const result = await this.chat.setPin(workspace, id, user, message, true);
    this.gateway.publish(workspace, id, undefined, result.id, true);
    return result;
  }

  @Delete('conversations/:id/messages/:messageId/pin')
  @ChatRateLimit('PIN')
  @ApiOperation({
    summary: 'Remove a shared pin in an accessible conversation',
  })
  @ApiOkResponse({ description: 'The unpinned message' })
  async unpin(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') message: string,
    @CurrentUser('id') user: string,
  ) {
    const result = await this.chat.setPin(workspace, id, user, message, false);
    this.gateway.publish(workspace, id, undefined, result.id, true);
    return result;
  }

  @Post('conversations/:id/messages')
  @ChatRateLimit('SEND')
  @ApiOperation({ summary: 'Send an idempotent text message' })
  async send(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: SendChatMessageDto,
  ) {
    const result = await this.chat.send(workspace, id, user, dto);
    this.gateway.publish(workspace, id, undefined, result.id);
    return result;
  }

  @Patch('conversations/:id/messages/:messageId')
  @ChatRateLimit('EDIT')
  @ApiOperation({ summary: 'Edit a message you sent' })
  async edit(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @CurrentUser('id') user: string,
    @Body() dto: ChatContentDto,
  ) {
    const result = await this.chat.edit(
      workspace,
      id,
      user,
      messageId,
      dto.content,
      dto.mentions,
    );
    this.gateway.publish(workspace, id, undefined, result.id);
    return result;
  }

  @Post('conversations/:id/attachments/stage')
  @ChatRateLimit('ATTACHMENT_STAGE')
  @ApiOperation({
    summary: 'Scan and upload an attachment before sending a message',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['draftId', 'file'],
      properties: {
        draftId: { type: 'string', format: 'uuid' },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(
    ChatUploadCleanupInterceptor,
    FileInterceptor('file', {
      storage: chatDiskStorage,
      limits: {
        files: 1,
        fileSize: attachmentBytes + 1,
        fields: 1,
        fieldSize: 64,
        parts: 3,
      },
    }),
  )
  stage(
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: StageChatUploadDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.size) throw new BadRequestException('Choose a nonempty file');
    return this.attachments.stage(id, user, dto.draftId, file);
  }

  @Post('conversations/:id/attachments')
  @ChatRateLimit('ATTACHMENT_UPLOAD')
  @ApiOperation({ summary: 'Send a chat message with scanned attachments' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['clientMessageId', 'files'],
      properties: {
        clientMessageId: { type: 'string', format: 'uuid' },
        content: { type: 'string' },
        replyTo: { type: 'string' },
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          minItems: 1,
          maxItems: attachmentCount,
        },
      },
    },
  })
  @UseInterceptors(
    ChatUploadCleanupInterceptor,
    FilesInterceptor('files', attachmentCount, {
      storage: chatDiskStorage,
      limits: {
        files: attachmentCount,
        fileSize: attachmentBytes + 1,
        fields: 3,
        fieldSize: 256 * 1024,
        parts: attachmentCount + 4,
      },
    }),
  )
  async upload(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: UploadChatMessageDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    if (!files?.length)
      throw new BadRequestException('Choose at least one file');
    const message = await this.chat.send(workspace, id, user, dto, files);
    this.gateway.publish(workspace, id, undefined, message.id);
    return message;
  }

  @Get('conversations/:id/messages/:messageId/attachments/:attachmentId')
  @ChatRateLimit('READ_API')
  @ApiOperation({
    summary: 'Download an attachment from an accessible chat message',
  })
  @ApiOkResponse({ description: 'Attachment bytes' })
  @Header('Cache-Control', 'private, no-store')
  async download(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    const { file, body, contentLength } = await this.chat.download(
      workspace,
      id,
      user,
      messageId,
      attachmentId,
    );
    return new StreamableFile(body, {
      type: 'application/octet-stream',
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName).replace(/[()']/g, (character) => '%' + character.charCodeAt(0).toString(16))}`,
      length: contentLength,
    });
  }

  @Delete('conversations/:id/messages/:messageId')
  @ChatRateLimit('DELETE')
  @ApiOperation({ summary: 'Delete a message you sent' })
  async delete(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @CurrentUser('id') user: string,
  ) {
    const result = await this.chat.edit(workspace, id, user, messageId);
    this.gateway.publish(workspace, id, undefined, result.id, true);
    return result;
  }

  @Patch('conversations/:id/read')
  @ChatRateLimit('RECEIPT')
  @ApiOperation({ summary: 'Advance your conversation read cursor' })
  async read(
    @Param('workspaceId') workspace: string,
    @Param('id') id: string,
    @CurrentUser('id') user: string,
    @Body() dto: ChatReadDto,
  ) {
    const result = await this.chat.read(workspace, id, user, dto.messageId);
    if (result.advanced) this.gateway.publish(workspace, id);
    return result;
  }
}
