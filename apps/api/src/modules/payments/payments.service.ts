import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_PAGE_SIZE, paginationMeta, type Paginated } from '../../common/dto/pagination.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  Role,
} from '../../generated/prisma/client.js';
import { fromDbDate, todayIn } from '../bookings/booking-dates.js';
import { paymentBlocker } from '../bookings/booking-rules.js';
import { bookingReference } from '../bookings/booking.types.js';
import { BOOKING_CLOCK, type Clock } from '../bookings/bookings.service.js';
import type { PublicUser } from '../users/user.types.js';
import type { ListPaymentsQueryDto } from './dto/payment.dto.js';
import {
  paymentInclude,
  toPaymentResponse,
  type CreateOrderResponse,
  type PaymentResponse,
  type PaymentsConfigResponse,
  type PaymentWithBooking,
} from './payment.types.js';
import { PayPalApiError, PayPalClient, PayPalNotConfiguredError } from './paypal/paypal.client.js';
import type { PayPalCapture, PayPalOrder } from './paypal/paypal.types.js';

export const PAYMENT_NOT_FOUND = 'Payment not found';
export const BOOKING_NOT_FOUND = 'Booking not found';
export const NOT_CONFIGURED = 'Online payments are not available right now. Please try again later.';
export const NO_MONEY_TAKEN = 'No money was taken.';

/** States in which no money has been recorded yet. */
const UNCAPTURED: PaymentStatus[] = [PaymentStatus.PENDING, PaymentStatus.CANCELLED, PaymentStatus.FAILED];

const isAdmin = (user: PublicUser) => user.role === Role.ADMIN;

