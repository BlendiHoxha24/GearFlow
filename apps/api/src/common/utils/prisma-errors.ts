import { Prisma } from '../../generated/prisma/client.js';

export function isPrismaError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

/** Unique constraint violation. */
export const isUniqueViolation = (error: unknown) => isPrismaError(error, 'P2002');

/** Foreign key constraint violation (e.g. deleting a row that is still referenced). */
export const isForeignKeyViolation = (error: unknown) =>
  isPrismaError(error, 'P2003');

/** Record to update/delete does not exist. */
export const isNotFound = (error: unknown) => isPrismaError(error, 'P2025');
