import { Link, useParams } from 'react-router'
import { BookingDetailsView } from '../../bookings/components/BookingDetailsView'
import { BookingLoader } from '../../bookings/components/BookingLoader'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'

export function BookingDetailsPage() {
  const { id = '' } = useParams()
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <Link to="/bookings" className="text-sm text-navy-500 hover:text-navy-900">
            ← My bookings
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-navy-900">Booking details</h1>
          <div className="mt-8">
            <BookingLoader id={id} backTo="/bookings">
              {(booking, setBooking, reload) => (
                <BookingDetailsView booking={booking} onChange={setBooking} onReload={reload} />
              )}
            </BookingLoader>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