/** 422 with a machine-readable code, e.g. so the PayPal SDK can restart on a declined card. */
class PaymentDeclinedException extends HttpException {
  constructor(message: string, code: string) {
    super(
      { statusCode: 422, message, error: 'Unprocessable Entity', code },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

/**
 * PayPal checkout flow (Orders v2, intent CAPTURE):
 *
 *  1. createOrder   – validates the booking, records a PENDING payment with the
 *                     booking total from the database, creates the PayPal order.
 *  2. (customer approves the order in the PayPal popup)
 *  3. captureOrder  – re-verifies the order with PayPal (ownership, amount,
 *                     currency, status) and the booking, then captures once.
 *  4. cancelOrder   – customer closed the popup: payment becomes CANCELLED.
 *
 * Test payments (development only): completeDemoPayment records a simulated
 * payment with provider DEMO. It applies the same booking checks and the same
 * "paid → confirm booking" step as a PayPal capture, but never contacts PayPal.
 * It is unavailable unless NODE_ENV is explicitly "development".
 *
 * Every PayPal call that changes state sends a PayPal-Request-Id derived from
 * our payment ID, so retries and double clicks are idempotent at PayPal too.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly timeZone: string;
  private readonly clock: Clock;
  private readonly demoPayments: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly paypal: PayPalClient,
    config: ConfigService<EnvironmentVariables, true>,
    @Optional() @Inject(BOOKING_CLOCK) clock?: Clock,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
    this.clock = clock ?? (() => new Date());
    // Derived from NODE_ENV only (see env.validation.ts); anything but true means off.
    this.demoPayments = config.get('DEMO_PAYMENTS_ENABLED', { infer: true }) === true;
  }

  config(): PaymentsConfigResponse {
    return {
      enabled: this.paypal.isConfigured,
      clientId: this.paypal.publicClientId,
      currency: 'EUR',
      environment: 'sandbox',
      demoPayments: this.demoPayments,
    };
  }

  // ─── 1. Create order ───────────────────────────────────────────────────

  async createOrder(bookingId: string, user: PublicUser, retried = false): Promise<CreateOrderResponse> {
    this.assertConfigured();
    const today = todayIn(this.timeZone, this.clock());

    // Lock the booking so concurrent clicks can't create two payments for it.
    const payment = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          payments: {
            where: { status: { in: [PaymentStatus.PENDING, PaymentStatus.COMPLETED] } },
            orderBy: { createdAt: 'desc' },
          },
          orderItem: { select: { orderId: true } },
        },
      });
      // Only the customer who made the booking can pay for it.
      if (!booking || booking.userId !== user.id) throw new NotFoundException(BOOKING_NOT_FOUND);

      const paid = booking.payments.some((p) => p.status === PaymentStatus.COMPLETED);
      const blocker = paymentBlocker(
        {
          status: booking.status,
          startDate: fromDbDate(booking.startDate),
          endDate: fromDbDate(booking.endDate),
          paid,
          inOrder: Boolean(booking.orderItem),
        },
        today,
      );
      if (blocker) throw new ConflictException(blocker);

      // Reuse an open payment for the same amount instead of creating duplicates.
      const open = booking.payments.find((p) => p.status === PaymentStatus.PENDING);
      if (open) {
        if (open.providerCaptureId) {
          throw new ConflictException('A payment for this booking is already being processed by PayPal');
        }
        if (open.amount.equals(booking.totalAmount) && open.currency === booking.currency) {
          return open;
        }
        // The booking was rescheduled since; the old order no longer matches.
        await tx.payment.update({
          where: { id: open.id },
          data: { status: PaymentStatus.CANCELLED, failureReason: 'Replaced: the booking total changed' },
        });
      }

      return tx.payment.create({
        data: {
          booking: { connect: { id: booking.id } },
          provider: PaymentProvider.PAYPAL,
          status: PaymentStatus.PENDING,
          amount: booking.totalAmount, // from the database, never from the client
          currency: booking.currency,
        },
      });
    });

    const booking = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: { id: true, product: { select: { name: true } } },
    });

    const order = await this.callPayPal(() =>
      this.paypal.createOrder(
        {
          bookingId: booking.id,
          paymentId: payment.id,
          amount: payment.amount.toFixed(2),
          currency: payment.currency,
          description: `GearFlow booking ${bookingReference(booking.id)}: ${booking.product.name}`,
        },
        `gearflow-order-${payment.id}`,
      ),
    );

    if (order.status === 'COMPLETED') {
      // Captured earlier but not recorded (e.g. the server stopped mid-request).
      await this.recordCapture(await this.loadPayment(payment.id), order);
      throw new ConflictException('This booking has already been paid');
    }
    if (order.status === 'VOIDED') {
      await this.markClosed(payment.id, PaymentStatus.CANCELLED, 'The PayPal order expired');
      if (!retried) return this.createOrder(bookingId, user, true);
      throw new BadGatewayException('PayPal could not create the payment. Please try again.');
    }

    const mismatch = this.orderMismatch(order, payment);
    if (mismatch) {
      this.logger.error(`PayPal order ${order.id} does not match payment ${payment.id}: ${mismatch}`);
      await this.markClosed(payment.id, PaymentStatus.FAILED, `Order mismatch: ${mismatch}`);
      throw new BadGatewayException('PayPal returned an unexpected order. Please try again.');
    }

    if (payment.providerOrderId !== order.id) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { providerOrderId: order.id } });
    }

    return {
      paymentId: payment.id,
      orderId: order.id,
      amount: payment.amount.toFixed(2),
      currency: payment.currency,
    };
  }

  // ─── 3. Capture order ──────────────────────────────────────────────────

  async captureOrder(orderId: string, user: PublicUser): Promise<PaymentResponse> {
    this.assertConfigured();
    const payment = await this.findOwnPaymentByOrder(orderId, user);

    // Already captured: return the stored result, never capture twice.
    if (payment.status === PaymentStatus.COMPLETED) return toPaymentResponse(payment);
    if (payment.status !== PaymentStatus.PENDING) {
      throw new ConflictException(
        `This payment was ${payment.status.toLowerCase()}. Please start a new payment.`,
      );
    }

    // Verify the order directly with PayPal before doing anything else.
    const order = await this.callPayPal(() => this.paypal.getOrder(orderId));
    const mismatch = this.orderMismatch(order, payment);
    if (mismatch) {
      this.logger.error(`Refusing to capture PayPal order ${orderId}: ${mismatch}`);
      await this.markClosed(payment.id, PaymentStatus.FAILED, `Order mismatch: ${mismatch}`);
      throw new BadRequestException(`The PayPal order does not match this booking. ${NO_MONEY_TAKEN}`);
    }

    if (order.status === 'COMPLETED') return this.recordCapture(payment, order);
    if (order.status === 'VOIDED') {
      await this.markClosed(payment.id, PaymentStatus.CANCELLED, 'The PayPal order was voided');
      throw new ConflictException(`The PayPal order was voided. ${NO_MONEY_TAKEN}`);
    }
    if (order.status !== 'APPROVED') {
      throw new ConflictException('The payment has not been approved in PayPal yet.');
    }

    // Make sure the booking can still be paid (not cancelled, rescheduled or started).
    // Loaded again: the booking may have changed while PayPal was answering.
    const invalid = await this.bookingInvalidReason(await this.loadPayment(payment.id));
    if (invalid) {
      await this.markClosed(payment.id, PaymentStatus.CANCELLED, invalid);
      throw new ConflictException(`${invalid} ${NO_MONEY_TAKEN}`);
    }

    let captured: PayPalOrder;
    try {
      captured = await this.paypal.captureOrder(orderId, `gearflow-capture-${payment.id}`);
    } catch (error) {
      if (error instanceof PayPalApiError && error.issue === 'ORDER_ALREADY_CAPTURED') {
        captured = await this.callPayPal(() => this.paypal.getOrder(orderId));
      } else if (error instanceof PayPalApiError && error.issue === 'INSTRUMENT_DECLINED') {
        // The order stays usable: the customer can pick another funding source.
        throw new PaymentDeclinedException(
          'Your payment method was declined. Please choose another way to pay.',
          'INSTRUMENT_DECLINED',
        );
      } else if (error instanceof PayPalApiError && error.status === 422) {
        await this.markClosed(payment.id, PaymentStatus.FAILED, `PayPal: ${error.issue ?? error.message}`);
        throw new PaymentDeclinedException(
          `PayPal could not complete the payment (${error.issue ?? 'unprocessable'}). ${NO_MONEY_TAKEN}`,
          error.issue ?? 'UNPROCESSABLE',
        );
      } else {
        throw this.mapPayPalError(error);
      }
    }

    return this.recordCapture(payment, captured);
  }

  // ─── 4. Cancel order ───────────────────────────────────────────────────

  async cancelOrder(orderId: string, user: PublicUser): Promise<PaymentResponse> {
    this.assertConfigured();
    const payment = await this.findOwnPaymentByOrder(orderId, user);
    if (payment.status !== PaymentStatus.PENDING) return toPaymentResponse(payment);
    if (payment.providerCaptureId) {
      throw new ConflictException('This payment is already being processed by PayPal');
    }

    // Double-check with PayPal that nothing was captured.
    let order: PayPalOrder | null = null;
    try {
      order = await this.paypal.getOrder(orderId);
    } catch (error) {
      if (!(error instanceof PayPalApiError && error.status === 404)) throw this.mapPayPalError(error);
    }
    if (order?.status === 'COMPLETED') return this.recordCapture(payment, order);

    await this.markClosed(payment.id, PaymentStatus.CANCELLED, 'Cancelled by the customer at PayPal');
    return toPaymentResponse(await this.loadPayment(payment.id));
  }

  // ─── Test payment (development only) ───────────────────────────────────

  /**
   * Records a simulated, successful payment for the customer's own booking.
   * No PayPal call is made and no money moves. Disabled (404) outside development.
   */
  async completeDemoPayment(bookingId: string, user: PublicUser): Promise<PaymentResponse> {
    // Behave as if the endpoint did not exist, before reading anything.
    if (!this.demoPayments) throw new NotFoundException('Not found');
    const today = todayIn(this.timeZone, this.clock());
    const now = this.clock();

    const payment = await this.prisma.$transaction(async (tx) => {
      // Same lock as a PayPal checkout, so concurrent clicks can't pay twice.
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          payments: { where: { status: { in: [PaymentStatus.PENDING, PaymentStatus.COMPLETED] } } },
          orderItem: { select: { orderId: true } },
        },
      });
      // Only the customer who made the booking can pay for it.
      if (!booking || booking.userId !== user.id) throw new NotFoundException(BOOKING_NOT_FOUND);

      const paid = booking.payments.some((p) => p.status === PaymentStatus.COMPLETED);
      const blocker = paymentBlocker(
        {
          status: booking.status,
          startDate: fromDbDate(booking.startDate),
          endDate: fromDbDate(booking.endDate),
          paid,
          inOrder: Boolean(booking.orderItem),
        },
        today,
      );
      if (blocker) throw new ConflictException(blocker);

      // An unfinished PayPal checkout is closed first. Captures only happen through
      // this API, so a closed payment can never be captured afterwards.
      const open = booking.payments.filter((p) => p.status === PaymentStatus.PENDING);
      if (open.some((p) => p.providerCaptureId)) {
        throw new ConflictException('A payment for this booking is already being processed by PayPal');
      }
      if (open.length > 0) {
        await tx.payment.updateMany({
          where: { id: { in: open.map((p) => p.id) }, status: PaymentStatus.PENDING },
          data: { status: PaymentStatus.CANCELLED, failureReason: 'Replaced by a test payment' },
        });
      }

      const created = await tx.payment.create({
        data: {
          booking: { connect: { id: booking.id } },
          provider: PaymentProvider.DEMO,
          status: PaymentStatus.COMPLETED,
          amount: booking.totalAmount, // from the database, never from the client
          currency: booking.currency,
          paidAt: now,
        },
      });
      await this.confirmPaidBooking(tx, booking.id, now);
      return created;
    });

