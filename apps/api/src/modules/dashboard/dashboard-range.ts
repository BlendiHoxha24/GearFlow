import { addDays, daysBetween } from '../bookings/booking-dates.js';

/** Longest analytics window (about five years) to keep queries bounded. */
export const MAX_RANGE_DAYS = 1830;

export interface DateRange {
  /** First calendar day (inclusive), YYYY-MM-DD in the business time zone. */
  from: string;
  /** Last calendar day (inclusive). */
  to: string;
  /** Instant at which `from` starts in the business time zone. */
  start: Date;
  /** Instant at which the day after `to` starts (exclusive upper bound). */
  end: Date;
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wallClockAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return wallClockAsUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The instant a calendar day begins in `timeZone` (handles DST changes). */
export function startOfDayInZone(dateOnly: string, timeZone: string): Date {
  const utcMidnight = Date.parse(`${dateOnly}T00:00:00.000Z`);
  let guess = utcMidnight - zoneOffsetMs(new Date(utcMidnight), timeZone);
  // Second pass corrects the offset when a DST change happens between the two instants.
  guess = utcMidnight - zoneOffsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/** Default window: the current month and the 11 before it. */
export function defaultFrom(today: string): string {
  const [year, month] = today.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1 - 11, 1));
  return d.toISOString().slice(0, 10);
}

export interface RangeError {
  field: 'from' | 'to';
  message: string;
}

/** Resolves optional from/to into a validated range, or returns why it is invalid. */
export function resolveRange(
  input: { from?: string; to?: string },
  today: string,
  timeZone: string,
): DateRange | RangeError {
  const to = input.to ?? today;
  const from = input.from ?? (input.to ? defaultFrom(input.to) : defaultFrom(today));
  if (from > to) return { field: 'from', message: 'The start date must be on or before the end date' };
  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
    return { field: 'from', message: `The date range can span at most ${MAX_RANGE_DAYS} days` };
  }
  return {
    from,
    to,
    start: startOfDayInZone(from, timeZone),
    end: startOfDayInZone(addDays(to, 1), timeZone),
  };
}

/** Every month touched by the range: ["2026-01", "2026-02", …]. */
export function monthsInRange(from: string, to: string): string[] {
  const months: string[] = [];
  let [year, month] = from.split('-').map(Number);
  const [endYear, endMonth] = to.split('-').map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}
