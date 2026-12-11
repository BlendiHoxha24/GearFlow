import { ORDER_STATUS_LABELS, ORDER_STATUSES } from '../status'
import type { OrderStatus } from '../types'

const tones: Record<OrderStatus, { badge: string; dot: string }> = {
  PENDING: { badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  CONFIRMED: { badge: 'bg-forest-50 text-forest-800 ring-forest-200', dot: 'bg-forest-500' },
  PREPARING: { badge: 'bg-violet-50 text-violet-800 ring-violet-200', dot: 'bg-violet-500' },
  SHIPPED: { badge: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  DELIVERED: { badge: 'bg-navy-50 text-navy-700 ring-navy-200', dot: 'bg-navy-400' },
  CANCELLED: { badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-400' },
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = tones[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${tone.badge}`}
    >
      <span className={`size-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}

/** Segmented status filter ("All" plus each status). Scrolls horizontally on small screens. */
export function OrderStatusTabs({
  value,
  onChange,
}: {
  value?: OrderStatus
  onChange: (status: OrderStatus | undefined) => void
}) {
  const options: Array<{ value?: OrderStatus; label: string }> = [
    { label: 'All' },
    ...ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABELS[status] })),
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
