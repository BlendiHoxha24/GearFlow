import { BookingStatus } from '../../generated/prisma/client.js';
import { bookingPermissions, canEdit, paymentBlocker, transitionError } from './booking-rules.js';

const admin = { isAdmin: true };
const customer = { isAdmin: false };
const today = '2026-12-10';

const booking = (status: BookingStatus, startDate = '2026-12-15', endDate = '2026-12-18') => ({
  status,
  startDate,
  endDate,
});

const { PENDING, CONFIRMED, ACTIVE, COMPLETED, CANCELLED } = BookingStatus;

describe('booking status transitions', () => {
  it.each([
    [PENDING, CONFIRMED],
    [PENDING, CANCELLED],
    [CONFIRMED, CANCELLED],
    [ACTIVE, COMPLETED],
  ])('admin: %s → %s is allowed', (from, to) => {
    expect(transitionError(booking(from), to, admin, today)).toBeNull();
  });

  it('admin: CONFIRMED → ACTIVE is allowed once the rental has started', () => {
    expect(transitionError(booking(CONFIRMED, '2026-12-10'), ACTIVE, admin, today)).toBeNull();
    expect(transitionError(booking(CONFIRMED), ACTIVE, admin, today)).toBe(
      'The rental period has not started yet',
    );
  });

  it('admin: cannot hand over after the rental period has ended', () => {
    expect(
      transitionError(booking(CONFIRMED, '2026-12-01', '2026-12-05'), ACTIVE, admin, today),
    ).toMatch(/already ended/);
  });

  it.each([
    [PENDING, ACTIVE],
    [PENDING, COMPLETED],
    [CONFIRMED, PENDING],
    [CONFIRMED, COMPLETED],
    [ACTIVE, CANCELLED],
    [ACTIVE, PENDING],
    [COMPLETED, CANCELLED],
    [COMPLETED, ACTIVE],
    [CANCELLED, PENDING],
    [CANCELLED, CONFIRMED],
  ])('invalid: %s → %s', (from, to) => {
    expect(transitionError(booking(from), to, admin, today)).toMatch(/cannot be changed/);
  });

  it('rejects "changing" to the current status', () => {
    expect(transitionError(booking(CANCELLED), CANCELLED, admin, today)).toBe(
      'The booking is already cancelled',
    );
  });

  it('customers can only cancel, not confirm or complete', () => {
    expect(transitionError(booking(PENDING), CONFIRMED, customer, today)).toBe(
      'Only administrators can change the booking status',
    );
    expect(transitionError(booking(PENDING), CANCELLED, customer, today)).toBeNull();
    expect(transitionError(booking(CONFIRMED), CANCELLED, customer, today)).toBeNull();
  });

  it('customers can cancel only before the start date; admins any time before hand-over', () => {
    const startsToday = booking(CONFIRMED, today);
    expect(transitionError(startsToday, CANCELLED, customer, today)).toMatch(/before the rental starts/);
    expect(transitionError(startsToday, CANCELLED, admin, today)).toBeNull();
  });
});

describe('editing and permissions', () => {
  it('customers may edit pending bookings; admins pending and confirmed', () => {
    expect(canEdit(booking(PENDING), customer)).toBe(true);
    expect(canEdit(booking(CONFIRMED), customer)).toBe(false);
    expect(canEdit(booking(CONFIRMED), admin)).toBe(true);
    expect(canEdit(booking(ACTIVE), admin)).toBe(false);
  });

  it('lists the actions available to each viewer', () => {
    expect(bookingPermissions(booking(PENDING), { ...customer, isOwner: true }, today)).toEqual({
      cancel: true,
      edit: true,
      pay: true,
      transitions: [],
    });
    expect(bookingPermissions(booking(PENDING), admin, today)).toEqual({
      cancel: true,
      edit: true,
      pay: false,
      transitions: [CONFIRMED],
    });
    expect(bookingPermissions(booking(ACTIVE), admin, today)).toEqual({
      cancel: false,
      edit: false,
      pay: false,
      transitions: [COMPLETED],
    });
    expect(bookingPermissions(booking(COMPLETED), admin, today)).toEqual({
      cancel: false,
      edit: false,
      pay: false,
      transitions: [],
    });
  });
});

describe('paymentBlocker', () => {
  it('allows paying pending and confirmed bookings before the rental starts', () => {
    expect(paymentBlocker(booking(PENDING), today)).toBeNull();
    expect(paymentBlocker(booking(CONFIRMED, today), today)).toBeNull(); // starts today
  });

  it('blocks paid, cancelled, finished or already started bookings', () => {
    expect(paymentBlocker({ ...booking(CONFIRMED), paid: true }, today)).toBe(
      'This booking has already been paid',
    );
    expect(paymentBlocker(booking(CANCELLED), today)).toBe('A cancelled booking cannot be paid');
    expect(paymentBlocker(booking(ACTIVE), today)).toMatch(/cannot be paid/);
    expect(paymentBlocker(booking(COMPLETED), today)).toMatch(/cannot be paid/);
    expect(paymentBlocker(booking(PENDING, '2026-12-09'), today)).toMatch(/already started/);
  });

  it('stops editing paid bookings for everyone', () => {
    expect(canEdit({ ...booking(PENDING), paid: true }, customer)).toBe(false);
    expect(canEdit({ ...booking(CONFIRMED), paid: true }, admin)).toBe(false);
  });
});

describe('bookings that belong to a delivery order', () => {
  const inOrder = (status: BookingStatus, startDate?: string, endDate?: string) => ({
    ...booking(status, startDate, endDate),
    inOrder: true,
  });

  it('cannot be cancelled or confirmed on their own, by anyone', () => {
    expect(transitionError(inOrder(PENDING), CANCELLED, customer, today)).toMatch(/Cancel the order instead/);
    expect(transitionError(inOrder(CONFIRMED), CANCELLED, admin, today)).toMatch(/Cancel the order instead/);
    expect(transitionError(inOrder(PENDING), CONFIRMED, admin, today)).toMatch(/Confirm the order instead/);
  });

  it('can still be handed over and returned by admins', () => {
    expect(transitionError(inOrder(CONFIRMED, '2026-12-09'), ACTIVE, admin, today)).toBeNull();
    expect(transitionError(inOrder(ACTIVE, '2026-12-09'), COMPLETED, admin, today)).toBeNull();
  });

  it('cannot be edited or paid individually', () => {
    expect(canEdit(inOrder(PENDING), customer)).toBe(false);
    expect(canEdit(inOrder(CONFIRMED), admin)).toBe(false);
    expect(paymentBlocker(inOrder(PENDING), today)).toBe('Delivery orders are paid on delivery.');
  });

  it('offers no cancel, edit or pay actions', () => {
    expect(bookingPermissions(inOrder(PENDING), { ...customer, isOwner: true }, today)).toEqual({
      cancel: false,
      edit: false,
      pay: false,
      transitions: [],
    });
    expect(bookingPermissions(inOrder(PENDING), admin, today).transitions).toEqual([]);
  });
});
