import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ActivityLogDocument = HydratedDocument<ActivityLog>;

@Schema({
  collection: 'activity_logs',
  timestamps: { createdAt: true, updatedAt: false },
})
export class ActivityLog {
  @Prop({ required: true })
  workspaceId: string;

  @Prop({ required: true })
  actorId: string;

  @Prop({
    required: true,
    enum: [
      'PROJECT_CREATED',
      'PROJECT_UPDATED',
      'TASK_CREATED',
      'TASK_UPDATED',
      'TASK_COMPLETED',
      'TASK_ASSIGNED',
      'COMMENT_ADDED',
      'MEMBER_JOINED',
    ],
  })
  action: string;

  @Prop({ required: true })
  entityType: string;

  @Prop({ required: true })
  entityId: string;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;
}

export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);

ActivityLogSchema.index({
  workspaceId: 1,
  createdAt: -1,
  _id: -1,
});

ActivityLogSchema.index({
  actorId: 1,
  createdAt: -1,
});

ActivityLogSchema.index({
  entityType: 1,
  entityId: 1,
  createdAt: -1,
});
