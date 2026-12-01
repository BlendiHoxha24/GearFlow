import { defaultFrom, MAX_RANGE_DAYS, monthsInRange, resolveRange, startOfDayInZone } from './dashboard-range.js';

describe('startOfDayInZone', () => {
  it('returns UTC midnight for UTC', () => {
    expect(startOfDayInZone('2026-06-15', 'UTC').toISOString()).toBe('2026-06-15T00:00:00.000Z');
  });

  it('accounts for winter and summer time in Europe/Berlin', () => {
    expect(startOfDayInZone('2026-01-15', 'Europe/Berlin').toISOString()).toBe('2026-01-14T23:00:00.000Z');
    expect(startOfDayInZone('2026-07-15', 'Europe/Berlin').toISOString()).toBe('2026-07-14T22:00:00.000Z');
  });

  it('handles the day DST starts and zones west of UTC', () => {
    // Clocks jump at 02:00 local on 29 March 2026; midnight is still +01:00.
    expect(startOfDayInZone('2026-03-29', 'Europe/Berlin').toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(startOfDayInZone('2026-12-01', 'America/New_York').toISOString()).toBe('2026-12-01T05:00:00.000Z');
  });
});

describe('resolveRange', () => {
  const today = '2026-12-02';

  it('defaults to the current month and the 11 before it', () => {
    expect(defaultFrom(today)).toBe('2026-01-01');
    expect(resolveRange({}, today, 'UTC')).toMatchObject({ from: '2026-01-01', to: today });
  });

  it('uses an exclusive end at the start of the day after "to"', () => {
    const range = resolveRange({ from: '2026-03-01', to: '2026-03-31' }, today, 'Europe/Berlin');
    expect(range).toMatchObject({
      start: new Date('2026-02-28T23:00:00.000Z'),
      end: new Date('2026-03-31T22:00:00.000Z'), // 1 April 00:00 CEST
    });
  });

  it('rejects reversed and over-long ranges', () => {
    expect(resolveRange({ from: '2026-05-01', to: '2026-04-01' }, today, 'UTC')).toEqual({
      field: 'from',
      message: 'The start date must be on or before the end date',
    });
    expect(resolveRange({ from: '2015-01-01', to: '2026-01-01' }, today, 'UTC')).toEqual({
      field: 'from',
      message: `The date range can span at most ${MAX_RANGE_DAYS} days`,
    });
  });
});

describe('monthsInRange', () => {
  it('lists every month touched by the range, across years', () => {
    expect(monthsInRange('2026-11-15', '2027-02-03')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthsInRange('2026-05-01', '2026-05-31')).toEqual(['2026-05']);
  });
});
