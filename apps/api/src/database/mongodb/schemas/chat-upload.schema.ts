import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'chat_uploads' })
export class ChatUpload {
  @Prop({ required: true, unique: true }) id: string;
  @Prop({ required: true }) key: string;
  @Prop({ required: true }) fileName: string;
  @Prop({ required: true }) mimeType: string;
  @Prop() preview?: string;
  @Prop({ required: true }) size: number;
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) conversationId: string;
  @Prop({ required: true }) draftId: string;
  @Prop({ required: true, index: true }) expiresAt: Date;
  @Prop({ default: false }) purging: boolean;
  @Prop({ default: false }) ready: boolean;
}

export const ChatUploadSchema = SchemaFactory.createForClass(ChatUpload);
