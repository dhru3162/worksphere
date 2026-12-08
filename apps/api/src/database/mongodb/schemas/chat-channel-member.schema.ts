import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'chat_channel_members' })
export class ChatChannelMember {
  @Prop({ required: true })
  conversationId: string;

  @Prop({ required: true })
  userId: string;
}

export const ChatChannelMemberSchema =
  SchemaFactory.createForClass(ChatChannelMember);
ChatChannelMemberSchema.index(
  { conversationId: 1, userId: 1 },
  { unique: true },
);
