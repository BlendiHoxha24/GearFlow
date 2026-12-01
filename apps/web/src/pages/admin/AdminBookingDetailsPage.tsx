import { Link, useParams } from 'react-router'
import { BookingDetailsView } from '../../bookings/components/BookingDetailsView'
import { BookingLoader } from '../../bookings/components/BookingLoader'

export function AdminBookingDetailsPage() {
  const { id = '' } = useParams()
  return (
    <div>
      <Link to="/admin/bookings" className="text-sm text-navy-500 hover:text-navy-900">
        ← All bookings
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-navy-900">Booking</h1>
      <div className="mt-8">
        <BookingLoader id={id} backTo="/admin/bookings">
          {(booking, setBooking, reload) => (
            <BookingDetailsView booking={booking} admin onChange={setBooking} onReload={reload} />
          )}
        </BookingLoader>
      </div>
    </div>
  )
}
