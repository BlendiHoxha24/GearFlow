import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { getBooking } from '../bookings-api'
import type { Booking } from '../types'

/**
 * Loads a booking and renders its loading / not-found / error states.
 * `children` receives the booking plus a setter for optimistic updates after actions.
 */
export function BookingLoader({
  id,
  backTo,
  pageTitle,
  children,
}: {
  id: string
  backTo: string
  /** Set when the page has no heading of its own until the booking is loaded. */
  pageTitle?: boolean
  children: (booking: Booking, setBooking: (b: Booking) => void, reload: () => void) => ReactNode
}) {
  const query = useApiQuery(`booking:${id}`, (signal) => getBooking(id, signal))
  const [override, setOverride] = useState<Booking>()
  const booking = override?.id === id ? override : query.data

  if (query.error) {
    return query.error.status === 404 ? (
      <EmptyState
        pageTitle={pageTitle}
        title="Booking not found"
        description="It doesn’t exist or you don’t have access to it."
        action={
          <Link to={backTo} className="text-sm font-semibold text-forest-700 hover:text-forest-600">
            Back to bookings
          </Link>
        }
      />
    ) : (
      <ErrorState pageTitle={pageTitle} title="Couldn’t load this booking" message={query.error.message} onRetry={query.reload} />
    )
  }

  if (!booking || (query.loading && !override && !query.data)) {
    return (
      <div role="status" aria-label="Loading booking" className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
  }

  const reload = () => {
    setOverride(undefined)
    query.reload()
  }
  return <>{children(booking, setOverride, reload)}</>
}
