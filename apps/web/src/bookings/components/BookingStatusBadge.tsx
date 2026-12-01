import { STATUS_LABELS } from '../status'
import type { BookingStatus } from '../types'

const tones: Record<BookingStatus, { badge: string; dot: string }> = {
  PENDING: { badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  CONFIRMED: { badge: 'bg-forest-50 text-forest-800 ring-forest-200', dot: 'bg-forest-500' },
  ACTIVE: { badge: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  COMPLETED: { badge: 'bg-navy-50 text-navy-700 ring-navy-200', dot: 'bg-navy-400' },
  CANCELLED: { badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-400' },
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const tone = tones[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${tone.badge}`}
    >
      <span className={`size-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}
