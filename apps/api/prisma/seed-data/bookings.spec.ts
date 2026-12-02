import {
  BookingStatus,
  PaymentStatus,
} from '../../src/generated/prisma/client.js';
import { calculateBookingTotals } from '../../src/modules/bookings/booking-calculations.js';
import {
  addDays,
  fromDbDate,
} from '../../src/modules/bookings/booking-dates.js';
import {
  BOOKING_SLOTS,
  DEMO_PROVIDER_ID_PREFIX,
  demoBookingIds,
  demoUuid,
  planDemoBookings,
  type PlanInput,
} from './bookings.js';

const DAY_MS = 86_400_000;
const today = '2026-12-02';
const now = new Date('2026-12-02T14:30:00.000Z');

const products = [
  { id: 'p-camera', dailyRate: '89.00', depositAmount: '1500.00', quantity: 3 },
  { id: 'p-drone', dailyRate: '45.00', depositAmount: '800.00', quantity: 1 },
  { id: 'p-ladder', dailyRate: '12.50', depositAmount: '100.00', quantity: 6 },
  { id: 'p-tent', dailyRate: '18.00', depositAmount: '150.00', quantity: 2 },
];
const customers = [400, 300, 200, 60, 10].map((daysAgo, i) => ({
  id: `c-${i}`,
  createdAt: new Date(now.getTime() - daysAgo * DAY_MS),
}));
const input: PlanInput = {
  today,
  now,
  products,
  customers,
  existing: [
    {
      productId: 'p-drone',
      startDate: '2026-12-05',
      endDate: '2026-12-08',
      quantity: 1,
    },
  ],
};
const plan = planDemoBookings(input);

