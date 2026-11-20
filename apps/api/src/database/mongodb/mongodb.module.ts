import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import {
  Notification,
  NotificationSchema,
} from './schemas/notification.schema.js';
import {
  ActivityLog,
  ActivityLogSchema,
} from './schemas/activity-log.schema.js';
import {
  ChatMessage,
  ChatMessageSchema,
} from './schemas/chat-message.schema.js';

const logger = new Logger('MongoDB');

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
        connectionFactory: (connection: Connection) => {
          if (connection.readyState === 1) {
            logger.log('MongoDB connected successfully!');
          }

          connection.on('connected', () => {
            logger.log('MongoDB connected successfully!');
          });

          connection.on('disconnected', () => {
            logger.log('MongoDB disconnected successfully!');
          });

          connection.on('error', (error) => {
            logger.error(`MongoDB connection error: ${error.message}`);
          });

          return connection;
        },
      }),
    }),
    MongooseModule.forFeature([
      {
        name: ChatMessage.name,
        schema: ChatMessageSchema,
      },
      {
        name: ActivityLog.name,
        schema: ActivityLogSchema,
      },
      {
        name: Notification.name,
        schema: NotificationSchema,
      },
    ]),
  ],
  exports: [MongooseModule],
})
export class MongoDBModule {}
