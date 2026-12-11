import { BOOKING_STATUSES, STATUS_LABELS } from '../status'
import type { BookingStatus } from '../types'

/** Segmented status filter ("All" plus each status). Scrolls horizontally on small screens. */
export function StatusTabs({
  value,
  onChange,
}: {
  value?: BookingStatus
  onChange: (status: BookingStatus | undefined) => void
}) {
  const options: Array<{ value?: BookingStatus; label: string }> = [
    { label: 'All' },
    ...BOOKING_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
  ]

  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div role="tablist" aria-label="Filter by status" className="inline-flex gap-1 rounded-xl bg-navy-900/[0.04] p-1">
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.label}
              type="button"
              role="tab"
              aria-selected={selected}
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
