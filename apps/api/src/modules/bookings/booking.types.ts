import { PaymentProvider, PaymentStatus, type BookingStatus, type Prisma } from '../../generated/prisma/client.js';
import { formatMoney } from '../../common/validation/money.js';
import { imageOrder, imageSelect } from '../products/product.types.js';
import { fromDbDate, rentalDays } from './booking-dates.js';
import type { BookingPermissions } from './booking-rules.js';

export const bookingInclude = {
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      brand: true,
      model: true,
      status: true,
      images: { select: imageSelect, orderBy: [...imageOrder], take: 1 },
    },
  },
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
  orderItem: { select: { order: { select: { id: true, reference: true } } } },
  payments: {
    select: {
      id: true,
      status: true,
      amount: true,
      currency: true,
      provider: true,
      providerOrderId: true,
      providerCaptureId: true,
      failureReason: true,
      paidAt: true,
      refundedAt: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: 'desc' }],
  },
} as const satisfies Prisma.BookingInclude;

/** UNPAID: no payment yet · PENDING: a PayPal payment is in progress · PAID · REFUNDED */
export type BookingPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED';

export function paymentStatusOf(payments: Array<{ status: PaymentStatus }>): BookingPaymentStatus {
  if (payments.some((p) => p.status === PaymentStatus.COMPLETED)) return 'PAID';
  if (payments.some((p) => p.status === PaymentStatus.REFUNDED)) return 'REFUNDED';
  if (payments.some((p) => p.status === PaymentStatus.PENDING)) return 'PENDING';
  return 'UNPAID';
}

/** True when the booking was paid with a simulated test payment (no real money). */
export function paidWithTestPayment(
  payments: Array<{ status: PaymentStatus; provider: PaymentProvider }>,
): boolean {
  return payments.some((p) => p.status === PaymentStatus.COMPLETED && p.provider === PaymentProvider.DEMO);
}

export type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

export interface BookingResponse {
  id: string;
  /** Short, human-friendly code for support conversations, e.g. GF-3F9A1C2B. */
  reference: string;
  status: BookingStatus;
  startDate: string;
  endDate: string;
  days: number;
  quantity: number;
  /** Daily rate per unit at the time of booking. */
  dailyRate: string;
  totalAmount: string;
  depositAmount: string;
  currency: string;
  notes: string | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  product: BookingWithRelations['product'];
  customer: BookingWithRelations['user'];
  paymentStatus: BookingPaymentStatus;
  /** Paid with a simulated test payment (development only): no real money. */
  paidWithTestPayment: boolean;
  /** The delivery order this booking belongs to (managed through the order), if any. */
  order: { id: string; reference: string } | null;
  /** Payment attempts for this booking, newest first. */
  payments: Array<
    Omit<BookingWithRelations['payments'][number], 'amount'> & { amount: string }
  >;
  permissions: BookingPermissions;
}

export function bookingReference(id: string): string {
  return `GF-${id.replace(/-/g, '').slice(-8).toUpperCase()}`;
}

export function toBookingResponse(
  booking: BookingWithRelations,
  permissions: BookingPermissions,
): BookingResponse {
  const startDate = fromDbDate(booking.startDate);
  const endDate = fromDbDate(booking.endDate);
  return {
    id: booking.id,
    reference: bookingReference(booking.id),
    status: booking.status,
    startDate,
    endDate,
    days: rentalDays(startDate, endDate),
    quantity: booking.quantity,
    dailyRate: formatMoney(booking.dailyRate),
    totalAmount: formatMoney(booking.totalAmount),
    depositAmount: formatMoney(booking.depositAmount),
    currency: booking.currency,
    notes: booking.notes,
    confirmedAt: booking.confirmedAt,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    product: booking.product,
    customer: booking.user,
    paymentStatus: paymentStatusOf(booking.payments),
    paidWithTestPayment: paidWithTestPayment(booking.payments),
    order: booking.orderItem?.order ?? null,
    payments: booking.payments.map((p) => ({ ...p, amount: formatMoney(p.amount) })),
    permissions,
  };
}
