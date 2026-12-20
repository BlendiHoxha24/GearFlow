import { Link, useSearchParams } from 'react-router'
import { listBookings } from '../../bookings/bookings-api'
import { BookingStatusBadge } from '../../bookings/components/BookingStatusBadge'
import { PaymentStatusBadge, TestPaymentBadge } from '../../payments/components/PaymentStatusBadge'
import { StatusTabs } from '../../bookings/components/StatusTabs'
import { isBookingStatus } from '../../bookings/status'
import type { BookingQuery } from '../../bookings/types'
import { SearchInput } from '../../catalog/components/SearchInput'
import { updateQueryParams } from '../../catalog/query-params'
import { FilterSelect } from '../../components/ui/FormControls'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { useClampedPage } from '../../hooks/useClampedPage'
import { formatDateTime, formatDayRange } from '../../lib/dates'
import { formatPrice } from '../../lib/format'

const PAGE_SIZE = 20
const SORTS = [
  { value: 'newest', label: 'Newest requests' },
  { value: 'start_asc', label: 'Pick-up: soonest' },
  { value: 'start_desc', label: 'Pick-up: latest' },
  { value: 'oldest', label: 'Oldest requests' },
] as const

export function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const rawSort = searchParams.get('sort')
  const pageParam = Number(searchParams.get('page'))
  const query: BookingQuery = {
    status: isBookingStatus(rawStatus) ? rawStatus : undefined,
    q: searchParams.get('q')?.trim().slice(0, 100) || undefined,
    sort: SORTS.find((s) => s.value === rawSort)?.value ?? 'newest',
    page: Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1,
    pageSize: PAGE_SIZE,
  }
  const bookings = useApiQuery(JSON.stringify(query), (signal) => listBookings(query, signal))
  const update = (changes: Record<string, string | number | undefined>) =>
    setSearchParams(updateQueryParams(searchParams, changes), { preventScrollReset: !('page' in changes) })
  useClampedPage(bookings.data?.meta, (page) => update({ page }))

  return (
    <div>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Bookings</h1>
        <p className="mt-1 text-sm text-navy-500">
          {bookings.data ? `${bookings.data.meta.total} matching` : 'Review and manage rental requests'}
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <StatusTabs value={query.status} onChange={(status) => update({ status })} />
        <div className="flex flex-col gap-3 md:flex-row">
          <SearchInput
            value={query.q ?? ''}
            onSearch={(q) => update({ q })}
            placeholder="Search customer name, email or product"
            label="Search bookings"
            className="md:flex-1"
          />
          <FilterSelect
            label="Sort by"
            value={query.sort}
            onChange={(e) => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>

      <div className="mt-6">
        {bookings.error ? (
          <ErrorState message={bookings.error.message} onRetry={bookings.reload} />
        ) : !bookings.data ? (
          <div role="status" aria-label="Loading bookings" className="space-y-2 rounded-2xl border border-navy-100 bg-white p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : bookings.data.items.length === 0 ? (
          <EmptyState
            title="No bookings found"
            description={query.status || query.q ? 'Try another filter or search.' : 'New booking requests will appear here.'}
          />
        ) : (
          <div className={bookings.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={bookings.loading}>
            <div className="relative overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-navy-100 bg-sand-50 text-xs font-medium tracking-wide text-navy-500 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Booking</th>
                    <th scope="col" className="px-4 py-3">Customer</th>
                    <th scope="col" className="px-4 py-3">Product</th>
                    <th scope="col" className="px-4 py-3">Dates</th>
                    <th scope="col" className="px-4 py-3 text-right">Total</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {bookings.data.items.map((booking) => (
                    <tr key={booking.id} className="transition hover:bg-sand-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/bookings/${booking.id}`}
                          className="font-mono text-xs font-medium text-navy-900 hover:text-forest-700"
                        >
                          {booking.reference}
                        </Link>
                        <p className="text-xs text-navy-400">{formatDateTime(booking.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-navy-900">
                          {booking.customer.firstName} {booking.customer.lastName}
                        </p>
                        <p className="text-xs text-navy-500">{booking.customer.email}</p>
                      </td>
                      <td className="max-w-56 px-4 py-3">
                        <p className="truncate text-navy-800">{booking.product.name}</p>
                        <p className="text-xs text-navy-500">
                          {booking.quantity} {booking.quantity === 1 ? 'unit' : 'units'}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-navy-600">
                        {formatDayRange(booking.startDate, booking.endDate)}
                        <p className="text-xs text-navy-400">
                          {booking.days} {booking.days === 1 ? 'day' : 'days'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-navy-900 tabular-nums">
                        {formatPrice(booking.totalAmount, booking.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <BookingStatusBadge status={booking.status} />
                          <PaymentStatusBadge status={booking.paymentStatus} />
                          {booking.paidWithTestPayment && <TestPaymentBadge />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6">
              <Pagination meta={bookings.data.meta} itemLabel="bookings" onPageChange={(page) => update({ page })} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
