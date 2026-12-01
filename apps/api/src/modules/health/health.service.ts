import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { PrismaService } from '../../database/prisma.service.js';

export interface DatabaseCheck {
  status: 'up' | 'down';
  latencyMs?: number;
  error?: string;
}

export interface HealthReport {
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    database: DatabaseCheck;
  };
}

const DB_CHECK_TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  /** Error details help during development but must not be public in production. */
  private readonly exposeDetails: boolean;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.exposeDetails = config.get('NODE_ENV', { infer: true }) !== 'production';
  }

  async check(): Promise<HealthReport> {
    const database = await this.checkDatabase();
    if (database.error && !this.exposeDetails) {
      this.logger.warn(`Database health check failed: ${database.error}`);
      delete database.error;
    }

    return {
      status: database.status === 'up' ? 'ok' : 'degraded',
      service: 'gearflow-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: { database },
    };
  }

  private async checkDatabase(): Promise<DatabaseCheck> {
    if (!this.prisma.isConfigured) {
      return {
        status: 'down',
        error: 'not configured — set DATABASE_URL in apps/api/.env',
      };
    }

    const startedAt = performance.now();
    let timer: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`timed out after ${DB_CHECK_TIMEOUT_MS}ms`)),
            DB_CHECK_TIMEOUT_MS,
          );
        }),
      ]);
      return {
        status: 'up',
        latencyMs: Math.round(performance.now() - startedAt),
      };
    } catch (error) {
      return { status: 'down', error: describeError(error) };
    } finally {
      clearTimeout(timer);
    }
  }
}

const KNOWN_DB_ERRORS: Record<string, string> = {
  ECONNREFUSED: 'connection refused — is PostgreSQL running?',
  ENOTFOUND: 'database host not found',
  ETIMEDOUT: 'connection timed out',
  '28P01': 'authentication failed — check DATABASE_URL credentials',
  '3D000': 'database does not exist',
};

/**
 * Extracts a short, readable reason from driver/Prisma errors. Prisma wraps
 * driver failures in a generic "Invalid `prisma.x()` invocation" message, so
 * error codes are preferred over messages.
 */
function describeError(error: unknown): string {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const { message, code, cause, errors } = current as {
      message?: unknown;
      code?: unknown;
      cause?: unknown;
      errors?: unknown;
    };

    if (typeof code === 'string' && code) {
      return KNOWN_DB_ERRORS[code] ? `${code}: ${KNOWN_DB_ERRORS[code]}` : code;
    }
    const firstLine =
      typeof message === 'string'
        ? message
            .split('\n')
            .map((line) => line.trim())
            .find((line) => line && !line.startsWith('Invalid `prisma.'))
        : undefined;
    if (firstLine) return firstLine;

    current = cause ?? (Array.isArray(errors) ? errors[0] : undefined);
  }

  return 'database unreachable';
}
