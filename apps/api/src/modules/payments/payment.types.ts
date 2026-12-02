import { PaymentProvider, type PaymentStatus, type Prisma } from '../../generated/prisma/client.js';
import { formatMoney } from '../../common/validation/money.js';
import { fromDbDate } from '../bookings/booking-dates.js';
import { bookingReference } from '../bookings/booking.types.js';

export const paymentInclude = {
  booking: {
    select: {
      id: true,
      userId: true,
      status: true,
      startDate: true,
      endDate: true,
      quantity: true,
      totalAmount: true,
      currency: true,
      product: { select: { id: true, name: true } },
      user: { select: { id: true, email: true, firstName: true, lastName: true } },
      orderItem: { select: { orderId: true } },
    },
  },
} as const satisfies Prisma.PaymentInclude;

export type PaymentWithBooking = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

export interface PaymentResponse {
  id: string;
  status: PaymentStatus;
  provider: PaymentProvider;
  /** True for simulated development payments (provider DEMO): no real money moved. */
  testPayment: boolean;
  amount: string;
  currency: string;
  /** PayPal order ID */
  providerOrderId: string | null;
  /** PayPal capture (transaction) ID, set once money was captured */
  providerCaptureId: string | null;
  failureReason: string | null;
  paidAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  booking: {
    id: string;
    reference: string;
    status: string;
    startDate: string;
    endDate: string;
    quantity: number;
    product: { id: string; name: string };
    customer: { id: string; email: string; firstName: string; lastName: string };
  };
}

export function toPaymentResponse(payment: PaymentWithBooking): PaymentResponse {
  const { booking } = payment;
  return {
    id: payment.id,
    status: payment.status,
    provider: payment.provider,
    testPayment: payment.provider === PaymentProvider.DEMO,
    amount: formatMoney(payment.amount),
    currency: payment.currency,
    providerOrderId: payment.providerOrderId,
    providerCaptureId: payment.providerCaptureId,
    failureReason: payment.failureReason,
    paidAt: payment.paidAt,
    refundedAt: payment.refundedAt,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    booking: {
      id: booking.id,
      reference: bookingReference(booking.id),
      status: booking.status,
      startDate: fromDbDate(booking.startDate),
      endDate: fromDbDate(booking.endDate),
      quantity: booking.quantity,
      product: booking.product,
      customer: booking.user,
    },
  };
}

export interface CreateOrderResponse {
  paymentId: string;
  /** PayPal order ID, passed to the PayPal JS SDK. */
  orderId: string;
  amount: string;
  currency: string;
}

export interface PaymentsConfigResponse {
  enabled: boolean;
  /** Public PayPal client ID for the JS SDK (null when payments are disabled). */
  clientId: string | null;
  currency: string;
  environment: 'sandbox';
  /** Simulated test payments are available (development only). */
  demoPayments: boolean;
}
