/** Row of toggle buttons that filters a list ("All" plus each option). Scrolls sideways on small screens. */
export function SegmentedFilter<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value?: T
  onChange: (value: T | undefined) => void
}) {
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div role="group" aria-label={label} className="inline-flex gap-1 rounded-xl bg-navy-900/[0.04] p-1">
        {[{ value: undefined, label: 'All' }, ...options].map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-forest-500 ${
                selected ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-500 hover:text-navy-900'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
