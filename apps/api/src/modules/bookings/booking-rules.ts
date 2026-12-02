import { BookingStatus } from '../../generated/prisma/client.js';

/** Bookings in these states reserve units. Cancelled and completed bookings free them. */
export const RESERVING_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.ACTIVE,
];

/**
 * Booking lifecycle:
 *
 *   PENDING ──confirm──▶ CONFIRMED ──pick-up──▶ ACTIVE ──return──▶ COMPLETED
 *      │                     │
 *      └──────cancel─────────┴──▶ CANCELLED
 */
export const STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
  CONFIRMED: [BookingStatus.ACTIVE, BookingStatus.CANCELLED],
  ACTIVE: [BookingStatus.COMPLETED],
  COMPLETED: [],
  CANCELLED: [],
};

/** Statuses in which the dates, quantity and notes may still be changed. */
const EDITABLE: Record<'customer' | 'admin', BookingStatus[]> = {
  customer: [BookingStatus.PENDING],
  admin: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
};

export interface BookingState {
  status: BookingStatus;
  startDate: string;
  endDate: string;
  /** True once a payment for the booking has been captured. */
  paid?: boolean;
  /** True when the booking reserves units for a home delivery order. */
  inOrder?: boolean;
}

/** Bookings created by a delivery order are confirmed, cancelled and paid through the order. */
export const ORDER_MANAGED_MESSAGE = {
  cancel: 'This booking is part of a delivery order. Cancel the order instead.',
  confirm: 'This booking is part of a delivery order. Confirm the order instead.',
  pay: 'Delivery orders are paid on delivery.',
} as const;

export interface Actor {
  isAdmin: boolean;
}

const label = (status: BookingStatus) => status.toLowerCase();

/** Returns why the transition is not allowed, or null if it is. */
export function transitionError(
  booking: BookingState,
  to: BookingStatus,
  actor: Actor,
  today: string,
): string | null {
  const from = booking.status;
  if (from === to) return `The booking is already ${label(to)}`;
  if (!STATUS_TRANSITIONS[from].includes(to)) {
    return `A ${label(from)} booking cannot be changed to ${label(to)}`;
  }
  // Hand-over and return stay available; confirming and cancelling go through the order.
  if (booking.inOrder && to === BookingStatus.CANCELLED) return ORDER_MANAGED_MESSAGE.cancel;
  if (booking.inOrder && to === BookingStatus.CONFIRMED) return ORDER_MANAGED_MESSAGE.confirm;

  if (to === BookingStatus.CANCELLED) {
    // Customers can cancel until the day before the rental starts.
    if (!actor.isAdmin && booking.startDate <= today) {
      return 'Bookings can only be cancelled before the rental starts. Please contact us.';
    }
    // A paid booking needs a refund, which is handled by the rental team.
    if (!actor.isAdmin && booking.paid) {
      return "Paid bookings can't be cancelled online. Please contact us to arrange a refund.";
    }
    return null;
  }

  // Confirming, handing over and completing are administrative actions.
  if (!actor.isAdmin) return 'Only administrators can change the booking status';

  if (to === BookingStatus.ACTIVE) {
    if (today < booking.startDate) return 'The rental period has not started yet';
    if (today > booking.endDate) {
      return 'The rental period has already ended; cancel the booking instead';
    }
  }
  return null;
}

export function canEdit(booking: BookingState, actor: Actor): boolean {
  // Changing a paid booking would change the amount already paid.
  if (booking.paid) return false;
  // Changing one item would no longer match the order's totals.
  if (booking.inOrder) return false;
  return EDITABLE[actor.isAdmin ? 'admin' : 'customer'].includes(booking.status);
}

/** Bookings in these states can be paid online. */
const PAYABLE: BookingStatus[] = [BookingStatus.PENDING, BookingStatus.CONFIRMED];

/** Returns why the booking cannot be paid online right now, or null if it can. */
export function paymentBlocker(booking: BookingState, today: string): string | null {
  if (booking.paid) return 'This booking has already been paid';
  if (booking.inOrder) return ORDER_MANAGED_MESSAGE.pay;
  if (!PAYABLE.includes(booking.status)) {
    return `A ${label(booking.status)} booking cannot be paid`;
  }
  if (booking.startDate < today) {
    return 'The rental period has already started, so the booking can no longer be paid online';
  }
  return null;
}

export interface BookingPermissions {
  cancel: boolean;
  edit: boolean;
  /** Whether this viewer can pay the booking online (owners only). */
  pay: boolean;
  /** Status changes available to this viewer (excluding cancellation). */
  transitions: BookingStatus[];
}

/** What the current viewer may do, so the UI only offers valid actions. */
export function bookingPermissions(
  booking: BookingState,
  actor: Actor & { isOwner?: boolean },
  today: string,
): BookingPermissions {
  return {
    cancel: transitionError(booking, BookingStatus.CANCELLED, actor, today) === null,
    edit: canEdit(booking, actor),
    pay: Boolean(actor.isOwner) && paymentBlocker(booking, today) === null,
    transitions: STATUS_TRANSITIONS[booking.status].filter(
      (to) => to !== BookingStatus.CANCELLED && transitionError(booking, to, actor, today) === null,
    ),
  };
}
