import { HttpException, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets';
import type {
  ChatActivityConfig,
  ChatActivityInput,
  ChatReactionChange,
  ChatTypingEvent,
  ChatTypingInput,
} from '@repo/types/chat';
import type { Namespace, Socket } from 'socket.io';
import { randomUUID } from 'node:crypto';
import {
  TokenService,
  type AccessTokenPayload,
} from '../../common/services/token.service.js';
import { RedisService } from '../../database/redis/redis.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { WorkspaceAccessService } from '../workspaces/workspace-access.service.js';
import { ChatService } from './chat.service.js';
import { ChatRateLimiter } from './chat-rate-limit.js';
import {
  ChatPresenceService,
  type ChatPresenceConnection,
} from './chat-presence.service.js';

interface ChatSocketData {
  claims: AccessTokenPayload;
  userId: string;
  workspaceId: string;
  watching: string | null;
  typingSource: string;
  typingSequence: number;
  watchVersion: number;
  pendingWatch: { conversationId: string; typingAt: number } | null;
  typingActive: boolean;
  lastTypingAt: number;
  lastActivityAt: number;
  lastActivityInputAt: number;
}

interface ChatChange {
  instance: string;
  workspaceId: string;
  conversationId: string;
  removedUserId?: string;
  messageId?: string;
  pinsChanged?: boolean;
}

const channel = 'worksphere:chat:changed:v1';
const activityChannel = 'worksphere:chat:activity:v1';
const presenceTopic = (workspace: string) =>
  `${activityChannel}:workspace:${workspace}`;
const threadTopic = (workspace: string, conversation: string) =>
  `${activityChannel}:thread:${workspace}:${conversation}`;
const typingTtlMs = 5000;
const recentTypersLimit = 32;
const conversationIdPattern = /^[a-z0-9]{1,64}$/i;

type TypingActivity = {
  kind: 'typing';
  instance: string;
  event: ChatTypingEvent;
  expiresAt: number;
  reliable: boolean;
};

type ChatActivity =
  | { kind: 'presence'; instance: string; userId: string }
  | { kind: 'reaction'; instance: string; event: ChatReactionChange }
  | TypingActivity;

type ActivityRoom = {
  sockets: Set<Socket>;
  unsubscribe: () => void;
  recentTyping: Map<string, TypingActivity>;
};

function isTypingInput(value: unknown): value is ChatTypingInput {
  return (
    !!value &&
    typeof value === 'object' &&
    'conversationId' in value &&
    typeof value.conversationId === 'string' &&
    conversationIdPattern.test(value.conversationId) &&
    'active' in value &&
    typeof value.active === 'boolean'
  );
}

class ChatHandshakeError extends Error {
  constructor(
    message: string,
    readonly data: { code: string; retryAfter?: number },
  ) {
    super(message);
  }
}

@WebSocketGateway({
  namespace: '/chat',
  transports: ['websocket'],
  maxHttpBufferSize: 4096,
  pingInterval: 2000,
  pingTimeout: 2000,
})
export class ChatGateway
  implements
    OnGatewayInit<Namespace>,
    OnGatewayConnection<Socket>,
    OnModuleDestroy
{
  private readonly logger = new Logger(ChatGateway.name);
  private namespace?: Namespace;
  private unsubscribe?: () => void;
  private readonly activityRooms = new Map<string, ActivityRoom>();
  private heartbeat?: ReturnType<typeof setInterval>;
  private presenceHeartbeat?: ReturnType<typeof setInterval>;
  private renewingPresence = false;
  private sweeping = false;
  private readonly instance = randomUUID();
  private readonly sessionCheckMs: number;
  private readonly idleTimeoutMs: number;

  constructor(
    private readonly tokens: TokenService,
    private readonly jwt: JwtStrategy,
    private readonly config: ConfigService,
    private readonly access: WorkspaceAccessService,
    private readonly chat: ChatService,
    private readonly redis: RedisService,
    private readonly limits: ChatRateLimiter,
    private readonly presence: ChatPresenceService,
  ) {
    const seconds = Number(config.get('CHAT_SESSION_CHECK_SECONDS') ?? 5);
    if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 60) {
      throw new Error('Invalid CHAT_SESSION_CHECK_SECONDS');
    }
    this.sessionCheckMs = seconds * 1000;
    const idleSeconds = Number(config.get('CHAT_AUTO_AWAY_SECONDS') ?? 300);
    if (
      !Number.isSafeInteger(idleSeconds) ||
      idleSeconds < 5 ||
      idleSeconds > 3600
    )
      throw new Error('Invalid CHAT_AUTO_AWAY_SECONDS');
    this.idleTimeoutMs = idleSeconds * 1000;
  }

  afterInit(namespace: Namespace) {
    this.namespace = namespace;
    const origins = (
      this.config.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000'
    )
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => /^https?:\/\/[^/*]+$/i.test(origin));
    namespace.use((socket, next) => {
      void this.authenticate(socket, origins).then(
        () => next(),
        (error: unknown) => {
          if (error instanceof HttpException && error.getStatus() === 503) {
            next(
              new ChatHandshakeError('Chat is temporarily unavailable', {
                code: 'UNAVAILABLE',
              }),
            );
          } else {
            next(
              error instanceof ChatHandshakeError
                ? error
                : new ChatHandshakeError('Chat connection unauthorized', {
                    code: 'AUTH_REQUIRED',
                  }),
            );
          }
        },
      );
    });
    this.heartbeat = setInterval(() => void this.sweep(), this.sessionCheckMs);
    this.heartbeat.unref();
    this.presenceHeartbeat = setInterval(() => void this.renewPresence(), 1000);
    this.presenceHeartbeat.unref();
    this.unsubscribe = this.redis.subscribe(channel, (message) => {
      try {
        const change = JSON.parse(message) as ChatChange;
        if (
          change.instance !== this.instance &&
          typeof change.workspaceId === 'string' &&
          typeof change.conversationId === 'string'
        )
          this.deliver(change);
      } catch {
        this.logger.warn('Ignored a malformed chat update');
      }
    });
  }

  handleConnection(socket: Socket) {
    const data = socket.data as ChatSocketData;
    const workspaceRoom = presenceTopic(data.workspaceId);
    this.joinActivity(workspaceRoom, socket);
    void this.renewConnections([this.presenceConnection(socket)]);
    socket.emit('chat:activity-config', {
      idleTimeoutMs: this.idleTimeoutMs,
    } satisfies ChatActivityConfig);
    socket.on('chat:activity', (input: unknown) => {
      if (
        !input ||
        typeof input !== 'object' ||
        !('idleForMs' in input) ||
        typeof input.idleForMs !== 'number' ||
        !Number.isSafeInteger(input.idleForMs) ||
        input.idleForMs < 0 ||
        input.idleForMs > 86_400_000
      )
        return;
      const now = Date.now();
      data.lastActivityAt =
        now -
        Math.min((input as ChatActivityInput).idleForMs, this.idleTimeoutMs);
      if (now - data.lastActivityInputAt < 1000) return;
      data.lastActivityInputAt = now;
      void this.renewConnections([this.presenceConnection(socket)]);
    });
    socket.on('chat:watch', (conversationId: unknown) => {
      void this.watch(socket, data, conversationId);
    });
    socket.on('chat:typing', (input: unknown) => {
      if (!isTypingInput(input)) return;
      if (data.watching === input.conversationId) {
        this.relayTyping(data, input);
      } else if (data.pendingWatch?.conversationId === input.conversationId) {
        data.pendingWatch.typingAt = input.active ? Date.now() : 0;
      }
    });
    socket.on('disconnect', () => {
      this.leaveThread(socket, data);
      this.leaveActivity(workspaceRoom, socket);
      void this.presence
        .releaseConnection(this.presenceConnection(socket))
        .then((changed) => {
          if (changed) this.publishPresence(data.workspaceId, data.userId);
        });
    });
  }

  private presenceConnection(socket: Socket): ChatPresenceConnection {
    const data = socket.data as ChatSocketData;
    return {
      workspaceId: data.workspaceId,
      userId: data.userId,
      connectionId: this.instance + ':' + socket.id,
      activeForMs: Math.max(
        0,
        data.lastActivityAt + this.idleTimeoutMs - Date.now(),
      ),
    };
  }

  private async renewConnections(connections: ChatPresenceConnection[]) {
    const changes = await this.presence.renewConnections(connections);
    for (const { workspaceId, userId } of changes)
      this.publishPresence(workspaceId, userId);
  }

  private async renewPresence() {
    if (!this.namespace || this.renewingPresence) return;
    this.renewingPresence = true;
    try {
      const sockets = [...this.namespace.sockets.values()];
      for (let index = 0; index < sockets.length; index += 256) {
        const connections = sockets
          .slice(index, index + 256)
          .filter((socket) => socket.connected)
          .map((socket) => this.presenceConnection(socket));
        await this.renewConnections(connections);
      }
    } finally {
      this.renewingPresence = false;
    }
  }

  private async watch(socket: Socket, data: ChatSocketData, value: unknown) {
    if (data.watching !== null && value === data.watching) return;
    this.leaveThread(socket, data);
    const version = ++data.watchVersion;
    data.pendingWatch = null;
    if (typeof value !== 'string' || !conversationIdPattern.test(value)) return;
    const pending = { conversationId: value, typingAt: 0 };
    data.pendingWatch = pending;
    try {
      if (await this.limits.retryAfter('WATCH', data.userId)) return;
      await this.verifySession(data.claims);
      await this.access.getMembership(data.userId, data.workspaceId);
      if (!(await this.chat.canWatch(data.workspaceId, value, data.userId)))
        return;
      if (!socket.connected || data.watchVersion !== version) return;
      data.watching = value;
      const room = this.joinActivity(
        threadTopic(data.workspaceId, value),
        socket,
      );
      this.replayTyping(room, socket, data.userId);
      if (pending.typingAt && Date.now() - pending.typingAt < typingTtlMs) {
        this.relayTyping(data, { conversationId: value, active: true });
      }
    } catch {
      // Leave the socket unsubscribed when the authorization check fails.
    } finally {
      if (data.pendingWatch === pending) data.pendingWatch = null;
    }
  }

  private leaveThread(socket: Socket, data: ChatSocketData) {
    const watched = data.watching;
    if (!watched) return;
    if (data.typingActive)
      this.relayTyping(data, { conversationId: watched, active: false });
    this.leaveActivity(threadTopic(data.workspaceId, watched), socket);
    data.watching = null;
    data.lastTypingAt = 0;
  }

  private joinActivity(topic: string, socket: Socket) {
    let room = this.activityRooms.get(topic);
    if (!room) {
      const unsubscribe = this.redis.subscribe(topic, (message) => {
        try {
          const activity = JSON.parse(message) as ChatActivity;
          if (activity.instance !== this.instance)
            this.deliverActivity(topic, activity);
        } catch {
          this.logger.warn('Ignored malformed chat activity');
        }
      });
      room = { sockets: new Set(), unsubscribe, recentTyping: new Map() };
      this.activityRooms.set(topic, room);
    }
    room.sockets.add(socket);
    return room;
  }

  private leaveActivity(topic: string, socket: Socket) {
    const room = this.activityRooms.get(topic);
    if (!room) return;
    room.sockets.delete(socket);
    if (room.sockets.size) return;
    this.activityRooms.delete(topic);
    room.unsubscribe();
  }

  onModuleDestroy() {
    this.unsubscribe?.();
    for (const room of this.activityRooms.values()) room.unsubscribe();
    this.activityRooms.clear();
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.presenceHeartbeat) clearInterval(this.presenceHeartbeat);
  }

  private async authenticate(socket: Socket, origins: string[]) {
    const origin = socket.handshake.headers.origin;
    const { token, workspaceId } = socket.handshake.auth;
    if (
      !origin ||
      !origins.includes(origin) ||
      typeof token !== 'string' ||
      token.length > 4096 ||
      typeof workspaceId !== 'string' ||
      !/^[a-z0-9]{1,64}$/i.test(workspaceId)
    )
      throw new ChatHandshakeError('Invalid chat handshake', {
        code: 'INVALID_HANDSHAKE',
      });
    await this.limitConnection('CONNECT_IP', socket.handshake.address);
    let claims: AccessTokenPayload;
    try {
      claims = await this.tokens.verifyAccessToken(token);
      await this.verifySession(claims);
    } catch {
      throw new ChatHandshakeError('Chat connection unauthorized', {
        code: 'AUTH_REQUIRED',
      });
    }
    await this.limitConnection('CONNECT_USER', claims.sub);
    try {
      await this.access.getMembership(claims.sub, workspaceId);
    } catch {
      throw new ChatHandshakeError('Workspace access denied', {
        code: 'ACCESS_DENIED',
      });
    }
    socket.data = {
      claims,
      userId: claims.sub,
      workspaceId,
      watching: null,
      typingSource: randomUUID(),
      typingSequence: 0,
      watchVersion: 0,
      pendingWatch: null,
      typingActive: false,
      lastTypingAt: 0,
      lastActivityAt: Date.now(),
      lastActivityInputAt: 0,
    } satisfies ChatSocketData;
  }

  private async limitConnection(
    operation: 'CONNECT_IP' | 'CONNECT_USER',
    identity: string,
  ) {
    const retryAfter = await this.limits.retryAfter(operation, identity);
    if (retryAfter) {
      throw new ChatHandshakeError('Too many chat connections', {
        code: 'RATE_LIMITED',
        retryAfter,
      });
    }
  }

  private async verifySession(claims: AccessTokenPayload) {
    if (claims.type !== 'access' || !claims.sid)
      throw new Error('Chat requires an active session');
    await this.jwt.validate(claims);
  }

  // Every instance consults the same durable session records, including when
  // sockets are idle or a Redis subscription has been interrupted.
  private async sweep() {
    if (!this.namespace || this.sweeping) return;
    this.sweeping = true;
    try {
      const sockets = [...this.namespace.sockets.values()];
      for (let index = 0; index < sockets.length; index += 32) {
        await Promise.all(
          sockets.slice(index, index + 32).map(async (socket) => {
            const data = socket.data as ChatSocketData;
            try {
              await this.verifySession(data.claims);
              await this.access.getMembership(data.userId, data.workspaceId);
              if (!socket.connected) return;
              const watched = data.watching;
              if (
                watched &&
                !(await this.chat.canWatch(
                  data.workspaceId,
                  watched,
                  data.userId,
                )) &&
                data.watching === watched
              ) {
                this.leaveThread(socket, data);
              }
            } catch {
              socket.disconnect();
            }
          }),
        );
      }
    } finally {
      this.sweeping = false;
    }
  }

  publishPresence(workspaceId: string, userId: string) {
    this.publishActivity(presenceTopic(workspaceId), {
      instance: this.instance,
      kind: 'presence',
      userId,
    });
  }

  publishReaction(
    workspaceId: string,
    conversationId: string,
    messageId: string,
  ) {
    this.publishActivity(threadTopic(workspaceId, conversationId), {
      instance: this.instance,
      kind: 'reaction',
      event: { conversationId, messageId },
    });
  }

  private relayTyping(data: ChatSocketData, input: ChatTypingInput) {
    const now = Date.now();
    const transition = data.typingActive !== input.active;
    if (input.active) {
      const interval = transition ? 250 : 1500;
      if (now - data.lastTypingAt < interval) return;
      data.lastTypingAt = now;
    } else if (!data.typingActive) {
      return;
    }
    data.typingActive = input.active;
    this.publishActivity(threadTopic(data.workspaceId, input.conversationId), {
      instance: this.instance,
      kind: 'typing',
      event: {
        conversationId: input.conversationId,
        active: input.active,
        userId: data.userId,
        sourceId: data.typingSource,
        sequence: ++data.typingSequence,
      },
      expiresAt: now + typingTtlMs,
      reliable: transition,
    });
  }

  private publishActivity(topic: string, activity: ChatActivity) {
    this.deliverActivity(topic, activity);
    void this.redis.publish(topic, JSON.stringify(activity)).catch(() => {
      this.logger.warn('Could not publish chat activity to other instances');
    });
  }

  private deliverActivity(topic: string, activity: ChatActivity) {
    const room = this.activityRooms.get(topic);
    if (!room) return;
    if (activity.kind === 'presence') {
      for (const socket of room.sockets)
        socket.volatile.emit('chat:presence', activity.userId);
      return;
    }
    if (activity.kind === 'reaction') {
      for (const socket of room.sockets)
        socket.emit('chat:reaction', activity.event);
      return;
    }
    const remaining = activity.expiresAt - Date.now();
    if (remaining <= 0) return;
    const { sourceId, active } = activity.event;
    room.recentTyping.delete(sourceId);
    if (active) {
      room.recentTyping.set(sourceId, activity);
      if (room.recentTyping.size > recentTypersLimit) {
        const oldest = room.recentTyping.keys().next().value;
        if (oldest !== undefined) room.recentTyping.delete(oldest);
      }
    }
    for (const socket of room.sockets) {
      const data = socket.data as ChatSocketData;
      if (data.userId !== activity.event.userId) {
        const delivery = activity.reliable ? socket : socket.volatile;
        delivery.emit('chat:typing', activity.event, remaining);
      }
    }
  }

  private replayTyping(room: ActivityRoom, socket: Socket, userId: string) {
    const now = Date.now();
    for (const [sourceId, activity] of room.recentTyping) {
      const remaining = activity.expiresAt - now;
      if (remaining <= 0) {
        room.recentTyping.delete(sourceId);
      } else if (activity.event.userId !== userId) {
        socket.emit('chat:typing', activity.event, remaining);
      }
    }
  }

  publish(
    workspaceId: string,
    conversationId: string,
    removedUserId?: string,
    messageId?: string,
    pinsChanged?: boolean,
  ) {
    const change = {
      instance: this.instance,
      workspaceId,
      conversationId,
      removedUserId,
      messageId,
      pinsChanged,
    };
    this.deliver(change);
    void this.redis.publish(channel, JSON.stringify(change)).catch(() => {
      this.logger.warn('Could not publish a chat update to other instances');
    });
  }

  private deliver(change: ChatChange) {
    const { workspaceId, conversationId, removedUserId } = change;
    const room = this.activityRooms.get(presenceTopic(workspaceId));
    if (!room) return;
    for (const socket of room.sockets) {
      const data = socket.data as ChatSocketData;
      if (data.userId === removedUserId && data.watching === conversationId) {
        this.leaveThread(socket, data);
      }
      void this.notify(socket, data, change).catch(() => {
        this.logger.warn('Could not deliver a chat update');
      });
    }
  }

  private async notify(
    socket: Socket,
    data: ChatSocketData,
    { conversationId, removedUserId, messageId, pinsChanged }: ChatChange,
  ) {
    try {
      await this.verifySession(data.claims);
    } catch {
      socket.disconnect();
      return;
    }
    if (removedUserId === data.userId) {
      await this.access.getMembership(data.userId, data.workspaceId);
    } else {
      try {
        await this.chat.conversation(
          data.workspaceId,
          conversationId,
          data.userId,
        );
      } catch {
        return;
      }
    }
    socket.emit('chat:changed', { conversationId, messageId, pinsChanged });
  }
}
