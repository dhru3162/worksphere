import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChatMessageDocument = HydratedDocument<ChatMessage>;

@Schema({
  collection: 'chat_messages',
  timestamps: true,
})
export class ChatMessage {
  @Prop({ required: true, index: true })
  conversationId: string;

  @Prop({ required: true, index: true })
  senderId: string;

  @Prop({
    required: true,
    enum: ['TEXT', 'IMAGE', 'FILE', 'SYSTEM'],
    default: 'TEXT',
  })
  messageType: string;

  @Prop({ required: true })
  content: string;

  @Prop({
    type: [
      {
        fileName: String,
        fileUrl: String,
        mimeType: String,
        size: Number,
      },
    ],
    default: [],
  })
  attachments: {
    fileName: string;
    fileUrl: string;
    mimeType: string;
    size: number;
  }[];

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);

ChatMessageSchema.index({
  conversationId: 1,
  createdAt: -1,
  _id: -1,
});

ChatMessageSchema.index({
  senderId: 1,
  createdAt: -1,
});
