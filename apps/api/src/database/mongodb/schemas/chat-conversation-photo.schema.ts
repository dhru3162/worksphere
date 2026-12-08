import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'chat_conversation_photos' })
export class ChatConversationPhoto {
  @Prop({ required: true })
  workspaceId: string;

  @Prop({ required: true })
  conversationId: string;

  @Prop({ required: true })
  version: string;

  @Prop({ required: true, type: Buffer })
  image: Buffer;
}

export const ChatConversationPhotoSchema = SchemaFactory.createForClass(
  ChatConversationPhoto,
);
ChatConversationPhotoSchema.index(
  { workspaceId: 1, conversationId: 1 },
  { unique: true },
);
