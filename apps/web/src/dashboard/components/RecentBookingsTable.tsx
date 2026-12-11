import { Link } from 'react-router'
import { BookingStatusBadge } from '../../bookings/components/BookingStatusBadge'
import { formatDayRange } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { PaymentStatusBadge, TestPaymentBadge } from '../../payments/components/PaymentStatusBadge'
import type { RecentBooking } from '../types'

export function RecentBookingsTable({ items }: { items: RecentBooking[] }) {
  return (
    <div className="relative -mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-y border-navy-100 bg-sand-50 text-xs font-medium tracking-wide text-navy-500 uppercase">
          <tr>
            <th scope="col" className="px-5 py-2.5 sm:px-6">Booking</th>
            <th scope="col" className="px-3 py-2.5">Customer</th>
            <th scope="col" className="px-3 py-2.5">Equipment</th>
            <th scope="col" className="px-3 py-2.5">Rental</th>
            <th scope="col" className="px-3 py-2.5 text-right">Total</th>
            <th scope="col" className="px-5 py-2.5 sm:px-6">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">
          {items.map((booking) => (
            <tr key={booking.id} className="transition hover:bg-sand-50/70">
              <td className="px-5 py-3 sm:px-6">
                <Link
                  to={`/admin/bookings/${booking.id}`}
                  className="font-mono text-xs font-medium whitespace-nowrap text-navy-900 hover:text-forest-700"
                >
                  {booking.reference}
                </Link>
              </td>
              <td className="px-3 py-3">
                <p className="font-medium text-navy-900">
                  {booking.customer.firstName} {booking.customer.lastName}
                </p>
                <p className="text-xs text-navy-500">{booking.customer.email}</p>
              </td>
              <td className="max-w-48 truncate px-3 py-3 text-navy-700">{booking.product.name}</td>
              <td className="px-3 py-3 whitespace-nowrap text-navy-600">
                {formatDayRange(booking.startDate, booking.endDate)}
              </td>
              <td className="px-3 py-3 text-right font-medium text-navy-900 tabular-nums">
                {formatPrice(booking.totalAmount, booking.currency)}
              </td>
              <td className="px-5 py-3 sm:px-6">
                <div className="flex flex-wrap gap-1">
                  <BookingStatusBadge status={booking.status} />
                  {booking.paymentStatus === 'PAID' && <PaymentStatusBadge status="PAID" />}
                  {booking.paidWithTestPayment && <TestPaymentBadge />}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
