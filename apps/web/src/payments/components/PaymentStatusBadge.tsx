import type { BookingPaymentStatus } from '../../bookings/types'
import type { PaymentStatus } from '../types'

type AnyStatus = PaymentStatus | BookingPaymentStatus

const STYLES: Record<AnyStatus, { label: string; badge: string; dot: string }> = {
  COMPLETED: { label: 'Paid', badge: 'bg-forest-50 text-forest-800 ring-forest-200', dot: 'bg-forest-500' },
  PAID: { label: 'Paid', badge: 'bg-forest-50 text-forest-800 ring-forest-200', dot: 'bg-forest-500' },
  PENDING: { label: 'Payment pending', badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  UNPAID: { label: 'Unpaid', badge: 'bg-navy-50 text-navy-600 ring-navy-200', dot: 'bg-navy-300' },
  FAILED: { label: 'Failed', badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' },
  CANCELLED: { label: 'Cancelled', badge: 'bg-navy-50 text-navy-600 ring-navy-200', dot: 'bg-navy-300' },
  REFUNDED: { label: 'Refunded', badge: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
}

export function PaymentStatusBadge({ status }: { status: AnyStatus }) {
  const style = STYLES[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${style.badge}`}
    >
      <span className={`size-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {style.label}
    </span>
  )
}
