import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { RedisService } from '../../database/redis/redis.service.js';
import {
  playableVideos,
  previewableImages,
} from './chat-attachments.service.js';
import { ChatService } from './chat.service.js';

export type MediaMode = 'inline' | 'download';

export interface MediaResource {
  workspaceId: string;
  conversationId: string;
  messageId: string;
  attachmentId: string;
}

interface MediaGrant extends MediaResource {
  userId: string;
  sessionId: string;
  tokenVersion: number;
  mode: MediaMode;
}

const ticketSeconds = 30 * 60;
const ticketKey = (token: string) =>
  'worksphere:chat:media:v1:' + createHash('sha256').update(token).digest('hex');
const canDisplay = (type: string) =>
  previewableImages.has(type) || playableVideos.has(type);

@Injectable()
export class ChatMediaService {
  constructor(
    private readonly chat: ChatService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async issue(
    resource: MediaResource,
    user: AuthenticatedUser,
    mode: MediaMode,
  ) {
    if (!user.sessionId)
      throw new UnauthorizedException('An active session is required');
    const file = await this.getAttachment(resource, user.id);
    if (mode === 'inline' && !canDisplay(file.mimeType)) {
      throw new BadRequestException('This file can only be downloaded');
    }
    const account = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { tokenVersion: true },
    });
    if (!account)
      throw new UnauthorizedException('An active session is required');
    const ticket = randomBytes(32).toString('base64url');
    const grant: MediaGrant = {
      ...resource,
      userId: user.id,
      sessionId: user.sessionId,
      tokenVersion: account.tokenVersion,
      mode,
    };
    await this.redis.set(
      ticketKey(ticket),
      JSON.stringify(grant),
      ticketSeconds,
    );
    return { ticket };
  }

  async authorize(resource: MediaResource, ticket: unknown) {
    if (typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(ticket)) {
      throw new UnauthorizedException('Media access expired');
    }
    const raw = await this.redis.get(ticketKey(ticket));
    const grant = raw ? (JSON.parse(raw) as MediaGrant) : null;
    if (
      !grant ||
      grant.workspaceId !== resource.workspaceId ||
      grant.conversationId !== resource.conversationId ||
      grant.messageId !== resource.messageId ||
      grant.attachmentId !== resource.attachmentId
    ) {
      throw new UnauthorizedException('Media access expired');
    }
    const session = await this.prisma.authSession.findFirst({
      where: {
        id: grant.sessionId,
        userId: grant.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { isActive: true, tokenVersion: grant.tokenVersion },
      },
      select: { id: true },
    });
    if (!session) throw new UnauthorizedException('Media access expired');
    const file = await this.getAttachment(resource, grant.userId);
    return {
      file,
      inline: grant.mode === 'inline' && canDisplay(file.mimeType),
    };
  }

  private getAttachment(resource: MediaResource, userId: string) {
    return this.chat.attachment(
      resource.workspaceId,
      resource.conversationId,
      userId,
      resource.messageId,
      resource.attachmentId,
    );
  }
}
