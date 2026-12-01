import {
  availableUnits,
  calculateBookingTotals,
  MAX_ADVANCE_DAYS,
  MAX_RENTAL_DAYS,
  peakReservedUnits,
  validateRentalPeriod,
} from './booking-calculations.js';
import { addDays, isValidDateOnly, rentalDays, todayIn } from './booking-dates.js';

describe('booking dates', () => {
  it('validates real calendar dates only', () => {
    expect(isValidDateOnly('2026-12-24')).toBe(true);
    expect(isValidDateOnly('2028-02-29')).toBe(true); // leap year
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2026-13-01')).toBe(false);
    expect(isValidDateOnly('24.12.2026')).toBe(false);
    expect(isValidDateOnly('2026-12-24T10:00:00Z')).toBe(false);
    expect(isValidDateOnly(20261224)).toBe(false);
  });

  it('counts both the first and last day', () => {
    expect(rentalDays('2026-12-10', '2026-12-10')).toBe(1);
    expect(rentalDays('2026-12-10', '2026-12-12')).toBe(3);
    expect(rentalDays('2026-12-30', '2027-01-02')).toBe(4); // across years
    expect(rentalDays('2027-03-27', '2027-03-29')).toBe(3); // across a DST change
  });

  it('adds days across month boundaries', () => {
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
  });

  it('computes today in the business time zone', () => {
    const lateEvening = new Date('2026-12-02T23:30:00Z');
    expect(todayIn('UTC', lateEvening)).toBe('2026-12-02');
    expect(todayIn('Europe/Berlin', lateEvening)).toBe('2026-12-03');
    expect(todayIn('America/New_York', lateEvening)).toBe('2026-12-02');
  });
});

describe('calculateBookingTotals', () => {
  it('multiplies daily rate × days × quantity with exact decimals', () => {
    const totals = calculateBookingTotals({
      dailyRate: '19.99',
      depositPerUnit: '150',
      quantity: 3,
      startDate: '2026-12-10',
      endDate: '2026-12-16', // 7 days
    });
    expect(totals.days).toBe(7);
    expect(totals.totalAmount.toFixed(2)).toBe('419.79'); // 19.99 × 7 × 3
    expect(totals.depositAmount.toFixed(2)).toBe('450.00');
    expect(totals.dailyRate.toFixed(2)).toBe('19.99');
  });

  it('avoids floating point errors', () => {
    // 0.1 × 3 is 0.30000000000000004 in floating point.
    const totals = calculateBookingTotals({
      dailyRate: '0.10',
      depositPerUnit: '0',
      quantity: 1,
      startDate: '2026-12-10',
      endDate: '2026-12-12',
    });
    expect(totals.totalAmount.toString()).toBe('0.3');
  });

  it('handles single-day rentals and zero deposits', () => {
    const totals = calculateBookingTotals({
      dailyRate: '89.90',
      depositPerUnit: '0.00',
      quantity: 1,
      startDate: '2026-12-10',
      endDate: '2026-12-10',
    });
    expect(totals.totalAmount.toFixed(2)).toBe('89.90');
    expect(totals.depositAmount.toFixed(2)).toBe('0.00');
  });
});

describe('validateRentalPeriod', () => {
  const today = '2026-12-02';

  it('accepts a booking starting today', () => {
    expect(validateRentalPeriod(today, '2026-12-05', today)).toBeNull();
  });

  it('rejects past start dates', () => {
    expect(validateRentalPeriod('2026-12-01', '2026-12-05', today)).toEqual({
      field: 'startDate',
      message: 'The start date cannot be in the past',
    });
  });

  it('rejects an end date before the start date', () => {
    expect(validateRentalPeriod('2026-12-05', '2026-12-04', today)?.field).toBe('endDate');
  });

  it(`limits rentals to ${MAX_RENTAL_DAYS} days`, () => {
    const start = '2026-12-10';
    expect(validateRentalPeriod(start, addDays(start, MAX_RENTAL_DAYS - 1), today)).toBeNull();
    expect(validateRentalPeriod(start, addDays(start, MAX_RENTAL_DAYS), today)?.message).toMatch(
      /at most 90 days/,
    );
  });

  it(`limits bookings to ${MAX_ADVANCE_DAYS} days in advance`, () => {
    const tooFar = addDays(today, MAX_ADVANCE_DAYS + 1);
    expect(validateRentalPeriod(tooFar, tooFar, today)?.field).toBe('startDate');
  });
});

describe('overlapping reservations', () => {
  const reservations = [
    { startDate: '2026-12-10', endDate: '2026-12-12', quantity: 2 },
    { startDate: '2026-12-12', endDate: '2026-12-14', quantity: 1 },
    { startDate: '2026-12-20', endDate: '2026-12-22', quantity: 3 },
  ];

  it('finds the busiest day in the requested range', () => {
    // Dec 12 has 2 + 1 = 3 units reserved.
    expect(peakReservedUnits(reservations, '2026-12-08', '2026-12-15')).toBe(3);
  });

  it('does not add up bookings that never overlap each other', () => {
    // Dec 10–11 (2 units) and Dec 13–14 (1 unit) are both in range, but never on the same day.
    expect(peakReservedUnits(reservations.slice(0, 1), '2026-12-10', '2026-12-11')).toBe(2);
    expect(
      peakReservedUnits(
        [
          { startDate: '2026-12-10', endDate: '2026-12-11', quantity: 2 },
          { startDate: '2026-12-13', endDate: '2026-12-14', quantity: 1 },
        ],
        '2026-12-10',
        '2026-12-14',
      ),
    ).toBe(2);
  });

  it('treats the end date as booked (a return day is not free)', () => {
    expect(peakReservedUnits(reservations, '2026-12-14', '2026-12-14')).toBe(1);
    expect(peakReservedUnits(reservations, '2026-12-15', '2026-12-19')).toBe(0);
  });

  it('computes available units and never goes below zero', () => {
    expect(availableUnits(4, reservations, '2026-12-11', '2026-12-13')).toBe(1);
    expect(availableUnits(2, reservations, '2026-12-20', '2026-12-20')).toBe(0);
    expect(availableUnits(5, [], '2026-12-01', '2026-12-31')).toBe(5);
  });
});
