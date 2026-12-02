import { BookingStatus, OrderStatus } from '../../generated/prisma/client.js';

/**
 * Delivery order lifecycle (administrators only):
 *
 *   PENDING ─▶ CONFIRMED ─▶ PREPARING ─▶ SHIPPED ─▶ DELIVERED
 *      │           │             │
 *      └───────────┴─────────────┴──▶ CANCELLED
 *
 * Once shipped, an order can no longer be cancelled.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  CONFIRMED: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  PREPARING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
};

/** Statuses in which an order is still in progress (shown as "open"). */
export const OPEN_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
];

/** Timestamp column set when an order enters a status. */
export const STATUS_TIMESTAMP: Partial<Record<OrderStatus, 'confirmedAt' | 'preparingAt' | 'shippedAt' | 'deliveredAt' | 'cancelledAt'>> = {
  CONFIRMED: 'confirmedAt',
  PREPARING: 'preparingAt',
  SHIPPED: 'shippedAt',
  DELIVERED: 'deliveredAt',
  CANCELLED: 'cancelledAt',
};

const label = (status: OrderStatus) => status.toLowerCase();

/** Returns why the order can't move to `to`, or null if it can. */
export function orderTransitionError(
  from: OrderStatus,
  to: OrderStatus,
  bookingStatuses: BookingStatus[],
): string | null {
  if (from === to) return `The order is already ${label(to)}`;
  if (!ORDER_TRANSITIONS[from].includes(to)) {
    return `A ${label(from)} order cannot be changed to ${label(to)}`;
  }
  if (to === OrderStatus.CANCELLED) {
    // Equipment already handed over has to be returned through the booking first.
    const handedOver = bookingStatuses.some(
      (s) => s === BookingStatus.ACTIVE || s === BookingStatus.COMPLETED,
    );
    if (handedOver) {
      return 'Some equipment in this order has already been handed over, so the order can no longer be cancelled.';
    }
  }
  return null;
}

/** Status changes an administrator can make right now. */
export function allowedOrderTransitions(from: OrderStatus, bookingStatuses: BookingStatus[]): OrderStatus[] {
  return ORDER_TRANSITIONS[from].filter((to) => orderTransitionError(from, to, bookingStatuses) === null);
}

/**
 * How an order status change updates the bookings that reserve its units:
 *  - CONFIRMED: pending bookings are confirmed.
 *  - CANCELLED: pending/confirmed bookings are cancelled (frees the units).
 *  - DELIVERED: confirmed bookings whose rental period has started become active
 *    (the equipment was handed over at the door).
 * Returns the booking status update to apply, or null when bookings stay as they are.
 */
export function bookingUpdateFor(
  to: OrderStatus,
): { from: BookingStatus[]; to: BookingStatus; onlyIfStarted?: boolean } | null {
  switch (to) {
    case OrderStatus.CONFIRMED:
      return { from: [BookingStatus.PENDING], to: BookingStatus.CONFIRMED };
    case OrderStatus.CANCELLED:
      return { from: [BookingStatus.PENDING, BookingStatus.CONFIRMED], to: BookingStatus.CANCELLED };
    case OrderStatus.DELIVERED:
      return { from: [BookingStatus.CONFIRMED], to: BookingStatus.ACTIVE, onlyIfStarted: true };
    default:
      return null;
  }
}
