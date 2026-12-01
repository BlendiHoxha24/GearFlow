import { Prisma } from '../../generated/prisma/client.js';
import { addDays, daysBetween, rentalDays } from './booking-dates.js';

/** Longest rental period that can be booked in one booking. */
export const MAX_RENTAL_DAYS = 90;
/** How far ahead a rental may start. */
export const MAX_ADVANCE_DAYS = 365;
/** Most units of one product in a single booking (also limited by stock). */
export const MAX_BOOKING_QUANTITY = 100;

type DecimalLike = Prisma.Decimal | string | number;

export interface BookingTotals {
  days: number;
  dailyRate: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  depositAmount: Prisma.Decimal;
}

/**
 * Server-side price calculation (never trusted from clients):
 *   total   = daily rate × rental days × quantity
 *   deposit = deposit per unit × quantity
 * Uses exact decimal arithmetic; results are rounded to cents.
 */
export function calculateBookingTotals(input: {
  dailyRate: DecimalLike;
  depositPerUnit: DecimalLike;
  quantity: number;
  startDate: string;
  endDate: string;
}): BookingTotals {
  const days = rentalDays(input.startDate, input.endDate);
  const dailyRate = new Prisma.Decimal(input.dailyRate);
  return {
    days,
    dailyRate,
    totalAmount: dailyRate.mul(days).mul(input.quantity).toDecimalPlaces(2),
    depositAmount: new Prisma.Decimal(input.depositPerUnit)
      .mul(input.quantity)
      .toDecimalPlaces(2),
  };
}

export interface PeriodError {
  field: 'startDate' | 'endDate';
  message: string;
}

/** Checks a requested rental period against today's date and the booking limits. */
export function validateRentalPeriod(
  startDate: string,
  endDate: string,
  today: string,
): PeriodError | null {
  if (startDate < today) {
    return { field: 'startDate', message: 'The start date cannot be in the past' };
  }
  if (daysBetween(today, startDate) > MAX_ADVANCE_DAYS) {
    return {
      field: 'startDate',
      message: `Bookings can start at most ${MAX_ADVANCE_DAYS} days in advance`,
    };
  }
  if (endDate < startDate) {
    return { field: 'endDate', message: 'The end date must be on or after the start date' };
  }
  if (rentalDays(startDate, endDate) > MAX_RENTAL_DAYS) {
    return {
      field: 'endDate',
      message: `A booking can last at most ${MAX_RENTAL_DAYS} days`,
    };
  }
  return null;
}

export interface ReservedPeriod {
  startDate: string;
  endDate: string;
  quantity: number;
}

/**
 * Highest number of units reserved on any single day of [startDate, endDate].
 * Two bookings that both overlap the range but not each other do not add up.
 */
export function peakReservedUnits(
  reservations: ReservedPeriod[],
  startDate: string,
  endDate: string,
): number {
  let peak = 0;
  for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
    let reserved = 0;
    for (const r of reservations) {
      if (r.startDate <= day && r.endDate >= day) reserved += r.quantity;
    }
    if (reserved > peak) peak = reserved;
  }
  return peak;
}

/** Units still free for the whole period. */
export function availableUnits(
  stock: number,
  reservations: ReservedPeriod[],
  startDate: string,
  endDate: string,
): number {
  return Math.max(0, stock - peakReservedUnits(reservations, startDate, endDate));
}
