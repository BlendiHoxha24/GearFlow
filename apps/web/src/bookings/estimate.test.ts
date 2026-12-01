import {
  addDays,
  estimateBooking,
  isValidDateOnly,
  localToday,
  rentalDays,
  toCents,
  validatePeriod,
} from './estimate'

describe('booking estimate', () => {
  it('counts both the first and last day', () => {
    expect(rentalDays('2026-12-10', '2026-12-10')).toBe(1)
    expect(rentalDays('2026-12-10', '2026-12-16')).toBe(7)
    expect(rentalDays('2026-12-30', '2027-01-02')).toBe(4)
  })

  it('converts amounts to integer cents exactly', () => {
    expect(toCents('25.50')).toBe(2550)
    expect(toCents('0.1')).toBe(10)
    expect(toCents('19')).toBe(1900)
  })

  it('calculates rate × days × quantity and the deposit', () => {
    expect(
      estimateBooking({
        dailyRate: '19.99',
        depositAmount: '150.00',
        quantity: 3,
        startDate: '2026-12-10',
        endDate: '2026-12-16',
      }),
    ).toEqual({ days: 7, rentalTotal: '419.79', depositTotal: '450.00' })
  })

  it('formats local today as YYYY-MM-DD', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(isValidDateOnly('2026-02-30')).toBe(false)
  })
})

describe('validatePeriod', () => {
  const today = '2026-12-02'

  it('requires both dates in order', () => {
    expect(validatePeriod('', '', today)).toEqual({ startDate: 'Choose a start date' })
    expect(validatePeriod('2026-12-05', '', today)).toEqual({ endDate: 'Choose an end date' })
    expect(validatePeriod('2026-12-05', '2026-12-04', today)).toEqual({
      endDate: 'The end date must be on or after the start date',
    })
  })

  it('rejects past dates and over-long rentals', () => {
    expect(validatePeriod('2026-12-01', '2026-12-03', today).startDate).toMatch(/past/)
    expect(validatePeriod('2026-12-10', addDays('2026-12-10', 90), today).endDate).toMatch(/90 days/)
    expect(validatePeriod(addDays(today, 366), addDays(today, 367), today).startDate).toMatch(/365/)
  })

  it('accepts a valid period starting today', () => {
    expect(validatePeriod(today, today, today)).toEqual({})
  })
})
