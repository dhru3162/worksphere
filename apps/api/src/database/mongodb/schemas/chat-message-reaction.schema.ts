import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { ChatReactionKind } from '@repo/types/chat';

@Schema({ collection: 'chat_message_reactions' })
export class ChatMessageReaction {
  @Prop({ required: true })
  conversationId: string;

  @Prop({ required: true })
  messageId: string;

  @Prop({ required: true, type: String })
  kind: ChatReactionKind;

  @Prop({ required: true })
  userId: string;
}

export const ChatMessageReactionSchema =
  SchemaFactory.createForClass(ChatMessageReaction);

ChatMessageReactionSchema.index(
  { conversationId: 1, messageId: 1, kind: 1, userId: 1 },
  { unique: true },
);
