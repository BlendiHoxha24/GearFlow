import type { Paginated } from '../catalog/types'
import { apiRequest, toQueryString } from '../lib/api'
import type { Availability, Booking, BookingQuery, BookingStatus, CreateBookingInput } from './types'

const id = (value: string) => encodeURIComponent(value)

export function checkAvailability(
  params: { productId: string; startDate: string; endDate: string },
  signal?: AbortSignal,
) {
  return apiRequest<Availability>(`/bookings/availability${toQueryString(params)}`, { signal })
}

export function createBooking(input: CreateBookingInput) {
  return apiRequest<Booking>('/bookings', { method: 'POST', body: { ...input } })
}

export function listBookings(query: BookingQuery, signal?: AbortSignal) {
  return apiRequest<Paginated<Booking>>(`/bookings${toQueryString({ ...query })}`, { signal })
}

export function getBooking(bookingId: string, signal?: AbortSignal) {
  return apiRequest<Booking>(`/bookings/${id(bookingId)}`, { signal })
}

export function cancelBooking(bookingId: string) {
  return apiRequest<Booking>(`/bookings/${id(bookingId)}/cancel`, { method: 'PATCH' })
}

/** Admin only: move a booking along its lifecycle. */
export function changeBookingStatus(bookingId: string, status: BookingStatus) {
  return apiRequest<Booking>(`/bookings/${id(bookingId)}`, { method: 'PATCH', body: { status } })
}
