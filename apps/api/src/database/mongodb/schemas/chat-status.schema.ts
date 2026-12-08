import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { ChatAvailability } from '@repo/types/chat';

@Schema({ collection: 'chat_statuses' })
export class ChatStatusSettings {
  @Prop({ required: true })
  workspaceId: string;

  @Prop({ required: true })
  userId: string;

  @Prop({ required: true, type: String })
  availability: ChatAvailability;

  @Prop({ type: String, default: null })
  text: string | null;

  @Prop({ type: Date, default: null })
  expiresAt: Date | null;
}

export const ChatStatusSettingsSchema =
  SchemaFactory.createForClass(ChatStatusSettings);
ChatStatusSettingsSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
