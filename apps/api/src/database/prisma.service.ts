import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import {
  hasPlaceholderCredentials,
  type EnvironmentVariables,
} from '../config/env.validation.js';

/**
 * Shared Prisma client connected to PostgreSQL through the `pg` driver adapter.
 *
 * The API does not crash when the database is unavailable: startup logs a
 * warning, queries fail with a clear error, and the health endpoint reports
 * the database as down. Prisma reconnects automatically on the next query.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  /** False while DATABASE_URL still holds the placeholder values from .env.example. */
  readonly isConfigured: boolean;

  private readonly target: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    const connectionString = config.get('DATABASE_URL', { infer: true });

    super({
      adapter: new PrismaPg({
        connectionString,
        max: config.get('DATABASE_POOL_MAX', { infer: true }),
      }),
    });

    this.isConfigured = !hasPlaceholderCredentials(connectionString);
    this.target = describeTarget(connectionString);
  }

  async onModuleInit(): Promise<void> {
    if (!this.isConfigured) {
      this.logger.warn(
        'DATABASE_URL still contains placeholder credentials. ' +
          'Set your PostgreSQL connection in apps/api/.env to enable the database.',
      );
      return;
    }

    try {
      await this.$connect();
      await this.$queryRaw`SELECT 1`;
      this.logger.log(`Connected to PostgreSQL (${this.target})`);
    } catch (error) {
      const reason = error instanceof Error ? error.message.trim() : '';
      const code = (error as { code?: unknown } | null)?.code;
      this.logger.warn(
        `Could not connect to PostgreSQL (${this.target})` +
          (typeof code === 'string' ? `: ${code}` : reason ? `: ${reason}` : '') +
          '. The API will keep running; database features are unavailable.',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

/** host:port/database, without credentials, for logs. */
function describeTarget(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
  } catch {
    return 'unparseable DATABASE_URL';
  }
}
