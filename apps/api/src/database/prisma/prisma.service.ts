import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(configService: ConfigService) {
    const adapter = new PrismaPg({
      connectionString: configService.getOrThrow<string>('DATABASE_URL'),
    });

    // Provider identifiers are internal and must not leak through default user results.
    // Explicit Google lookups still require the forward identity migration.
    super({ adapter, omit: { user: { googleId: true, githubId: true } } });
  }

  async onModuleInit() {
    await this.$connect();

    this.logger.log('PostgreSQL connected successfully!');
  }

  async onModuleDestroy() {
    await this.$disconnect();

    this.logger.log('PostgreSQL disconnected successfully!');
  }
}
