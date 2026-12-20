import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

/** Error codes that mean the database is unreachable or misconfigured. */
const UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ECONNRESET',
  'P1000', // authentication failed
  'P1001', // can't reach database server
  'P1002', // timeout
  'P1003', // database does not exist
  'P1017', // server closed the connection
  '28P01', // invalid password (PostgreSQL)
  '3D000', // database does not exist (PostgreSQL)
  '42P01', // table missing: migrations not applied
]);

/** The database is working but too busy (lock or connection wait too long, deadlock). Nothing was saved. */
const BUSY_CODES = new Set(['P2024', 'P2028', 'P2034']);

/**
 * Turns Prisma errors into safe HTTP responses. Internal details (SQL, stack
 * traces, connection strings) are logged on the server and never sent to clients.
 */
@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientValidationError,
)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Database');

  catch(error: Error & { code?: unknown }, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const code = typeof error.code === 'string' ? error.code : undefined;
    const errorCode = (error as { errorCode?: unknown }).errorCode;
    const effectiveCode =
      code ?? (typeof errorCode === 'string' ? errorCode : undefined);

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';

    if (
      error instanceof Prisma.PrismaClientInitializationError ||
      (effectiveCode && UNAVAILABLE_CODES.has(effectiveCode))
    ) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'The service is temporarily unavailable. Please try again later.';
    } else if (effectiveCode && BUSY_CODES.has(effectiveCode)) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'The service is busy right now. Nothing was changed. Please try again in a moment.';
    } else if (effectiveCode === 'P2002') {
      status = HttpStatus.CONFLICT;
      message = 'A record with these details already exists';
    } else if (effectiveCode === 'P2025') {
      status = HttpStatus.NOT_FOUND;
      message = 'The requested record was not found';
    }

    this.logger.error(
      `${error.name}${effectiveCode ? ` [${effectiveCode}]` : ''}: ${error.message.trim()}`,
    );

    res.status(status).json({
      statusCode: status,
      message,
      error: HttpStatus[status]
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()),
    });
  }
}
