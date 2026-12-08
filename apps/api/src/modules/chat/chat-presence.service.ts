import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ChatPresence, ChatStatus } from '@repo/types/chat';
import { Model } from 'mongoose';
import { ChatStatusSettings } from '../../database/mongodb/schemas/chat-status.schema.js';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { RedisService } from '../../database/redis/redis.service.js';
import { WorkspaceAccessService } from '../workspaces/workspace-access.service.js';

export type ChatPresenceConnection = {
  workspaceId: string;
  userId: string;
  connectionId: string;
  activeForMs: number;
};

@Injectable()
export class ChatPresenceService implements OnModuleInit {
  private readonly logger = new Logger(ChatPresenceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly access: WorkspaceAccessService,
    @InjectModel(ChatStatusSettings.name)
    private readonly statuses: Model<ChatStatusSettings>,
  ) {}

  async onModuleInit() {
    await this.statuses.createIndexes();
  }

  private key(workspaceId: string, userId: string) {
    return `worksphere:chat:presence:v3:{${workspaceId}:${userId}}`;
  }

  async renewConnections(connections: ChatPresenceConnection[]) {
    try {
      const changes = await this.redis.renewLeases(
        connections.map(
          ({ workspaceId, userId, connectionId, activeForMs }) => ({
            key: this.key(workspaceId, userId),
            activityKey: this.key(workspaceId, userId) + ':active',
            member: connectionId,
            activeForMs,
          }),
        ),
        3000,
      );
      return connections.filter((_, index) => changes[index]);
    } catch {
      this.logger.warn('Could not refresh chat presence');
      return [];
    }
  }

  async releaseConnection({
    workspaceId,
    userId,
    connectionId,
  }: ChatPresenceConnection) {
    try {
      return await this.redis.releaseLease(
        this.key(workspaceId, userId),
        this.key(workspaceId, userId) + ':active',
        connectionId,
      );
    } catch {
      this.logger.warn('Could not release chat presence');
      return false;
    }
  }

  async list(
    workspaceId: string,
    userId: string,
    ids: string[],
  ): Promise<ChatPresence[]> {
    await this.access.getMembership(userId, workspaceId);
    const users = await this.prisma.user.findMany({
      where: {
        isActive: true,
        id: { in: ids },
        OR: [
          { memberships: { some: { workspaceId } } },
          { ownedWorkspaces: { some: { id: workspaceId } } },
        ],
      },
      select: { id: true },
    });
    if (!users.length) return [];
    const [statuses, online] = await Promise.all([
      this.statuses
        .find({ workspaceId, userId: { $in: users.map(({ id }) => id) } })
        .select({ userId: 1, availability: 1, text: 1, expiresAt: 1 })
        .lean()
        .exec(),
      this.redis
        .leaseStates(
          users.map(({ id }) => ({
            key: this.key(workspaceId, id),
            activityKey: this.key(workspaceId, id) + ':active',
          })),
        )
        .catch(() => null),
    ]);
    const byUser = new Map(statuses.map((status) => [status.userId, status]));

    return users.map(({ id }, index) => ({
      userId: id,
      ...this.status(byUser.get(id)),
      online: online ? (online[index]?.online ?? false) : null,
      idle: online ? !!online[index]?.online && !online[index]?.active : null,
    }));
  }

  async update(
    workspaceId: string,
    userId: string,
    input: ChatStatus,
  ): Promise<ChatStatus> {
    await this.access.getMembership(userId, workspaceId);
    const text = input.text?.trim() || null;
    const status = {
      availability: input.availability,
      text,
      expiresAt: text && input.expiresAt ? new Date(input.expiresAt) : null,
    };
    await this.statuses
      .updateOne({ workspaceId, userId }, { $set: status }, { upsert: true })
      .exec();
    return this.status(status);
  }

  private status(
    saved?: Omit<ChatStatus, 'expiresAt'> & { expiresAt: Date | null },
  ): ChatStatus {
    const live =
      saved && (!saved.expiresAt || saved.expiresAt.getTime() > Date.now());
    return {
      availability: saved?.availability ?? 'AUTO',
      text: live ? saved.text : null,
      expiresAt: live ? (saved.expiresAt?.toISOString() ?? null) : null,
    };
  }
}