    this.logger.log(`Test payment ${payment.id} recorded for booking ${bookingId} (no real money)`);
    return toPaymentResponse(await this.loadPayment(payment.id));
  }

  // ─── Read ──────────────────────────────────────────────────────────────

  async findOne(id: string, user: PublicUser): Promise<PaymentResponse> {
    let payment = await this.prisma.payment.findUnique({ where: { id }, include: paymentInclude });
    if (!payment || (!isAdmin(user) && payment.booking.userId !== user.id)) {
      throw new NotFoundException(PAYMENT_NOT_FOUND);
    }

    // A capture PayPal reported as pending (e.g. under review): ask PayPal for news.
    if (payment.status === PaymentStatus.PENDING && payment.providerCaptureId && this.paypal.isConfigured) {
      try {
        const capture = await this.paypal.getCapture(payment.providerCaptureId);
        payment = await this.applyCapture(payment, capture);
      } catch (error) {
        this.logger.warn(`Could not refresh capture ${payment.providerCaptureId}: ${(error as Error).message}`);
      }
    }
    return toPaymentResponse(payment);
  }

  async findAll(query: ListPaymentsQueryDto, user: PublicUser): Promise<Paginated<PaymentResponse>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.PaymentWhereInput = {
      status: query.status,
      bookingId: query.bookingId,
      // Customers only see payments for their own bookings.
      ...(isAdmin(user) ? {} : { booking: { userId: user.id } }),
    };
    // Count and page run in parallel: one round trip instead of BEGIN + 2 queries + COMMIT.
    const [total, payments] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        include: paymentInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { items: payments.map(toPaymentResponse), meta: paginationMeta(page, pageSize, total) };
  }

  // ─── Helpers ───────────────────────────────────────────────────────────

  /** Stores the outcome of a capture and updates the booking. Safe to call repeatedly. */
  private async recordCapture(payment: PaymentWithBooking, order: PayPalOrder): Promise<PaymentResponse> {
    const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
    if (!capture) {
      this.logger.error(`PayPal order ${order.id} has status ${order.status} but no capture`);
      throw new BadGatewayException('PayPal did not confirm the payment. Please check again shortly.');
    }
    if (
      capture.amount &&
      (!payment.amount.equals(capture.amount.value) || capture.amount.currency_code !== payment.currency)
    ) {
      // Should be impossible (the order amount was verified), but never accept silently.
      this.logger.error(
        `Capture ${capture.id} amount ${capture.amount.value} ${capture.amount.currency_code} ≠ payment ${payment.id}`,
      );
    }
    return toPaymentResponse(await this.applyCapture(payment, capture));
  }

  /**
   * PayPal's answer wins over our own record: if the payment was closed here while the
   * capture was running (e.g. cancelled in another tab), money still moved and must be recorded.
   */
  private async applyCapture(payment: PaymentWithBooking, capture: PayPalCapture): Promise<PaymentWithBooking> {
    const now = this.clock();
    switch (capture.status) {
      case 'COMPLETED':
        await this.prisma.$transaction(async (tx) => {
          // Same lock order as everywhere else: booking first, then its payments.
          await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${payment.bookingId}::uuid FOR UPDATE`;
          // Only the first request to record this capture changes anything.
          await tx.payment.updateMany({
            where: { id: payment.id, status: { in: UNCAPTURED } },
            data: {
              status: PaymentStatus.COMPLETED,
              providerCaptureId: capture.id,
              paidAt: now,
              failureReason: null,
            },
          });
          await this.confirmPaidBooking(tx, payment.bookingId, now);
        });
        break;
      case 'PENDING':
        await this.prisma.payment.updateMany({
          where: { id: payment.id, status: { in: UNCAPTURED } },
          data: {
            status: PaymentStatus.PENDING,
            providerCaptureId: capture.id,
            failureReason: `Pending at PayPal${capture.status_details?.reason ? `: ${capture.status_details.reason}` : ''}`,
          },
        });
        break;
      case 'DECLINED':
      case 'FAILED':
        await this.prisma.payment.updateMany({
          where: { id: payment.id, status: PaymentStatus.PENDING },
          data: {
            status: PaymentStatus.FAILED,
            providerCaptureId: capture.id,
            failureReason: `PayPal ${capture.status.toLowerCase()} the payment${
              capture.status_details?.reason ? `: ${capture.status_details.reason}` : ''
            }`,
          },
        });
        break;
      case 'REFUNDED':
      case 'PARTIALLY_REFUNDED':
        await this.prisma.payment.updateMany({
          where: { id: payment.id, status: { in: [PaymentStatus.PENDING, PaymentStatus.COMPLETED] } },
          data: { status: PaymentStatus.REFUNDED, providerCaptureId: capture.id, refundedAt: now },
        });
        break;
    }
    return this.loadPayment(payment.id);
  }

  /** A paid booking is confirmed automatically (PayPal captures and test payments alike). */
  private async confirmPaidBooking(tx: Prisma.TransactionClient, bookingId: string, now: Date): Promise<void> {
    await tx.booking.updateMany({
      where: { id: bookingId, status: BookingStatus.PENDING },
      data: { status: BookingStatus.CONFIRMED, confirmedAt: now },
    });
  }

  /** Compares a PayPal order with our payment record. Returns a reason, or null if it matches. */
  private orderMismatch(
    order: PayPalOrder,
    payment: { id: string; bookingId: string; amount: Prisma.Decimal; currency: string; providerOrderId: string | null },
  ): string | null {
    const unit = order.purchase_units?.[0];
    if (!unit) return 'no purchase unit';
    if (order.purchase_units.length !== 1) return 'unexpected number of purchase units';
    if (order.intent && order.intent !== 'CAPTURE') return `unexpected intent ${order.intent}`;
    if (payment.providerOrderId && payment.providerOrderId !== order.id) return 'different order ID';
    if (unit.custom_id && unit.custom_id !== payment.id) return 'order belongs to another payment';
    if (unit.reference_id && unit.reference_id !== payment.bookingId) return 'order belongs to another booking';
    if (unit.amount.currency_code !== payment.currency) {
      return `currency ${unit.amount.currency_code} instead of ${payment.currency}`;
    }
    if (!payment.amount.equals(unit.amount.value)) {
      return `amount ${unit.amount.value} instead of ${payment.amount.toFixed(2)}`;
    }
    return null;
  }

  private async bookingInvalidReason(payment: PaymentWithBooking): Promise<string | null> {
    const { booking } = payment;
    const otherCompleted = await this.prisma.payment.count({
      where: { bookingId: booking.id, status: PaymentStatus.COMPLETED, id: { not: payment.id } },
    });
    const blocker = paymentBlocker(
      {
        status: booking.status,
        startDate: fromDbDate(booking.startDate),
        endDate: fromDbDate(booking.endDate),
        paid: otherCompleted > 0,
        inOrder: Boolean(booking.orderItem),
      },
      todayIn(this.timeZone, this.clock()),
    );
    if (blocker) return blocker;
    if (!booking.totalAmount.equals(payment.amount) || booking.currency !== payment.currency) {
      return 'The booking was changed after the payment was started. Please pay again.';
    }
    return null;
  }

  private async findOwnPaymentByOrder(orderId: string, user: PublicUser): Promise<PaymentWithBooking> {
    const payment = await this.prisma.payment.findUnique({
      where: { provider_providerOrderId: { provider: PaymentProvider.PAYPAL, providerOrderId: orderId } },
      include: paymentInclude,
    });
    // Orders can only be captured or cancelled by the customer who created them.
    if (!payment || payment.booking.userId !== user.id) throw new NotFoundException(PAYMENT_NOT_FOUND);
    return payment;
  }

  private loadPayment(id: string): Promise<PaymentWithBooking> {
    return this.prisma.payment.findUniqueOrThrow({ where: { id }, include: paymentInclude });
  }

  /** Moves a still-pending payment to a final state (no-op if it changed meanwhile). */
  private async markClosed(id: string, status: PaymentStatus, reason: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id, status: PaymentStatus.PENDING },
      data: { status, failureReason: reason },
    });
  }

  private assertConfigured(): void {
    if (!this.paypal.isConfigured) throw new ServiceUnavailableException(NOT_CONFIGURED);
  }

  private async callPayPal<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      throw this.mapPayPalError(error);
    }
  }

  private mapPayPalError(error: unknown): Error {
    if (error instanceof HttpException) return error;
    if (error instanceof PayPalNotConfiguredError) return new ServiceUnavailableException(NOT_CONFIGURED);
    if (error instanceof PayPalApiError) {
      if (error.status === 404) return new NotFoundException('The PayPal order was not found');
      if (error.status === 401 || error.status === 403) {
        this.logger.error('PayPal rejected our credentials. Check PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET.');
        return new ServiceUnavailableException(NOT_CONFIGURED);
      }
      return new BadGatewayException('PayPal is not responding. Please try again in a moment.');
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
