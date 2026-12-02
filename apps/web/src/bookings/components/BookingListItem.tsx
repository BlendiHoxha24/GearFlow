import { Link } from 'react-router'
import { ProductImage } from '../../catalog/components/ProductImage'
import { formatDayRange } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import type { Booking } from '../types'
import { PaymentStatusBadge, TestPaymentBadge } from '../../payments/components/PaymentStatusBadge'
import { BookingStatusBadge } from './BookingStatusBadge'

export function BookingListItem({ booking }: { booking: Booking }) {
  return (
    <Link
      to={`/bookings/${booking.id}`}
      className="flex flex-col gap-4 rounded-2xl border border-navy-100 bg-white p-4 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 hover:shadow-[0_12px_30px_-20px_rgba(11,26,44,0.35)] focus-visible:outline-2 focus-visible:outline-forest-500 sm:flex-row sm:items-center"
    >
      <ProductImage
        image={booking.product.images[0]}
        alt={booking.product.name}
        className="aspect-[4/3] w-full shrink-0 rounded-xl sm:size-20 sm:aspect-auto"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold text-navy-900">{booking.product.name}</p>
          <BookingStatusBadge status={booking.status} />
          {booking.paymentStatus === 'PAID' && <PaymentStatusBadge status="PAID" />}
          {booking.paidWithTestPayment && <TestPaymentBadge />}
        </div>
        <p className="mt-1 text-sm text-navy-600">
          {formatDayRange(booking.startDate, booking.endDate)} · {booking.days}{' '}
          {booking.days === 1 ? 'day' : 'days'} · {booking.quantity}{' '}
          {booking.quantity === 1 ? 'unit' : 'units'}
        </p>
        <p className="mt-0.5 font-mono text-xs text-navy-400">{booking.reference}</p>
      </div>
      <div className="text-left sm:text-right">
        <p className="font-semibold text-navy-900 tabular-nums">
          {formatPrice(booking.totalAmount, booking.currency)}
        </p>
        <p className="text-xs text-navy-500">rental total</p>
      </div>
    </Link>
  )
}
