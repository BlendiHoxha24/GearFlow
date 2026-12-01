import { BadRequestException, ConflictException } from '@nestjs/common';

/**
 * 400 in the same shape as DTO validation errors, for checks that need the
 * database (e.g. "category does not exist") or compare several fields.
 */
export function fieldValidationError(field: string, message: string): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    message: 'Validation failed',
    error: 'Bad Request',
    errors: { [field]: [message] },
  });
}

/** 409 that also names the conflicting field, so forms can highlight it. */
export function fieldConflictError(field: string, message: string): ConflictException {
  return new ConflictException({
    statusCode: 409,
    message,
    error: 'Conflict',
    errors: { [field]: [message] },
  });
}
