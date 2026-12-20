import { useState } from 'react'
import { Link } from 'react-router'
import { ProductImage } from '../../catalog/components/ProductImage'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ApiError } from '../../lib/api'
import { BookingPaymentPanel } from '../../payments/components/BookingPaymentPanel'
import { formatDateTime, formatDay } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { cancelBooking, changeBookingStatus } from '../bookings-api'
import { STATUS_DESCRIPTIONS, STATUS_LABELS, TRANSITION_LABELS } from '../status'
import type { Booking, BookingStatus } from '../types'
import { BookingStatusBadge } from './BookingStatusBadge'

interface BookingDetailsViewProps {
  booking: Booking
  /** Admin view shows customer details and status actions. */
  admin?: boolean
  onChange: (booking: Booking) => void
  /** Reloads the booking from the API (e.g. after a payment). */
  onReload?: () => void
}

export function BookingDetailsView({ booking, admin = false, onChange, onReload }: BookingDetailsViewProps) {
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [busy, setBusy] = useState<'cancel' | BookingStatus>()
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()

  async function run(action: 'cancel' | BookingStatus) {
    setBusy(action)
    setError(undefined)
    setNotice(undefined)
    try {
      const updated =
        action === 'cancel' ? await cancelBooking(booking.id) : await changeBookingStatus(booking.id, action)
      onChange(updated)
      setConfirmCancel(false)
      setNotice(`Booking ${STATUS_LABELS[updated.status].toLowerCase()}.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(undefined)
    }
  }

  const productLink = admin ? `/admin/products/${booking.product.id}/edit` : `/equipment/${booking.product.id}`
  const subtitle = [booking.product.brand, booking.product.model].filter(Boolean).join(' · ')

  const timeline: Array<[string, string]> = [
    ['Requested', formatDateTime(booking.createdAt)],
    ...(booking.confirmedAt ? [['Confirmed', formatDateTime(booking.confirmedAt)] as [string, string]] : []),
    ...(booking.cancelledAt ? [['Cancelled', formatDateTime(booking.cancelledAt)] as [string, string]] : []),
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        {notice && <Alert tone="success">{notice}</Alert>}
        {error && !confirmCancel && <Alert>{error}</Alert>}

        <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-navy-500">{booking.reference}</p>
              <p className="mt-1 text-sm text-navy-600">{STATUS_DESCRIPTIONS[booking.status]}</p>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>

          <Link
            to={productLink}
            className="mt-6 flex items-center gap-4 rounded-xl border border-navy-100 p-3 transition hover:border-navy-200 hover:bg-sand-50"
          >
            <ProductImage image={booking.product.images[0]} alt={booking.product.name} className="size-16 shrink-0 rounded-lg" />
            <div className="min-w-0">
              {subtitle && <p className="truncate text-xs font-medium tracking-wide text-forest-700 uppercase">{subtitle}</p>}
              <p className="truncate font-semibold text-navy-900">{booking.product.name}</p>
            </div>
          </Link>

          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <Detail label="Pick-up" value={formatDay(booking.startDate)} />
            <Detail label="Return" value={formatDay(booking.endDate)} />
            <Detail
              label="Duration"
              value={`${booking.days} ${booking.days === 1 ? 'day' : 'days'} · ${booking.quantity} ${
                booking.quantity === 1 ? 'unit' : 'units'
              }`}
            />
          </dl>

          {booking.order && (
            <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              This booking is part of home delivery order{' '}
              <Link
                to={admin ? `/admin/orders/${booking.order.id}` : `/orders/${booking.order.id}`}
                className="font-mono font-semibold underline underline-offset-2"
              >
                {booking.order.reference}
              </Link>
              . It is confirmed, cancelled and paid through the order.
            </div>
          )}

          {booking.notes && (
            <div className="mt-6 rounded-xl bg-sand-100 p-4">
              <p className="text-xs font-medium text-navy-500">Notes</p>
              <p className="mt-1 text-sm whitespace-pre-line text-navy-800">{booking.notes}</p>
            </div>
          )}
        </section>

        {admin && (
          <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
            <h2 className="font-semibold text-navy-900">Customer</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Detail label="Name" value={`${booking.customer.firstName} ${booking.customer.lastName}`} />
              <Detail label="Email" value={booking.customer.email} />
            </dl>
          </section>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
          <h2 className="font-semibold text-navy-900">Price</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-navy-600">
              <dt>
                {formatPrice(booking.dailyRate, booking.currency)} × {booking.days}
                {booking.quantity > 1 ? ` × ${booking.quantity}` : ''}
              </dt>
              <dd className="tabular-nums">{formatPrice(booking.totalAmount, booking.currency)}</dd>
            </div>
            <div className="flex justify-between text-navy-600">
              <dt>Refundable deposit</dt>
              <dd className="tabular-nums">{formatPrice(booking.depositAmount, booking.currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-navy-100 pt-3 text-base font-semibold text-navy-900">
              <dt>Rental total</dt>
              <dd className="tabular-nums">{formatPrice(booking.totalAmount, booking.currency)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-navy-400">The daily rate is fixed when you book.</p>
        </section>

        <BookingPaymentPanel booking={booking} admin={admin} onPaymentChange={() => onReload?.()} />

        <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
          <h2 className="font-semibold text-navy-900">Timeline</h2>
          <ol className="mt-4 space-y-3">
            {timeline.map(([label, value]) => (
              <li key={label} className="flex justify-between gap-3 text-sm">
                <span className="text-navy-600">{label}</span>
                <span className="text-right text-navy-900">{value}</span>
              </li>
            ))}
          </ol>
        </section>

        {(booking.permissions.cancel || booking.permissions.transitions.length > 0) && (
          <section className="flex flex-col gap-3">
            {admin &&
              booking.permissions.transitions.map((status) => (
                <Button
                  key={status}
                  onClick={() => void run(status)}
                  loading={busy === status}
                  disabled={busy !== undefined}
                >
                  {TRANSITION_LABELS[status] ?? STATUS_LABELS[status]}
                </Button>
              ))}
            {booking.permissions.cancel && (
              <Button
                variant="secondary"
                onClick={() => {
                  setError(undefined)
                  setConfirmCancel(true)
                }}
                disabled={busy !== undefined}
                className="text-red-700"
              >
                Cancel booking
              </Button>
            )}
          </section>
        )}
        {!admin && !booking.permissions.cancel && ['PENDING', 'CONFIRMED'].includes(booking.status) && (
          <p className="text-xs text-navy-500">
            {booking.paymentStatus === 'PAID'
              ? 'Paid bookings can’t be cancelled online. Please contact us to arrange a refund.'
              : 'The rental has started, so this booking can no longer be cancelled online.'}
          </p>
        )}
      </aside>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this booking?"
        description={
          <>
            {admin ? `${booking.customer.firstName} ${booking.customer.lastName}’s` : 'Your'} reservation for <strong className="font-semibold text-navy-900">{booking.product.name}</strong>{' '}
            ({formatDay(booking.startDate)} – {formatDay(booking.endDate)}) will be released. This can’t be undone.
          </>
        }
        confirmLabel="Cancel booking"
        dismissLabel="Keep booking"
        busy={busy === 'cancel'}
        error={confirmCancel ? error : undefined}
        onConfirm={() => void run('cancel')}
        onClose={() => setConfirmCancel(false)}
      />
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-navy-500">{label}</dt>
      <dd className="mt-1 text-sm font-medium break-words text-navy-900">{value}</dd>
    </div>
  )
}
