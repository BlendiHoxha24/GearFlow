import {
  BadRequestException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';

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

/**
 * Strict request validation:
 * - unknown properties are rejected (e.g. a client trying to set `role`)
 * - payloads are transformed into DTO instances (trimming, normalisation)
 * - errors are returned as { statusCode, message, error, errors: { field: [...] } }
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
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
