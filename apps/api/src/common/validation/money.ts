import { Transform } from 'class-transformer';
import { registerDecorator, type ValidationOptions } from 'class-validator';

/** Largest amount that fits DECIMAL(12, 2). */
export const MONEY_MAX = '9999999999.99';

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

interface MoneyOptions {
  /** Whether 0 is allowed (e.g. deposits). Default: false. */
  allowZero?: boolean;
  /** Upper bound in major units (default: MONEY_MAX). */
  max?: number;
}

/**
 * Validates a monetary amount sent as a decimal string ("125", "125.5", "125.50")
 * or a plain number. Rejects negatives, exponents, more than 2 decimals, NaN/Infinity
 * and values that do not fit DECIMAL(12, 2). Amounts are never converted to
 * floating point on the server; they are passed to Prisma as decimal strings.
 */
export function IsMoney(
  options: MoneyOptions = {},
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    // Accept numbers by converting to their decimal string representation first.
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'number' && Number.isFinite(value) ? String(value) : value,
    )(target, propertyKey);

    registerDecorator({
      name: 'isMoney',
      target: target.constructor,
      propertyName: propertyKey as string,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string' || !MONEY_PATTERN.test(value)) return false;
          const amount = Number(value);
          if (!options.allowZero && amount <= 0) return false;
          if (options.max !== undefined && amount > options.max) return false;
          return true;
        },
        defaultMessage(args) {
          const min = options.allowZero ? '0' : 'greater than 0';
          return `${args?.property} must be an amount ${
            options.allowZero ? 'of at least' : ''
          } ${min} with at most 2 decimal places${
            options.max !== undefined ? ` and at most ${options.max}` : ''
          }`.replace(/\s+/g, ' ');
        },
      },
    });
  };
}

/** "125.5" → "125.50" (for consistent API output). */
export function formatMoney(value: { toFixed(digits: number): string }): string {
  return value.toFixed(2);
}
