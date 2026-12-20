import { useState, type FormEvent } from 'react'
import { isValidMoneyInput } from '../query-params'

/** Min/max daily-rate filter, applied on submit. Follows `min` and `max` when they change. */
export function PriceFilter({
  min,
  max,
  onApply,
}: {
  min: string
  max: string
  onApply: (min: string, max: string) => void
}) {
  const [values, setValues] = useState({ min, max })
  const [error, setError] = useState<string>()
  const [applied, setApplied] = useState({ min, max })
  if (applied.min !== min || applied.max !== max) {
    setApplied({ min, max })
    setValues({ min, max })
    setError(undefined)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = { min: values.min.trim(), max: values.max.trim() }
    if (!isValidMoneyInput(next.min) || !isValidMoneyInput(next.max)) {
      setError('Enter amounts like 25 or 49.90')
      return
    }
    if (next.min && next.max && Number(next.min) > Number(next.max)) {
      setError('Minimum must not exceed maximum')
      return
    }
    setError(undefined)
    onApply(next.min, next.max)
  }

  const input =
    'h-10 w-24 min-w-0 flex-1 rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900 outline-none transition placeholder:text-navy-400 hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100 sm:flex-none'

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-1 sm:w-auto" noValidate>
      <div className="flex items-center gap-2">
        <input
          className={input}
          inputMode="decimal"
          aria-label="Minimum price per day"
          placeholder="Min €"
          value={values.min}
          onChange={(e) => setValues((v) => ({ ...v, min: e.target.value }))}
        />
        <span className="text-navy-300" aria-hidden="true">
          –
        </span>
        <input
          className={input}
          inputMode="decimal"
          aria-label="Maximum price per day"
          placeholder="Max €"
          value={values.max}
          onChange={(e) => setValues((v) => ({ ...v, max: e.target.value }))}
        />
        <button
          type="submit"
          className="h-10 rounded-xl border border-navy-200 bg-white px-3 text-sm font-medium text-navy-700 transition hover:border-navy-300 hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-forest-500"
        >
          Apply
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </form>
  )
}
