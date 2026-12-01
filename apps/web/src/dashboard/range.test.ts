import { toRevenuePoints, toStatusRows } from './chart-data'
import { monthLabel, presetRange, rangeFromParams, rangeToParams } from './range'

const today = '2026-12-02'

describe('date range presets', () => {
  it.each([
    ['last30', '2026-11-03'],
    ['last90', '2026-09-04'],
    ['12m', '2026-01-01'],
    ['ytd', '2026-01-01'],
  ] as const)('%s starts on %s and ends today', (preset, from) => {
    expect(presetRange(preset, today)).toEqual({ preset, from, to: today })
  })

  it('reads presets and custom ranges from the URL', () => {
    expect(rangeFromParams(new URLSearchParams('range=last30'), today).preset).toBe('last30')
    expect(rangeFromParams(new URLSearchParams('from=2026-03-01&to=2026-03-31'), today)).toEqual({
      preset: 'custom',
      from: '2026-03-01',
      to: '2026-03-31',
    })
  })

  it.each(['range=forever', 'from=2026-04-01&to=2026-03-01', 'from=2026-02-30&to=2026-03-01', 'from=2010-01-01&to=2026-01-01'])(
    'falls back to the last 12 months for invalid params (%s)',
    (query) => {
      expect(rangeFromParams(new URLSearchParams(query), today)).toEqual({ preset: '12m', from: '2026-01-01', to: today })
    },
  )

  it('writes compact URLs', () => {
    expect(rangeToParams({ preset: '12m' }).toString()).toBe('')
    expect(rangeToParams({ preset: 'ytd' }).toString()).toBe('range=ytd')
    expect(rangeToParams({ preset: 'custom', from: '2026-03-01', to: '2026-03-31' }).toString()).toBe(
      'from=2026-03-01&to=2026-03-31',
    )
  })

  it('labels months with a year only when needed', () => {
    expect(monthLabel('2026-03', false)).toMatch(/Mar/)
    expect(monthLabel('2026-03', true)).toMatch(/Mar.*26/)
  })
})

describe('chart data', () => {
  const range = { from: '2025-12-01', to: '2026-01-31', timeZone: 'UTC' }

  it('converts revenue months into points, keeping exact strings for display', () => {
    const points = toRevenuePoints({
      range,
      currency: 'EUR',
      total: '150.10',
      months: [
        { month: '2025-12', revenue: '100.10', payments: 2 },
        { month: '2026-01', revenue: '50.00', payments: 1 },
      ],
    })
    expect(points.map((p) => [p.revenue, p.revenueText, p.payments])).toEqual([
      [100.1, '100.10', 2],
      [50, '50.00', 1],
    ])
    expect(points[0].label).toMatch(/25/) // spans two years
  })

  it('computes status shares without dividing by zero', () => {
    const rows = toStatusRows({
      range,
      total: 4,
      byStatus: [
        { status: 'PENDING', count: 1 },
        { status: 'CONFIRMED', count: 3 },
        { status: 'ACTIVE', count: 0 },
        { status: 'COMPLETED', count: 0 },
        { status: 'CANCELLED', count: 0 },
      ],
      recent: { items: [], meta: { page: 1, pageSize: 8, total: 4, totalPages: 1 } },
    })
    expect(rows.map((r) => [r.label, r.share])).toEqual([
      ['Pending', 0.25],
      ['Confirmed', 0.75],
      ['In progress', 0],
      ['Completed', 0],
      ['Cancelled', 0],
    ])
  })
})
