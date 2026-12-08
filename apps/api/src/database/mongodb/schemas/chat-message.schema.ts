import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { ChatMention } from '@repo/types/chat';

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

  @Prop({ default: '' })
  content: string;

  @Prop()
  clientMessageId?: string;

  @Prop()
  replyTo?: string;

  @Prop({ type: Date })
  editedAt?: Date;

  @Prop({ type: Date })
  deletedAt?: Date;

  @Prop({ type: Date })
  pinnedAt?: Date;

  @Prop()
  pinnedById?: string;

  declare createdAt: Date;

  @Prop({
    type: [{ _id: false, userId: String, start: Number, length: Number }],
    default: [],
  })
  mentions: ChatMention[];

  @Prop({
    type: [
      {
        id: String,
        key: String,
        fileName: String,
        fileUrl: String,
        mimeType: String,
        preview: String,
        size: Number,
      },
    ],
    default: [],
  })
  attachments: {
    id?: string;
    key?: string;
    fileName: string;
    fileUrl?: string;
    mimeType: string;
    preview?: string;
    size: number;
  }[];

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);

ChatMessageSchema.index(
  { conversationId: 1, senderId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: 'string' } },
  },
);

ChatMessageSchema.index({
  conversationId: 1,
  createdAt: -1,
  _id: -1,
});

ChatMessageSchema.index({
  senderId: 1,
  createdAt: -1,
});

ChatMessageSchema.index(
  { conversationId: 1, content: 'text', 'attachments.fileName': 'text' },
  { name: 'chat_thread_text', default_language: 'none' },
);

ChatMessageSchema.index(
  { conversationId: 1, pinnedAt: -1, _id: -1 },
  { partialFilterExpression: { pinnedAt: { $type: 'date' } } },
);
