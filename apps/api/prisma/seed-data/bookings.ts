/**
 * Plans the demo bookings and payments for `npm run db:seed`.
 *
 * Pure and deterministic: the same input always produces the same records, and
 * record IDs are derived from stable keys so a second run can recognise them.
 * Prices, rental days and availability use the API's own booking helpers, so the
 * data follows the same rules as bookings made through the app.
 *
 * Payments are records only: no payment provider is ever contacted. Their
 * provider IDs start with "DEMO-" so they can never be mistaken for real
 * PayPal IDs. No PENDING payments are planned, because the API would try to
 * look those up at PayPal.
 */
import { createHash } from 'node:crypto';
import {
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
} from '../../src/generated/prisma/client.js';
import { calculateBookingTotals } from '../../src/modules/bookings/booking-calculations.js';
import { addDays, toDbDate } from '../../src/modules/bookings/booking-dates.js';

export const DEMO_PROVIDER_ID_PREFIX = 'DEMO-';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export interface PlanProduct {
  id: string;
  dailyRate: Prisma.Decimal | string;
  depositAmount: Prisma.Decimal | string;
  quantity: number;
}

export interface PlanCustomer {
  id: string;
  createdAt: Date;
}

/** A booking already in the database that occupies units of a product. */
export interface Reservation {
  productId: string;
  startDate: string;
  endDate: string;
  quantity: number;
}

export interface PlanInput {
  /** Today's date ("YYYY-MM-DD") in the business time zone. */
  today: string;
  now: Date;
  products: PlanProduct[];
  customers: PlanCustomer[];
  /** Existing non-cancelled bookings on the same products. */
  existing?: Reservation[];
}

export interface PlannedBooking {
  id: string;
  userId: string;
  productId: string;
  startDate: Date;
  endDate: Date;
  quantity: number;
  status: BookingStatus;
  dailyRate: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  depositAmount: Prisma.Decimal;
  currency: string;
  notes: string | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlannedPayment {
  id: string;
  bookingId: string;
  provider: PaymentProvider;
  providerOrderId: string;
  providerCaptureId: string | null;
  status: PaymentStatus;
  amount: Prisma.Decimal;
  currency: string;
  failureReason: string | null;
  paidAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DemoPlan {
  bookings: PlannedBooking[];
  payments: PlannedPayment[];
}

/** Deterministic UUID-formatted ID (RFC 9562 version 8) for a stable key. */
export function demoUuid(key: string): string {
  const h = createHash('sha256').update(`gearflow-demo:${key}`).digest('hex');
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Stable booking IDs for every planned slot (used to detect an earlier run). */
export const BOOKING_SLOTS = 150;
const HISTORY_SLOTS = 115;
export const demoBookingIds = (): string[] =>
  Array.from({ length: BOOKING_SLOTS }, (_, i) => demoUuid(`booking:${i}`));

function providerId(kind: 'ORDER' | 'CAPTURE', key: string): string {
  const hex = createHash('sha256')
    .update(`gearflow-demo:${kind}:${key}`)
    .digest('hex');
  return `${DEMO_PROVIDER_ID_PREFIX}${kind}-${hex.slice(0, 17).toUpperCase()}`;
}

/** Small seeded PRNG (mulberry32) so the plan is reproducible. */
function createRandom(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    next,
    int: (min: number, max: number) =>
      min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T =>
      items[Math.floor(next() * items.length)],
    weighted: (
      options: ReadonlyArray<readonly [value: number, weight: number]>,
    ): number => {
      const total = options.reduce((sum, [, w]) => sum + w, 0);
      let roll = next() * total;
      for (const [value, weight] of options) {
        roll -= weight;
        if (roll < 0) return value;
      }
      return options[options.length - 1][0];
    },
  };
}

const LEAD_DAYS = [
  [0, 6],
  [1, 10],
  [2, 10],
  [3, 10],
  [5, 10],
  [7, 10],
  [10, 8],
  [14, 6],
  [21, 4],
  [30, 2],
] as const;
const RENTAL_DAYS = [
  [1, 22],
  [2, 20],
  [3, 18],
  [4, 10],
  [5, 8],
  [7, 10],
  [10, 6],
  [14, 6],
] as const;
/** Share of bookings in each status that were paid online. */
const PAID_SHARE: Record<BookingStatus, number> = {
  PENDING: 0,
  CONFIRMED: 0.7,
  ACTIVE: 0.85,
  COMPLETED: 0.85,
  CANCELLED: 0,
};
const NOTES = [
  'Pick-up around 9:00, please.',
  'Collecting with a van.',
  'For a weekend wedding shoot.',
  'Please include a spare battery if available.',
  'Return may be late afternoon.',
  'For a garden renovation project.',
  'Company event — invoice to the business address, please.',
  'First time renting, a short introduction would be appreciated.',
];

const at = (dateOnly: string, hour: number, minute = 0) =>
  new Date(toDbDate(dateOnly).getTime() + hour * HOUR_MS + minute * MINUTE_MS);
const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);
const earliest = (...dates: Date[]) =>
  new Date(Math.min(...dates.map((d) => d.getTime())));
const latest = (...dates: Array<Date | null>) =>
  new Date(
    Math.max(
      ...dates.filter((d): d is Date => d !== null).map((d) => d.getTime()),
    ),
  );

/** Tracks units in use per product and day so stock is never overbooked. */
class Occupancy {
  private readonly used = new Map<string, number>();

