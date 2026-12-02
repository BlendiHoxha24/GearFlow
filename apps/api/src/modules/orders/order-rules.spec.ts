import { BookingStatus, OrderStatus } from '../../generated/prisma/client.js';
import {
  allowedOrderTransitions,
  bookingUpdateFor,
  ORDER_TRANSITIONS,
  orderTransitionError,
} from './order-rules.js';

const { PENDING, CONFIRMED, PREPARING, SHIPPED, DELIVERED, CANCELLED } = OrderStatus;
const reserved = [BookingStatus.PENDING];

describe('order status transitions', () => {
  it('follows PENDING → CONFIRMED → PREPARING → SHIPPED → DELIVERED', () => {
    expect(orderTransitionError(PENDING, CONFIRMED, reserved)).toBeNull();
    expect(orderTransitionError(CONFIRMED, PREPARING, reserved)).toBeNull();
    expect(orderTransitionError(PREPARING, SHIPPED, reserved)).toBeNull();
    expect(orderTransitionError(SHIPPED, DELIVERED, reserved)).toBeNull();
  });

  it('rejects skipping steps or going backwards', () => {
    expect(orderTransitionError(PENDING, SHIPPED, reserved)).toBe('A pending order cannot be changed to shipped');
    expect(orderTransitionError(PENDING, DELIVERED, reserved)).not.toBeNull();
    expect(orderTransitionError(SHIPPED, CONFIRMED, reserved)).not.toBeNull();
    expect(orderTransitionError(CONFIRMED, PENDING, reserved)).not.toBeNull();
  });

  it('allows cancelling until the order ships', () => {
    expect(orderTransitionError(PENDING, CANCELLED, reserved)).toBeNull();
    expect(orderTransitionError(CONFIRMED, CANCELLED, reserved)).toBeNull();
    expect(orderTransitionError(PREPARING, CANCELLED, reserved)).toBeNull();
    expect(orderTransitionError(SHIPPED, CANCELLED, reserved)).not.toBeNull();
  });

  it('treats delivered and cancelled orders as final', () => {
    expect(ORDER_TRANSITIONS[DELIVERED]).toEqual([]);
    expect(ORDER_TRANSITIONS[CANCELLED]).toEqual([]);
    expect(orderTransitionError(CANCELLED, CONFIRMED, reserved)).not.toBeNull();
  });

  it('rejects the current status', () => {
    expect(orderTransitionError(CONFIRMED, CONFIRMED, reserved)).toBe('The order is already confirmed');
  });

  it('refuses to cancel when equipment was already handed over', () => {
    expect(orderTransitionError(PREPARING, CANCELLED, [BookingStatus.ACTIVE])).toMatch(/already been handed over/);
    expect(orderTransitionError(PREPARING, CANCELLED, [BookingStatus.CONFIRMED, BookingStatus.COMPLETED])).not.toBeNull();
    expect(allowedOrderTransitions(PREPARING, [BookingStatus.ACTIVE])).toEqual([SHIPPED]);
  });

  it('lists the allowed next statuses', () => {
    expect(allowedOrderTransitions(PENDING, reserved)).toEqual([CONFIRMED, CANCELLED]);
    expect(allowedOrderTransitions(SHIPPED, reserved)).toEqual([DELIVERED]);
    expect(allowedOrderTransitions(DELIVERED, reserved)).toEqual([]);
  });
});

describe('bookings follow the order', () => {
  it('confirms pending bookings when the order is confirmed', () => {
    expect(bookingUpdateFor(CONFIRMED)).toEqual({ from: [BookingStatus.PENDING], to: BookingStatus.CONFIRMED });
  });

  it('cancels reserving bookings when the order is cancelled (frees the units)', () => {
    expect(bookingUpdateFor(CANCELLED)).toEqual({
      from: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
      to: BookingStatus.CANCELLED,
    });
  });

  it('hands over confirmed bookings on delivery, only once the rental has started', () => {
    expect(bookingUpdateFor(DELIVERED)).toEqual({
      from: [BookingStatus.CONFIRMED],
      to: BookingStatus.ACTIVE,
      onlyIfStarted: true,
    });
  });

  it('leaves bookings alone while preparing or shipping', () => {
    expect(bookingUpdateFor(PREPARING)).toBeNull();
    expect(bookingUpdateFor(SHIPPED)).toBeNull();
  });
});
