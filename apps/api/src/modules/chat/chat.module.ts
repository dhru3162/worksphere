import { Module } from '@nestjs/common';
import { MongoDBModule } from '../../database/mongodb/mongodb.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { WorkspacesModule } from '../workspaces/workspaces.module.js';
import { ChatController } from './chat.controller.js';
import { ChatMediaController } from './chat-media.controller.js';
import { ChatMediaService } from './chat-media.service.js';
import { ChatPresenceService } from './chat-presence.service.js';
import { ChatConversationPhotosService } from './chat-conversation-photos.service.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';
import { ChatReactionsService } from './chat-reactions.service.js';
import { ChatRateLimitGuard, ChatRateLimiter } from './chat-rate-limit.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { ChatAttachmentsService } from './chat-attachments.service.js';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ChatMessageReaction,
  ChatMessageReactionSchema,
} from '../../database/mongodb/schemas/chat-message-reaction.schema.js';
import {
  ChatChannelMember,
  ChatChannelMemberSchema,
} from '../../database/mongodb/schemas/chat-channel-member.schema.js';
import {
  ChatConversationPhoto,
  ChatConversationPhotoSchema,
} from '../../database/mongodb/schemas/chat-conversation-photo.schema.js';
import {
  ChatUpload,
  ChatUploadSchema,
} from '../../database/mongodb/schemas/chat-upload.schema.js';
import {
  ChatStatusSettings,
  ChatStatusSettingsSchema,
} from '../../database/mongodb/schemas/chat-status.schema.js';

@Module({
  imports: [
    MongoDBModule,
    AuthModule,
    WorkspacesModule,
    StorageModule,
    MongooseModule.forFeature([
      { name: ChatUpload.name, schema: ChatUploadSchema },
      { name: ChatStatusSettings.name, schema: ChatStatusSettingsSchema },
      { name: ChatConversationPhoto.name, schema: ChatConversationPhotoSchema },
      { name: ChatChannelMember.name, schema: ChatChannelMemberSchema },
      { name: ChatMessageReaction.name, schema: ChatMessageReactionSchema },
    ]),
  ],
  controllers: [ChatController, ChatMediaController],
  providers: [
    ChatService,
    ChatReactionsService,
    ChatGateway,
    ChatRateLimitGuard,
    ChatRateLimiter,
    ChatAttachmentsService,
    ChatMediaService,
    ChatPresenceService,
    ChatConversationPhotosService,
  ],
})
export class ChatModule {}
