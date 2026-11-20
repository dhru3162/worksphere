import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationDocument = HydratedDocument<Notification>;

@Schema({
  collection: 'notifications',
  timestamps: true,
})
export class Notification {
  @Prop({ required: true })
  userId: string;

  @Prop({
    required: true,
    enum: [
      'TASK_ASSIGNED',
      'TASK_UPDATED',
      'TASK_COMPLETED',
      'COMMENT_ADDED',
      'PROJECT_UPDATED',
      'DEADLINE_REMINDER',
    ],
  })
  type: string;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  message: string;

  @Prop({ default: false })
  isRead: boolean;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

NotificationSchema.index({
  userId: 1,
  isRead: 1,
  createdAt: -1,
  _id: -1,
});

NotificationSchema.index({
  userId: 1,
  createdAt: -1,
  _id: -1,
});
