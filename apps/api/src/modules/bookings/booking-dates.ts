/**
 * Booking dates are calendar days ("YYYY-MM-DD") without a time or time zone.
 * They are stored in PostgreSQL `date` columns (JS Date at UTC midnight).
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** True for real calendar dates in YYYY-MM-DD form (rejects e.g. 2026-02-30). */
export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** "2026-12-24" → Date at 2026-12-24T00:00:00Z (for Prisma `@db.Date` columns). */
export function toDbDate(dateOnly: string): Date {
  return new Date(`${dateOnly}T00:00:00.000Z`);
}

/** Date from a `@db.Date` column → "YYYY-MM-DD". */
export function fromDbDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's calendar date in the given IANA time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(dateOnly: string, days: number): string {
  return fromDbDate(new Date(toDbDate(dateOnly).getTime() + days * DAY_MS));
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toDbDate(to).getTime() - toDbDate(from).getTime()) / DAY_MS);
}

/** Number of rental days; both the start and end day count ("2026-12-01".."2026-12-03" = 3). */
export function rentalDays(startDate: string, endDate: string): number {
  return daysBetween(startDate, endDate) + 1;
}
