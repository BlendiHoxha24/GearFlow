import {
  BadRequestException,
  ValidationPipe,
  type ArgumentMetadata,
  type ValidationError,
} from '@nestjs/common';
import { fieldValidationError } from '../http-errors.js';

/** Flattens class-validator errors into { field: [messages] } (nested fields use dot paths). */
export function formatValidationErrors(
  errors: ValidationError[],
  parent = '',
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const error of errors) {
    const path = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints) {
      result[path] = Object.values(error.constraints);
    }
    if (error.children?.length) {
      Object.assign(result, formatValidationErrors(error.children, path));
    }
  }
  return result;
}

/** Dot path of the first text containing a NUL character, or null. */
function findNul(value: unknown, path = ''): string | null {
  if (typeof value === 'string') return value.includes('\0') ? path : null;
  if (!value || typeof value !== 'object') return null;
  for (const [key, item] of Object.entries(value)) {
    const found = findNul(item, path ? `${path}.${key}` : key);
    if (found !== null) return found;
  }
  return null;
}

/** PostgreSQL text can't hold NUL characters, so they are refused for every field here. */
class SafeTextValidationPipe extends ValidationPipe {
  override async transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    if (metadata.type === 'body' || metadata.type === 'query') {
      const field = findNul(value);
      if (field !== null) throw fieldValidationError(field, 'This text contains an invalid character');
    }
    return super.transform(value, metadata);
  }
}

/**
 * Strict request validation:
 * - unknown properties are rejected (e.g. a client trying to set `role`)
 * - payloads are transformed into DTO instances (trimming, normalisation)
 * - errors are returned as { statusCode, message, error, errors: { field: [...] } }
 */
export function createValidationPipe(): ValidationPipe {
  return new SafeTextValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) =>
      new BadRequestException({
        statusCode: 400,
        message: 'Validation failed',
        error: 'Bad Request',
        errors: formatValidationErrors(errors),
      }),
  });
}