describe('planDemoBookings', () => {
  it('is deterministic', () => {
    expect(planDemoBookings(input)).toEqual(plan);
  });

  it('creates a realistic spread of bookings across the past year and the coming weeks', () => {
    expect(plan.bookings.length).toBeGreaterThanOrEqual(80);
    expect(plan.bookings.length).toBeLessThanOrEqual(BOOKING_SLOTS);
    const months = new Set(
      plan.bookings.map((b) => b.createdAt.toISOString().slice(0, 7)),
    );
    expect(months.size).toBeGreaterThanOrEqual(10);
    const statuses = new Set(plan.bookings.map((b) => b.status));
    expect([...statuses].sort()).toEqual(Object.values(BookingStatus).sort());
  });

  it('uses only the stable demo booking IDs', () => {
    const ids = new Set(demoBookingIds());
    for (const b of plan.bookings) expect(ids.has(b.id)).toBe(true);
    expect(new Set(plan.bookings.map((b) => b.id)).size).toBe(
      plan.bookings.length,
    );
  });

  it('prices bookings with the API calculation and the product rate', () => {
    for (const b of plan.bookings) {
      const product = products.find((p) => p.id === b.productId)!;
      const totals = calculateBookingTotals({
        dailyRate: product.dailyRate,
        depositPerUnit: product.depositAmount,
        quantity: b.quantity,
        startDate: fromDbDate(b.startDate),
        endDate: fromDbDate(b.endDate),
      });
      expect(b.dailyRate.toFixed(2)).toBe(product.dailyRate);
      expect(b.totalAmount.equals(totals.totalAmount)).toBe(true);
      expect(b.depositAmount.equals(totals.depositAmount)).toBe(true);
      expect(b.currency).toBe('EUR');
      expect(b.quantity).toBeGreaterThanOrEqual(1);
      expect(b.quantity).toBeLessThanOrEqual(product.quantity);
    }
  });

  it('matches each status to the rental dates', () => {
    for (const b of plan.bookings) {
      const start = fromDbDate(b.startDate);
      const end = fromDbDate(b.endDate);
      expect(start <= end).toBe(true);
      if (b.status === BookingStatus.COMPLETED) expect(end < today).toBe(true);
      if (b.status === BookingStatus.ACTIVE)
        expect(start <= today && today <= end).toBe(true);
      if (
        b.status === BookingStatus.CONFIRMED ||
        b.status === BookingStatus.PENDING
      ) {
        expect(start > today).toBe(true);
      }
      // Bookings start on or after the day they were made.
      expect(start >= b.createdAt.toISOString().slice(0, 10)).toBe(true);
    }
  });

  it('never books more units than are in stock, including existing bookings', () => {
    const used = new Map<string, number>();
    const reserve = (
      productId: string,
      start: string,
      end: string,
      quantity: number,
    ) => {
      for (let day = start; day <= end; day = addDays(day, 1)) {
        const key = `${productId}:${day}`;
        used.set(key, (used.get(key) ?? 0) + quantity);
      }
    };
    for (const r of input.existing!)
      reserve(r.productId, r.startDate, r.endDate, r.quantity);
    for (const b of plan.bookings) {
      if (b.status !== BookingStatus.CANCELLED) {
        reserve(
          b.productId,
          fromDbDate(b.startDate),
          fromDbDate(b.endDate),
          b.quantity,
        );
      }
    }
    for (const [key, count] of used) {
      const stock = products.find((p) => key.startsWith(`${p.id}:`))!.quantity;
      expect(count, key).toBeLessThanOrEqual(stock);
    }
  });

  it('keeps timestamps consistent with the booking lifecycle', () => {
    for (const b of plan.bookings) {
      const customer = customers.find((c) => c.id === b.userId)!;
      expect(b.createdAt > customer.createdAt).toBe(true);
      expect(b.createdAt <= now).toBe(true);
      expect(b.updatedAt >= b.createdAt && b.updatedAt <= now).toBe(true);
      if (b.status === BookingStatus.CANCELLED) {
        expect(b.cancelledAt).not.toBeNull();
        expect(b.cancelledAt! >= b.createdAt && b.cancelledAt! <= now).toBe(
          true,
        );
      } else {
        expect(b.cancelledAt).toBeNull();
      }
      if (b.status === BookingStatus.PENDING) expect(b.confirmedAt).toBeNull();
      const confirmedStatuses: BookingStatus[] = [
        BookingStatus.CONFIRMED,
        BookingStatus.ACTIVE,
        BookingStatus.COMPLETED,
      ];
      if (confirmedStatuses.includes(b.status)) {
        expect(b.confirmedAt).not.toBeNull();
      }
      if (b.confirmedAt)
        expect(b.confirmedAt >= b.createdAt && b.confirmedAt <= now).toBe(true);
    }
  });

  it('creates payment records that follow the payment rules', () => {
    expect(plan.payments.length).toBeGreaterThan(0);
    const bookings = new Map(plan.bookings.map((b) => [b.id, b]));
    const orderIds = plan.payments.map((p) => p.providerOrderId);
    const captureIds = plan.payments.flatMap((p) =>
      p.providerCaptureId ? [p.providerCaptureId] : [],
    );
    expect(new Set(orderIds).size).toBe(orderIds.length);
    expect(new Set(captureIds).size).toBe(captureIds.length);
    expect(new Set(plan.payments.map((p) => p.id)).size).toBe(
      plan.payments.length,
    );

    for (const p of plan.payments) {
      const booking = bookings.get(p.bookingId)!;
      expect(booking).toBeDefined();
      // PENDING payments would make the API look the order up at PayPal.
      expect(p.status).not.toBe(PaymentStatus.PENDING);
      expect(p.providerOrderId.startsWith(DEMO_PROVIDER_ID_PREFIX)).toBe(true);
      expect(p.amount.equals(booking.totalAmount)).toBe(true);
      expect(p.currency).toBe('EUR');
      expect(p.createdAt >= booking.createdAt && p.createdAt <= now).toBe(true);

      if (
        p.status === PaymentStatus.COMPLETED ||
        p.status === PaymentStatus.REFUNDED
      ) {
        expect(p.providerCaptureId?.startsWith(DEMO_PROVIDER_ID_PREFIX)).toBe(
          true,
        );
        expect(p.paidAt).not.toBeNull();
        // Online payment is only possible before the rental starts.
        expect(
          p.paidAt!.toISOString().slice(0, 10) <= fromDbDate(booking.startDate),
        ).toBe(true);
        expect(p.paidAt! <= now).toBe(true);
      } else {
        expect(p.paidAt).toBeNull();
        expect(p.providerCaptureId).toBeNull();
      }
      if (p.status === PaymentStatus.COMPLETED) {
        expect(booking.status).not.toBe(BookingStatus.CANCELLED);
        expect(booking.status).not.toBe(BookingStatus.PENDING);
        expect(booking.confirmedAt).toEqual(p.paidAt);
      }
      if (p.status === PaymentStatus.REFUNDED) {
        expect(booking.status).toBe(BookingStatus.CANCELLED);
        expect(p.refundedAt).toEqual(booking.cancelledAt);
      }
    }

    for (const b of plan.bookings) {
      const completed = plan.payments.filter(
        (p) => p.bookingId === b.id && p.status === PaymentStatus.COMPLETED,
      );
      expect(completed.length).toBeLessThanOrEqual(1);
    }
  });

  it('returns nothing without products or customers', () => {
    expect(planDemoBookings({ ...input, products: [] })).toEqual({
      bookings: [],
      payments: [],
    });
    expect(planDemoBookings({ ...input, customers: [] })).toEqual({
      bookings: [],
      payments: [],
    });
  });
});

describe('demoUuid', () => {
  it('derives a stable, valid UUID from a key', () => {
    expect(demoUuid('booking:1')).toBe(demoUuid('booking:1'));
    expect(demoUuid('booking:1')).not.toBe(demoUuid('booking:2'));
    expect(demoUuid('booking:1')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
