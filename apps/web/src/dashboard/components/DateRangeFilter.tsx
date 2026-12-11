import { useState, type FormEvent } from 'react'
import { localToday } from '../../bookings/estimate'
import { formatDay } from '../../lib/dates'
import { MAX_RANGE_DAYS, RANGE_PRESETS, type RangePreset, type ResolvedRange } from '../range'

/**
 * Date-range control: presets first (one click), custom range second.
 * Sits in one row above the dashboard and scopes every widget below it.
 */
export function DateRangeFilter({
  value,
  timeZone,
  onChange,
}: {
  value: ResolvedRange
  timeZone?: string
  onChange: (range: { preset: RangePreset; from?: string; to?: string }) => void
}) {
  const [customOpen, setCustomOpen] = useState(value.preset === 'custom')
  const [from, setFrom] = useState(value.from)
  const [to, setTo] = useState(value.to)
  const [error, setError] = useState<string>()

  function applyCustom(event: FormEvent) {
    event.preventDefault()
    if (!from || !to) return setError('Choose both dates')
    if (from > to) return setError('The start date must be on or before the end date')
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
    if (days > MAX_RANGE_DAYS) return setError(`Choose at most ${MAX_RANGE_DAYS} days`)
    setError(undefined)
    onChange({ preset: 'custom', from, to })
  }

  const pill =
    'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-forest-500'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative -mx-1 max-w-full min-w-0 overflow-x-auto px-1">
          <div role="radiogroup" aria-label="Date range" className="inline-flex gap-1 rounded-xl bg-navy-900/[0.05] p-1">
            {RANGE_PRESETS.map((preset) => {
              const selected = value.preset === preset.value
              return (
                <button
                  key={preset.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setCustomOpen(false)
                    onChange({ preset: preset.value })
                  }}
                  className={`${pill} ${selected ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-900'}`}
                >
                  {preset.label}
                </button>
              )
            })}
            <button
              type="button"
              role="radio"
              aria-checked={value.preset === 'custom'}
              onClick={() => setCustomOpen((open) => !open)}
              className={`${pill} ${
                value.preset === 'custom' ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-900'
              }`}
            >
              Custom
            </button>
          </div>
        </div>
        <p className="text-sm text-navy-500">
          {formatDay(value.from)} – {formatDay(value.to)}
          {timeZone ? <span className="text-navy-400"> · {timeZone}</span> : null}
        </p>
      </div>

      {customOpen && (
        <form onSubmit={applyCustom} noValidate className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-navy-600">
            From
            <input
              type="date"
              value={from}
              max={to || localToday()}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 block h-10 rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900 outline-none focus:border-forest-500 focus:ring-4 focus:ring-forest-100"
            />
          </label>
          <label className="text-xs font-medium text-navy-600">
            To
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 block h-10 rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900 outline-none focus:border-forest-500 focus:ring-4 focus:ring-forest-100"
            />
          </label>
          <button
            type="submit"
            className="h-10 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-sand-50 transition hover:bg-navy-800"
          >
            Apply
          </button>
          {error && (
            <p role="alert" className="w-full text-xs font-medium text-red-600">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  )
}
