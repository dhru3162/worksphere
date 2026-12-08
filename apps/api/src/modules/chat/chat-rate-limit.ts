import {
  applyDecorators,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { RedisService } from '../../database/redis/redis.service.js';
import { ChatService } from './chat.service.js';

const defaults = {
  CONNECT_IP: [120, 60],
  CONNECT_USER: [30, 60],
  READ_API: [240, 60],
  SEARCH: [90, 60],
  PIN: [30, 60],
  REACTION: [60, 60],
  REACTION_READ: [240, 60],
  CONVERSATION: [20, 60],
  CONVERSATION_PHOTO: [5, 60],
  SEND: [20, 10],
  SEND_CONVERSATION: [12, 10],
  EDIT: [10, 60],
  STATUS: [15, 60],
  WATCH: [80, 60],
  DELETE: [10, 60],
  RECEIPT: [30, 60],
  ATTACHMENT_UPLOAD: [4, 60],
  ATTACHMENT_STAGE: [16, 60],
  MEDIA_TICKET: [240, 60],
} as const;

type Operation = keyof typeof defaults;
const metadataKey = 'worksphere:chat:rate-limit';

export const ChatRateLimit = (operation: Operation) =>
  applyDecorators(
    SetMetadata(metadataKey, operation),
    ApiResponse({
      status: 429,
      description: 'Chat rate limit exceeded. Retry-After is in seconds.',
    }),
  );

@Injectable()
export class ChatRateLimiter {
  private readonly logger = new Logger(ChatRateLimiter.name);
  private readonly limits = new Map<
    Operation,
    { count: number; seconds: number }
  >();

  constructor(
    config: ConfigService,
    private readonly redis: RedisService,
  ) {
    for (const operation of Object.keys(defaults) as Operation[]) {
      const [defaultCount, defaultSeconds] = defaults[operation];
      const count = Number(
        config.get(`CHAT_RATE_${operation}_COUNT`) ?? defaultCount,
      );
      const seconds = Number(
        config.get(`CHAT_RATE_${operation}_SECONDS`) ?? defaultSeconds,
      );
      if (
        !Number.isSafeInteger(count) ||
        count < 1 ||
        count > 10000 ||
        !Number.isSafeInteger(seconds) ||
        seconds < 1 ||
        seconds > 3600
      ) {
        throw new Error(
          `Invalid chat rate limit configuration for ${operation}`,
        );
      }
      this.limits.set(operation, { count, seconds });
    }
  }

  async retryAfter(operation: Operation, identity: string): Promise<number> {
    const limit = this.limits.get(operation);
    if (!limit) throw new Error('Unknown chat rate limit');
    const key = createHash('sha256').update(identity).digest('hex');
    try {
      return await this.redis.rateLimit(
        `worksphere:chat:rate:v1:${operation}:${key}`,
        limit.count,
        limit.seconds,
      );
    } catch {
      this.logger.warn({ event: 'chat_rate_limit_unavailable', operation });
      throw new ServiceUnavailableException('Chat is temporarily unavailable');
    }
  }
}

@Injectable()
export class ChatRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: ChatRateLimiter,
    private readonly chat: ChatService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: AuthenticatedUser }>();
    const response = http.getResponse<Response>();
    if (!request.user?.sessionId)
      throw new UnauthorizedException('Refresh your session to use chat');
    const operation =
      this.reflector.get<Operation>(metadataKey, context.getHandler()) ??
      'READ_API';
    let retryAfter = await this.limiter.retryAfter(operation, request.user.id);
    const conversationId = request.params.id;
    if (
      !retryAfter &&
      operation === 'SEND' &&
      typeof conversationId === 'string' &&
      /^[a-z0-9]{1,64}$/i.test(conversationId)
    ) {
      retryAfter = await this.limiter.retryAfter(
        'SEND_CONVERSATION',
        JSON.stringify([
          request.user.id,
          request.params.workspaceId,
          conversationId,
        ]),
      );
    }
    if (retryAfter) {
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        'Too many chat requests. Try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (
      operation === 'CONVERSATION_PHOTO' &&
      typeof request.params.workspaceId === 'string' &&
      typeof conversationId === 'string'
    ) {
      await this.chat.manageConversation(
        request.params.workspaceId,
        conversationId,
        request.user.id,
      );
    }
    if (
      (operation === 'ATTACHMENT_UPLOAD' || operation === 'ATTACHMENT_STAGE') &&
      typeof request.params.workspaceId === 'string' &&
      typeof conversationId === 'string'
    ) {
      await this.chat.conversation(
        request.params.workspaceId,
        conversationId,
        request.user.id,
      );
    }
    return true;
  }
}
