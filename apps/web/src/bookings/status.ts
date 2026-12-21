import type { BookingStatus } from './types'

export const BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED']

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  ACTIVE: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const STATUS_DESCRIPTIONS: Record<BookingStatus, string> = {
  PENDING: 'Waiting for confirmation from the rental team.',
  CONFIRMED: 'Confirmed. The equipment is reserved for these dates.',
  ACTIVE: 'The equipment has been picked up.',
  COMPLETED: 'The equipment has been returned.',
  CANCELLED: 'This booking was cancelled.',
}

/** Button labels for admin status changes. */
export const TRANSITION_LABELS: Partial<Record<BookingStatus, string>> = {
  CONFIRMED: 'Confirm booking',
  ACTIVE: 'Mark as picked up',
  COMPLETED: 'Mark as returned',
}

export function isBookingStatus(value: string | null): value is BookingStatus {
  return value !== null && (BOOKING_STATUSES as string[]).includes(value)
}
