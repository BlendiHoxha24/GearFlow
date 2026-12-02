import { Link } from 'react-router'
import { formatDateTime, formatDay } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import type { Payment } from '../types'
import { PaymentStatusBadge, TEST_PAYMENT_LABEL, TestPaymentBadge } from './PaymentStatusBadge'

const STATUS_TEXT: Record<Payment['status'], string> = {
  COMPLETED: 'Payment received. Thank you!',
  PENDING: 'PayPal is still processing this payment.',
  FAILED: 'This payment failed. No money was taken.',
  CANCELLED: 'This payment was cancelled. No money was taken.',
  REFUNDED: 'This payment was refunded.',
}

export function PaymentReceipt({ payment }: { payment: Payment }) {
  const test = payment.provider === 'DEMO'
  const rows: Array<[string, string]> = [
    ['Booking', payment.booking.reference],
    ['Equipment', payment.booking.product.name],
    ['Rental period', `${formatDay(payment.booking.startDate)} – ${formatDay(payment.booking.endDate)}`],
    ['Method', test ? 'Test payment (simulated, no PayPal)' : 'PayPal (Sandbox)'],
    ...(payment.paidAt ? [['Paid on', formatDateTime(payment.paidAt)] as [string, string]] : []),
    ...(payment.providerCaptureId ? [['Transaction ID', payment.providerCaptureId] as [string, string]] : []),
    ...(payment.providerOrderId ? [['PayPal order', payment.providerOrderId] as [string, string]] : []),
  ]

  return (
    <section className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04),0_8px_24px_-12px_rgba(11,26,44,0.12)]">
      <div className="flex items-start justify-between gap-4 border-b border-navy-50 p-6">
        <div>
          <p className="text-sm text-navy-500">Amount</p>
          <p className="mt-1 text-3xl font-semibold text-navy-900 tabular-nums">
            {formatPrice(payment.amount, payment.currency)}
          </p>
          <p className="mt-2 text-sm text-navy-600">
            {test && payment.status === 'COMPLETED'
              ? 'Test payment recorded. No real money was charged.'
              : STATUS_TEXT[payment.status]}
          </p>
          {payment.failureReason && payment.status !== 'COMPLETED' && (
            <p className="mt-1 text-xs text-navy-500">{payment.failureReason}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <PaymentStatusBadge status={payment.status} />
          {test && <TestPaymentBadge />}
        </div>
      </div>
      {test && (
        <p role="note" className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm text-amber-900">
          <strong className="font-bold">{TEST_PAYMENT_LABEL}.</strong> This payment was simulated in
          development mode. PayPal was not contacted and nothing was charged.
        </p>
      )}
      <dl className="divide-y divide-navy-50 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-6 py-3">
            <dt className="text-navy-500">{label}</dt>
            <dd className="text-right font-medium break-all text-navy-900">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-navy-50 bg-sand-50 px-6 py-4">
        <Link
          to={`/bookings/${payment.booking.id}`}
          className="text-sm font-semibold text-forest-700 hover:text-forest-600"
        >
          View booking →
        </Link>
      </div>
    </section>
  )
}
