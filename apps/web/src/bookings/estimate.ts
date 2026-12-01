/**
 * Client-side helpers for the booking form. The estimate is only a preview:
 * the server recalculates every price from its own data when booking.
 */

/** Mirrors the API limits. */
export const MAX_RENTAL_DAYS = 90
export const MAX_ADVANCE_DAYS = 365

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86_400_000

export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Today's date in the visitor's time zone, as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(date: string, days: number): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10)
}

/** Inclusive number of rental days ("2026-12-10".."2026-12-12" = 3). */
export function rentalDays(startDate: string, endDate: string): number {
  return (
    Math.round(
      (new Date(`${endDate}T00:00:00Z`).getTime() - new Date(`${startDate}T00:00:00Z`).getTime()) /
        DAY_MS,
    ) + 1
  )
}

export interface PeriodErrors {
  startDate?: string
  endDate?: string
}

export function validatePeriod(startDate: string, endDate: string, today: string): PeriodErrors {
  if (!startDate) return { startDate: 'Choose a start date' }
  if (!isValidDateOnly(startDate)) return { startDate: 'Enter a valid start date' }
  if (startDate < today) return { startDate: 'The start date cannot be in the past' }
  if (rentalDays(today, startDate) - 1 > MAX_ADVANCE_DAYS) {
    return { startDate: `Bookings can start at most ${MAX_ADVANCE_DAYS} days in advance` }
  }
  if (!endDate) return { endDate: 'Choose an end date' }
  if (!isValidDateOnly(endDate)) return { endDate: 'Enter a valid end date' }
  if (endDate < startDate) return { endDate: 'The end date must be on or after the start date' }
  if (rentalDays(startDate, endDate) > MAX_RENTAL_DAYS) {
    return { endDate: `A booking can last at most ${MAX_RENTAL_DAYS} days` }
  }
  return {}
}

/** "25.50" → 2550 (integer cents, so sums are exact). */
export function toCents(amount: string): number {
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2))
}

export const fromCents = (cents: number): string => (cents / 100).toFixed(2)

export interface Estimate {
  days: number
  rentalTotal: string
  depositTotal: string
}

export function estimateBooking(input: {
  dailyRate: string
  depositAmount: string
  quantity: number
  startDate: string
  endDate: string
}): Estimate {
  const days = rentalDays(input.startDate, input.endDate)
  return {
    days,
    rentalTotal: fromCents(toCents(input.dailyRate) * days * input.quantity),
    depositTotal: fromCents(toCents(input.depositAmount) * input.quantity),
  }
}
