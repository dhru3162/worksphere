import { Injectable, Optional } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { PrismaService } from './database/prisma/prisma.service.js';
import { RedisService } from './database/redis/redis.service.js';

export interface ServiceStatus {
  database: 'up' | 'down';
  redis: 'up' | 'down';
  mongodb: 'up' | 'down';
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  uptime: number;
  environment: string;
  services: ServiceStatus;
}

@Injectable()
export class AppService {
  constructor(
    @Optional() private readonly prismaService?: PrismaService,
    @Optional() private readonly redisService?: RedisService,
    @Optional()
    @InjectConnection()
    private readonly mongoConnection?: Connection,
  ) {}

  async getHealth(): Promise<HealthStatus> {
    let databaseStatus: 'up' | 'down' = 'down';
    let redisStatus: 'up' | 'down' = 'down';
    let mongoStatus: 'up' | 'down' = 'down';

    if (this.prismaService) {
      try {
        await this.prismaService.$queryRaw`SELECT 1`;
        databaseStatus = 'up';
      } catch {
        databaseStatus = 'down';
      }
    }

    if (this.redisService) {
      try {
        const ping = await this.redisService.ping();
        if (ping === 'PONG') {
          redisStatus = 'up';
        }
      } catch {
        redisStatus = 'down';
      }
    }

    if (this.mongoConnection) {
      try {
        if (this.mongoConnection.readyState === 1) {
          mongoStatus = 'up';
        }
      } catch {
        mongoStatus = 'down';
      }
    }

    const isHealthy =
      databaseStatus === 'up' && redisStatus === 'up' && mongoStatus === 'up';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV ?? 'development',
      services: {
        database: databaseStatus,
        redis: redisStatus,
        mongodb: mongoStatus,
      },
    };
  }
}
