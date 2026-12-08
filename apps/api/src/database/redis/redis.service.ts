import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  private readonly redis: Redis;
  private subscriber?: Redis;
  private readonly subscriptions = new Map<
    string,
    Set<(message: string) => void>
  >();

  constructor(private readonly configService: ConfigService) {
    this.redis = new Redis(this.configService.getOrThrow<string>('REDIS_URL'), {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });

    this.redis.on('error', (err) => {
      this.logger.error(`Redis error: ${err.message}`);
    });
  }

  async onModuleInit() {
    try {
      await this.redis.connect();
      this.logger.log('Redis connected successfully!');
    } catch (err: any) {
      this.logger.error(`Failed to connect to Redis: ${err.message}`);
    }
  }

  async onModuleDestroy() {
    this.subscriber?.disconnect();
    try {
      await this.redis.quit();
      this.logger.log('Redis disconnected successfully!');
    } catch (err: any) {
      this.logger.error(`Error disconnecting Redis: ${err.message}`);
    }
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async getMany(keys: string[]): Promise<(string | null)[]> {
    return keys.length ? this.redis.mget(...keys) : [];
  }

  async set(key: string, value: string, ttl?: number): Promise<'OK' | null> {
    if (ttl) {
      return this.redis.set(key, value, 'EX', ttl);
    }

    return this.redis.set(key, value);
  }

  async delete(key: string): Promise<number> {
    return this.redis.del(key);
  }

  async exists(key: string): Promise<number> {
    return this.redis.exists(key);
  }

  async ping(): Promise<string> {
    return this.redis.ping();
  }

  async renewLeases(
    leases: {
      key: string;
      activityKey: string;
      member: string;
      activeForMs: number;
    }[],
    milliseconds: number,
  ): Promise<boolean[]> {
    if (!leases.length) return [];
    if (this.redis.status !== 'ready') throw new Error('Redis is unavailable');
    const pipeline = this.redis.pipeline();
    for (const { key, activityKey, member, activeForMs } of leases) {
      pipeline.eval(
        `local clock = redis.call('TIME')
         local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
         redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
         redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
         local before = redis.call('ZCARD', KEYS[1])
         local wasActive = redis.call('ZCARD', KEYS[2]) > 0
         redis.call('ZADD', KEYS[1], now + tonumber(ARGV[2]), ARGV[1])
         redis.call('PEXPIRE', KEYS[1], ARGV[2])
         if tonumber(ARGV[3]) > 0 then
           redis.call('ZADD', KEYS[2], now + math.min(tonumber(ARGV[2]), tonumber(ARGV[3])), ARGV[1])
           redis.call('PEXPIRE', KEYS[2], ARGV[2])
         else
           redis.call('ZREM', KEYS[2], ARGV[1])
         end
         local isActive = redis.call('ZCARD', KEYS[2]) > 0
         if before == 0 or wasActive ~= isActive then return 1 end
         return 0`,
        2,
        key,
        activityKey,
        member,
        milliseconds,
        activeForMs,
      );
    }
    const results = await pipeline.exec();
    if (!results) throw new Error('Redis lease update failed');
    return results.map(([error, result]) => {
      if (error) throw error;
      return result === 1;
    });
  }

  async releaseLease(
    key: string,
    activityKey: string,
    member: string,
  ): Promise<boolean> {
    if (this.redis.status !== 'ready') throw new Error('Redis is unavailable');
    const result = await this.redis.eval(
      `local clock = redis.call('TIME')
       local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
       redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
       redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
       local wasActive = redis.call('ZCARD', KEYS[2]) > 0
       local removed = redis.call('ZREM', KEYS[1], ARGV[1])
       redis.call('ZREM', KEYS[2], ARGV[1])
       if redis.call('ZCARD', KEYS[1]) == 0 then
         redis.call('DEL', KEYS[1])
         redis.call('DEL', KEYS[2])
         return removed
       end
       if wasActive and redis.call('ZCARD', KEYS[2]) == 0 then return 1 end
       return 0`,
      2,
      key,
      activityKey,
      member,
    );
    return result === 1;
  }

  async leaseStates(
    keys: { key: string; activityKey: string }[],
  ): Promise<{ online: boolean; active: boolean }[]> {
    if (!keys.length) return [];
    if (this.redis.status !== 'ready') throw new Error('Redis is unavailable');
    const pipeline = this.redis.pipeline();
    for (const { key, activityKey } of keys) {
      pipeline.eval(
        `local clock = redis.call('TIME')
         local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
         return {redis.call('ZCOUNT', KEYS[1], '(' .. now, '+inf'),
                 redis.call('ZCOUNT', KEYS[2], '(' .. now, '+inf')}`,
        2,
        key,
        activityKey,
      );
    }
    const results = await pipeline.exec();
    if (!results) throw new Error('Redis lease read failed');
    return results.map(([error, result]) => {
      if (error) throw error;
      if (!Array.isArray(result)) throw new Error('Invalid Redis lease state');
      return { online: Number(result[0]) > 0, active: Number(result[1]) > 0 };
    });
  }

  publish(channel: string, message: string): Promise<number> {
    return this.redis.publish(channel, message);
  }

  async rateLimit(
    key: string,
    maximum: number,
    seconds: number,
  ): Promise<number> {
    if (this.redis.status !== 'ready') throw new Error('Redis is unavailable');
    const milliseconds = seconds * 1000;
    const result = await this.redis.eval(
      `local count = redis.call('INCR', KEYS[1])
       if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
       if count <= tonumber(ARGV[1]) then return 0 end
       return math.max(1, redis.call('PTTL', KEYS[1]))`,
      1,
      key,
      maximum,
      milliseconds,
    );
    if (typeof result !== 'number')
      throw new Error('Invalid rate limit response');
    return Math.ceil(result / 1000);
  }

  subscribe(channel: string, receive: (message: string) => void): () => void {
    if (!this.subscriber) {
      this.subscriber = this.redis.duplicate({ lazyConnect: true });
      this.subscriber.on('error', (error: Error) =>
        this.logger.warn(error.message),
      );
      this.subscriber.on('message', (topic: string, message: string) => {
        for (const handler of this.subscriptions.get(topic) ?? [])
          handler(message);
      });
    }
    const subscriber = this.subscriber;
    let handlers = this.subscriptions.get(channel);
    if (!handlers) {
      handlers = new Set();
      this.subscriptions.set(channel, handlers);
      void subscriber
        .subscribe(channel)
        .catch((error: Error) => this.logger.warn(error.message));
    }
    handlers.add(receive);
    return () => {
      const current = this.subscriptions.get(channel);
      if (!current?.delete(receive) || current.size) return;
      this.subscriptions.delete(channel);
      void subscriber
        .unsubscribe(channel)
        .catch((error: Error) => this.logger.warn(error.message));
    };
  }
}
