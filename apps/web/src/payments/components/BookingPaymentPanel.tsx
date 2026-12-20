import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { Skeleton } from '../../components/ui/States'
import type { Booking } from '../../bookings/types'
import { formatDateTime } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { PaymentStatusBadge, TestPaymentBadge } from './PaymentStatusBadge'
import { TestPaymentOption } from './TestPaymentOption'

// The PayPal SDK wrapper is only downloaded when a booking can actually be paid.
const PayPalCheckout = lazy(() => import('./PayPalCheckout').then((m) => ({ default: m.PayPalCheckout })))

/** Payment section on the booking details page (customer and admin views). */
export function BookingPaymentPanel({
  booking,
  admin = false,
  onPaymentChange,
}: {
  booking: Booking
  admin?: boolean
  onPaymentChange: () => void
}) {
  const completed = booking.payments.find((p) => p.status === 'COMPLETED')
  const refundNeeded = booking.status === 'CANCELLED' && booking.paymentStatus === 'PAID'

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-navy-900">Payment</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {booking.paidWithTestPayment && <TestPaymentBadge />}
          <PaymentStatusBadge status={booking.paymentStatus} />
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {refundNeeded && admin && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {completed?.provider === 'DEMO'
              ? 'This booking was cancelled after a test payment. No real money was taken, so there is nothing to refund.'
              : `This booking was cancelled after payment. Issue the refund in the PayPal Sandbox dashboard (capture ${completed?.providerCaptureId}).`}
          </p>
        )}

        {completed && !admin && (
          <p className="text-sm text-navy-600">
            {completed.provider === 'DEMO' ? 'Test payment of ' : 'Paid '}
            {formatPrice(completed.amount, completed.currency)}
            {completed.paidAt ? ` on ${formatDateTime(completed.paidAt)}` : ''}.{' '}
            <Link to={`/payments/${completed.id}`} className="font-medium text-forest-700 hover:text-forest-600">
              View receipt
            </Link>
          </p>
        )}

        {!admin && booking.permissions.pay && (
          <Suspense fallback={<Skeleton className="h-12 rounded-xl" />}>
            <PayPalCheckout booking={booking} onPaymentChange={onPaymentChange} />
          </Suspense>
        )}

        {!admin && booking.permissions.pay && (
          <TestPaymentOption booking={booking} onPaymentChange={onPaymentChange} />
        )}

        {!admin && !completed && !booking.permissions.pay && (
          <p className="text-sm text-navy-500">
            {booking.status === 'CANCELLED'
              ? 'This booking was cancelled, so no payment is needed.'
              : booking.order
                ? 'You pay for this booking on delivery, together with the rest of the order.'
                : 'This booking can no longer be paid online.'}
          </p>
        )}

        {admin && (
          booking.payments.length === 0 ? (
            <p className="text-sm text-navy-500">No payment attempts yet.</p>
          ) : (
            <ul className="divide-y divide-navy-50 rounded-xl border border-navy-100">
              {booking.payments.map((payment) => (
                <li key={payment.id} className="space-y-1 p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-navy-900 tabular-nums">
                      {formatPrice(payment.amount, payment.currency)}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {payment.provider === 'DEMO' && <TestPaymentBadge />}
                      <PaymentStatusBadge status={payment.status} />
                    </div>
                  </div>
                  <p className="text-xs text-navy-500">
                    {payment.paidAt ? `Paid ${formatDateTime(payment.paidAt)}` : `Started ${formatDateTime(payment.createdAt)}`}
                  </p>
                  {payment.providerOrderId && (
                    <p className="font-mono text-xs break-all text-navy-500">Order {payment.providerOrderId}</p>
                  )}
                  {payment.providerCaptureId && (
                    <p className="font-mono text-xs break-all text-navy-500">Capture {payment.providerCaptureId}</p>
                  )}
                  {payment.failureReason && payment.status !== 'COMPLETED' && (
                    <p className="text-xs text-navy-500">{payment.failureReason}</p>
                  )}
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </section>
  )
}
