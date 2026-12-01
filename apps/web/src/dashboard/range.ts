import { addDays, isValidDateOnly, localToday, rentalDays } from '../bookings/estimate'

export type RangePreset = 'last30' | 'last90' | '12m' | 'ytd' | 'custom'

export const RANGE_PRESETS: Array<{ value: Exclude<RangePreset, 'custom'>; label: string }> = [
  { value: 'last30', label: 'Last 30 days' },
  { value: 'last90', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'ytd', label: 'Year to date' },
]

export const DEFAULT_PRESET: RangePreset = '12m'
/** Mirrors the API limit. */
export const MAX_RANGE_DAYS = 1830

export interface ResolvedRange {
  preset: RangePreset
  from: string
  to: string
}

export function presetRange(preset: Exclude<RangePreset, 'custom'>, today: string): ResolvedRange {
  const [year, month] = today.split('-').map(Number)
  switch (preset) {
    case 'last30':
      return { preset, from: addDays(today, -29), to: today }
    case 'last90':
      return { preset, from: addDays(today, -89), to: today }
    case 'ytd':
      return { preset, from: `${year}-01-01`, to: today }
    case '12m': {
      const start = new Date(Date.UTC(year, month - 1 - 11, 1)).toISOString().slice(0, 10)
      return { preset, from: start, to: today }
    }
  }
}

/** Reads ?range=… or ?from=…&to=… from the URL; anything invalid falls back to the default. */
export function rangeFromParams(params: URLSearchParams, today: string = localToday()): ResolvedRange {
  const from = params.get('from')
  const to = params.get('to')
  if (from && to && isValidDateOnly(from) && isValidDateOnly(to) && from <= to && rentalDays(from, to) <= MAX_RANGE_DAYS) {
    return { preset: 'custom', from, to }
  }
  const preset = params.get('range')
  const known = RANGE_PRESETS.find((p) => p.value === preset)
  return presetRange(known?.value ?? (DEFAULT_PRESET as Exclude<RangePreset, 'custom'>), today)
}

/** URL params for a preset or custom range (page params are reset). */
export function rangeToParams(range: { preset: RangePreset; from?: string; to?: string }): URLSearchParams {
  if (range.preset === 'custom' && range.from && range.to) {
    return new URLSearchParams({ from: range.from, to: range.to })
  }
  return range.preset === DEFAULT_PRESET ? new URLSearchParams() : new URLSearchParams({ range: range.preset })
}

const MONTHS = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' })

/** "2026-03" → "Mar" (or "Mar 26" when the series spans more than one year). */
export function monthLabel(month: string, multiYear: boolean): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  return multiYear ? `${MONTHS.format(date)} ${month.slice(2, 4)}` : MONTHS.format(date)
}
