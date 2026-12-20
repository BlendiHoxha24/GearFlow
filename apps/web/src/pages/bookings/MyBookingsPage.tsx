import { Link, useSearchParams } from 'react-router'
import { listBookings } from '../../bookings/bookings-api'
import { BookingListItem } from '../../bookings/components/BookingListItem'
import { StatusTabs } from '../../bookings/components/StatusTabs'
import { isBookingStatus, STATUS_LABELS } from '../../bookings/status'
import { updateQueryParams } from '../../catalog/query-params'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'

const PAGE_SIZE = 10

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const status = isBookingStatus(rawStatus) ? rawStatus : undefined
  const pageParam = Number(searchParams.get('page'))
  const page = Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1
  const query = { status, page, pageSize: PAGE_SIZE, sort: 'newest' as const }

  const bookings = useApiQuery(JSON.stringify(query), (signal) => listBookings(query, signal))

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-4xl px-6 py-12">
          <p className="text-sm font-semibold text-forest-600">Bookings</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900">My bookings</h1>

          <div className="mt-8">
            <StatusTabs
              value={status}
              onChange={(next) => setSearchParams(updateQueryParams(searchParams, { status: next }), { preventScrollReset: true })}
            />
          </div>

          <div className="mt-6">
            {bookings.error ? (
              <ErrorState message={bookings.error.message} onRetry={bookings.reload} />
            ) : !bookings.data ? (
              <div role="status" aria-label="Loading bookings" className="space-y-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-28 rounded-2xl" />
                ))}
              </div>
            ) : bookings.data.items.length === 0 ? (
              <EmptyState
                title={status ? `No ${STATUS_LABELS[status].toLowerCase()} bookings` : 'No bookings yet'}
                description={
                  status
                    ? 'Try another status filter.'
                    : 'When you book equipment, your reservations will appear here.'
                }
                action={
                  <Link to="/equipment" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                    Browse equipment
                  </Link>
                }
              />
            ) : (
              <div className={bookings.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={bookings.loading}>
                <ul className="space-y-3">
                  {bookings.data.items.map((booking) => (
                    <li key={booking.id}>
                      <BookingListItem booking={booking} />
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  <Pagination
                    meta={bookings.data.meta}
                    itemLabel="bookings"
                    onPageChange={(next) => setSearchParams(updateQueryParams(searchParams, { page: next }))}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