  constructor(private readonly stock: Map<string, number>) {}

  fits(
    productId: string,
    startDate: string,
    endDate: string,
    quantity: number,
  ): boolean {
    const stock = this.stock.get(productId) ?? 0;
    for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
      if ((this.used.get(`${productId}:${day}`) ?? 0) + quantity > stock)
        return false;
    }
    return true;
  }

  reserve(
    productId: string,
    startDate: string,
    endDate: string,
    quantity: number,
  ): void {
    for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
      const key = `${productId}:${day}`;
      this.used.set(key, (this.used.get(key) ?? 0) + quantity);
    }
  }
}

export function planDemoBookings(input: PlanInput): DemoPlan {
  const { today, now, products, customers } = input;
  const random = createRandom(0x6e4f_2026);
  const occupancy = new Occupancy(
    new Map(products.map((p) => [p.id, p.quantity])),
  );
  for (const r of input.existing ?? [])
    occupancy.reserve(r.productId, r.startDate, r.endDate, r.quantity);

  const bookings: PlannedBooking[] = [];
  const payments: PlannedPayment[] = [];
  if (products.length === 0 || customers.length === 0)
    return { bookings, payments };

  for (let slot = 0; slot < BOOKING_SLOTS; slot++) {
    const upcoming = slot >= HISTORY_SLOTS;
    // History is weighted towards recent months; upcoming bookings were made in the last two weeks.
    const createdDaysAgo = upcoming
      ? random.int(0, 12)
      : Math.max(1, Math.round(365 * random.next() ** 1.3));
    const lead = upcoming ? random.int(3, 45) : random.weighted(LEAD_DAYS);
    const days = random.weighted(RENTAL_DAYS);
    const createdDate = addDays(today, -createdDaysAgo);
    const startDate = addDays(createdDate, lead);
    const endDate = addDays(startDate, days - 1);

    let createdAt =
      createdDaysAgo === 0
        ? plus(now, -random.int(15, 180) * MINUTE_MS)
        : at(createdDate, random.int(7, 20), random.int(0, 59));
    if (createdAt > now) createdAt = plus(now, -15 * MINUTE_MS);

    const roll = random.next();
    let status: BookingStatus;
    if (endDate < today)
      status = roll < 0.86 ? BookingStatus.COMPLETED : BookingStatus.CANCELLED;
    else if (startDate <= today) status = BookingStatus.ACTIVE;
    else if (roll < 0.55) status = BookingStatus.CONFIRMED;
    else if (roll < 0.85) status = BookingStatus.PENDING;
    else status = BookingStatus.CANCELLED;

    // Customers can only book after they registered.
    const eligible = customers.filter(
      (c) => c.createdAt.getTime() < createdAt.getTime() - HOUR_MS,
    );
    if (eligible.length === 0) continue;
    const customer = random.pick(eligible);

    let product: PlanProduct | undefined;
    let quantity = 1;
    for (let attempt = 0; attempt < 6 && !product; attempt++) {
      const candidate = random.pick(products);
      const qty = candidate.quantity >= 4 && random.next() < 0.25 ? 2 : 1;
      if (
        status === BookingStatus.CANCELLED ||
        occupancy.fits(candidate.id, startDate, endDate, qty)
      ) {
        product = candidate;
        quantity = qty;
      }
    }
    if (!product) continue;
    if (status !== BookingStatus.CANCELLED)
      occupancy.reserve(product.id, startDate, endDate, quantity);

    const id = demoUuid(`booking:${slot}`);
    const totals = calculateBookingTotals({
      dailyRate: product.dailyRate,
      depositPerUnit: product.depositAmount,
      quantity,
      startDate,
      endDate,
    });
    const rentalStart = at(startDate, 9);
    const notes = random.next() < 0.2 ? random.pick(NOTES) : null;

    let confirmedAt: Date | null = null;
    let cancelledAt: Date | null = null;
    const paid = random.next() < PAID_SHARE[status];
    const paymentKey = (n: number) => `${slot}:${n}`;
    const payment = (
      n: number,
      data: Omit<
        PlannedPayment,
        | 'id'
        | 'bookingId'
        | 'provider'
        | 'providerOrderId'
        | 'amount'
        | 'currency'
      >,
    ) => {
      payments.push({
        id: demoUuid(`payment:${paymentKey(n)}`),
        bookingId: id,
        provider: PaymentProvider.PAYPAL,
        providerOrderId: providerId('ORDER', paymentKey(n)),
        amount: totals.totalAmount,
        currency: 'EUR',
        ...data,
      });
    };

    // The customer opened PayPal but closed it without paying.
    const abandonedAttempt = () => {
      const startedAt = earliest(plus(createdAt, 3 * MINUTE_MS), now);
      payment(0, {
        providerCaptureId: null,
        status: PaymentStatus.CANCELLED,
        failureReason: 'Cancelled by the customer at PayPal',
        paidAt: null,
        refundedAt: null,
        createdAt: startedAt,
        updatedAt: startedAt,
      });
    };

    if (paid) {
      // A failed card attempt now and then before the successful payment.
      let attempt = 0;
      if (random.next() < 0.07) {
        const failedAt = earliest(plus(createdAt, MINUTE_MS), now);
        payment(attempt++, {
          providerCaptureId: null,
          status: PaymentStatus.FAILED,
          failureReason: 'PayPal declined the payment',
          paidAt: null,
          refundedAt: null,
          createdAt: failedAt,
          updatedAt: failedAt,
        });
      }
      const orderedAt = earliest(
        plus(createdAt, (attempt + 1) * MINUTE_MS),
        now,
      );
      const paidAt = earliest(
        plus(createdAt, random.int(3, 25) * MINUTE_MS),
        now,
      );
      payment(attempt, {
        providerCaptureId: providerId('CAPTURE', paymentKey(attempt)),
        status: PaymentStatus.COMPLETED,
        failureReason: null,
        paidAt,
        refundedAt: null,
        createdAt: orderedAt,
        updatedAt: paidAt,
      });
      // A paid booking is confirmed automatically at payment time, as in the API.
      confirmedAt = paidAt;
    } else if (
      status !== BookingStatus.PENDING &&
      status !== BookingStatus.CANCELLED
    ) {
      // Confirmed by the rental team (paid on pick-up).
      const deadline = latest(createdAt, earliest(rentalStart, now));
      confirmedAt = earliest(
        plus(createdAt, random.int(1, 20) * HOUR_MS),
        deadline,
      );
      if (confirmedAt <= createdAt)
        confirmedAt = earliest(plus(createdAt, 10 * MINUTE_MS), now);
    }

    if (status === BookingStatus.CANCELLED) {
      const deadline = latest(createdAt, earliest(rentalStart, now));
      const window = deadline.getTime() - createdAt.getTime();
      cancelledAt = earliest(
        plus(createdAt, Math.max(5 * MINUTE_MS, window * random.next())),
        now,
      );
      const kind = random.next();
      if (
        kind < 0.25 &&
        cancelledAt.getTime() - createdAt.getTime() > 30 * MINUTE_MS
      ) {
        // Paid, then cancelled by the rental team with a refund.
        const paidAt = plus(createdAt, random.int(3, 20) * MINUTE_MS);
        payment(0, {
          providerCaptureId: providerId('CAPTURE', paymentKey(0)),
          status: PaymentStatus.REFUNDED,
          failureReason: null,
          paidAt,
          refundedAt: cancelledAt,
          createdAt: plus(createdAt, MINUTE_MS),
          updatedAt: cancelledAt,
        });
        confirmedAt = paidAt;
      } else if (kind < 0.45) {
        abandonedAttempt();
      }
    } else if (status === BookingStatus.PENDING && random.next() < 0.2) {
      abandonedAttempt();
    }

    const handedOver =
      status === BookingStatus.ACTIVE ? earliest(rentalStart, now) : null;
    const returned =
      status === BookingStatus.COMPLETED
        ? earliest(at(endDate, 17, 30), now)
        : null;
    const updatedAt = latest(
      createdAt,
      confirmedAt,
      cancelledAt,
      handedOver,
      returned,
      ...payments.filter((p) => p.bookingId === id).map((p) => p.updatedAt),
    );

    bookings.push({
      id,
      userId: customer.id,
      productId: product.id,
      startDate: toDbDate(startDate),
      endDate: toDbDate(endDate),
      quantity,
      status,
      dailyRate: totals.dailyRate,
      totalAmount: totals.totalAmount,
      depositAmount: totals.depositAmount,
      currency: 'EUR',
      notes,
      confirmedAt,
      cancelledAt,
      createdAt,
      updatedAt,
    });
  }

  return { bookings, payments };
}
