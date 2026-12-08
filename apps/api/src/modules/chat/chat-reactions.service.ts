import { Injectable, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ChatReactionKind, ChatReactionSummary } from '@repo/types/chat';
import { Model } from 'mongoose';
import { ChatMessageReaction } from '../../database/mongodb/schemas/chat-message-reaction.schema.js';

@Injectable()
export class ChatReactionsService implements OnModuleInit {
  constructor(
    @InjectModel(ChatMessageReaction.name)
    private readonly reactions: Model<ChatMessageReaction>,
  ) {}

  async onModuleInit() {
    await this.reactions.createIndexes();
  }

  async summaries(
    conversationId: string,
    messageIds: string[],
    userId: string,
  ) {
    const result = new Map<string, ChatReactionSummary[]>();
    if (!messageIds.length) return result;
    const rows = await this.reactions
      .aggregate<{
        _id: { messageId: string; kind: ChatReactionKind };
        count: number;
        reacted: boolean;
      }>([
        { $match: { conversationId, messageId: { $in: messageIds } } },
        {
          $group: {
            _id: { messageId: '$messageId', kind: '$kind' },
            count: { $sum: 1 },
            reacted: { $max: { $eq: ['$userId', userId] } },
          },
        },
        { $sort: { '_id.kind': 1 } },
      ])
      .exec();
    for (const { _id, count, reacted } of rows) {
      const summary = { kind: _id.kind, count, reacted };
      const current = result.get(_id.messageId);
      if (current) current.push(summary);
      else result.set(_id.messageId, [summary]);
    }
    return result;
  }

  async set(
    conversationId: string,
    messageId: string,
    userId: string,
    kind: ChatReactionKind,
    active: boolean,
  ) {
    const key = { conversationId, messageId, userId, kind };
    if (!active)
      return (await this.reactions.deleteOne(key).exec()).deletedCount > 0;
    try {
      const result = await this.reactions
        .updateOne(key, { $setOnInsert: key }, { upsert: true })
        .exec();
      return result.upsertedCount > 0;
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      )
        return false;
      throw error;
    }
  }
}
