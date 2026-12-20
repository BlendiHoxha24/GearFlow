import { Link, useParams } from 'react-router'
import { BookingLoader } from '../../bookings/components/BookingLoader'
import { BookingStatusBadge } from '../../bookings/components/BookingStatusBadge'
import { ProductImage } from '../../catalog/components/ProductImage'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { formatDay } from '../../lib/dates'
import { formatPrice } from '../../lib/format'

export function BookingConfirmationPage() {
  const { id = '' } = useParams()

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-2xl px-6 py-14">
          <BookingLoader id={id} backTo="/bookings" pageTitle>
            {(booking) => (
              <div>
                <div className="text-center">
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
                    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <h1 className="mt-6 text-3xl font-semibold tracking-tight text-navy-900">
                    Booking request received
                  </h1>
                  <p className="mx-auto mt-3 max-w-md text-navy-500">
                    Your units are reserved while the rental team reviews your request. You can follow
                    its status in your bookings.
                  </p>
                </div>

                <section className="mt-10 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04),0_8px_24px_-12px_rgba(11,26,44,0.12)]">
                  <div className="flex items-center gap-4 border-b border-navy-50 p-5">
                    <ProductImage
                      image={booking.product.images[0]}
                      alt={booking.product.name}
                      className="size-16 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-navy-900">{booking.product.name}</p>
                      <p className="font-mono text-xs text-navy-500">{booking.reference}</p>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </div>
                  <dl className="divide-y divide-navy-50 text-sm">
                    {(
                      [
                        ['Pick-up', formatDay(booking.startDate)],
                        ['Return', formatDay(booking.endDate)],
                        ['Duration', `${booking.days} ${booking.days === 1 ? 'day' : 'days'}`],
                        ['Quantity', String(booking.quantity)],
                        ['Daily rate', formatPrice(booking.dailyRate, booking.currency)],
                        ['Refundable deposit', formatPrice(booking.depositAmount, booking.currency)],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4 px-5 py-3">
                        <dt className="text-navy-500">{label}</dt>
                        <dd className="text-right font-medium text-navy-900">{value}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between gap-4 bg-sand-50 px-5 py-4 text-base">
                      <dt className="font-semibold text-navy-900">Rental total</dt>
                      <dd className="font-semibold text-navy-900 tabular-nums">
                        {formatPrice(booking.totalAmount, booking.currency)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link
                    to={`/bookings/${booking.id}`}
                    className="inline-flex items-center justify-center rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-navy-800"
                  >
                    View booking
                  </Link>
                  <Link
                    to="/equipment"
                    className="inline-flex items-center justify-center rounded-xl border border-navy-200 bg-white px-5 py-3 text-sm font-semibold text-navy-800 transition hover:bg-sand-100"
                  >
                    Browse more equipment
                  </Link>
                </div>
              </div>
            )}
          </BookingLoader>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
