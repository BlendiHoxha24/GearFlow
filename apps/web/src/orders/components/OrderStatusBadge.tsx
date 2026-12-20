import { SegmentedFilter } from '../../components/ui/SegmentedFilter'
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

const filterOptions = ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABELS[status] }))

/** Order status filter. */
export function OrderStatusTabs({
  value,
  onChange,
}: {
  value?: OrderStatus
  onChange: (status: OrderStatus | undefined) => void
}) {
  return <SegmentedFilter label="Filter by status" options={filterOptions} value={value} onChange={onChange} />
}
