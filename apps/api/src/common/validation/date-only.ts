import { ValidateBy, type ValidationOptions } from 'class-validator';
import { isValidDateOnly } from '../../modules/bookings/booking-dates.js';

/** Calendar date in YYYY-MM-DD form (a real date, e.g. not 2026-02-30). */
export function IsDateOnly(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    { name: 'isDateOnly', validator: { validate: (value) => isValidDateOnly(value) } },
    options,
  );
}
