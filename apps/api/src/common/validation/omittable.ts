import { ValidateIf } from 'class-validator';

/**
 * The field may be left out, but an explicit null is validated like any other value
 * and therefore rejected. `@IsOptional()` also lets null through, which the database
 * then refuses for required columns (a 500 instead of a 400).
 */
export function IsOmittable(): PropertyDecorator {
  return ValidateIf((_, value) => value !== undefined);
}
