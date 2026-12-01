import type { TransformFnParams } from 'class-transformer';

/** Trims and lower-cases emails so that lookups and the unique index are case-insensitive. */
export const normalizeEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export const trimString = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;
