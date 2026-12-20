import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../database/prisma.service.js';
import { Prisma, Role } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';
import { PaymentsService } from './payments.service.js';
import { PayPalApiError, type PayPalClient } from './paypal/paypal.client.js';
import type { PayPalOrder } from './paypal/paypal.types.js';

const TODAY = '2026-12-02';
const customer = { id: 'cust-1', role: Role.CUSTOMER } as PublicUser;
const stranger = { id: 'cust-2', role: Role.CUSTOMER } as PublicUser;
const admin = { id: 'admin-1', role: Role.ADMIN } as PublicUser;
const BOOKING_ID = '0193f6a0-1234-7abc-8def-0123456789ab';
const ORDER_ID = '5O190127TN364715T';
const d = (date: string) => new Date(`${date}T00:00:00.000Z`);

const booking = (overrides: Record<string, unknown> = {}) => ({
  id: BOOKING_ID,
  userId: customer.id,
  status: 'PENDING',
  startDate: d('2026-12-10'),
  endDate: d('2026-12-12'),
  quantity: 2,
  totalAmount: new Prisma.Decimal('153.00'),
  currency: 'EUR',
  product: { id: 'prod-1', name: 'Drill' },
  user: { id: customer.id, email: 'c@example.com', firstName: 'Cara', lastName: 'C' },
  payments: [],
  ...overrides,
});

const payment = (overrides: Record<string, unknown> = {}) => ({
  id: 'pay-1',
  bookingId: BOOKING_ID,
  provider: 'PAYPAL',
  providerOrderId: ORDER_ID,
  providerCaptureId: null,
  status: 'PENDING',
  amount: new Prisma.Decimal('153.00'),
  currency: 'EUR',
  failureReason: null,
  paidAt: null,
  refundedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  booking: booking(),
  ...overrides,
});

const order = (overrides: Partial<PayPalOrder> & { value?: string; captureStatus?: string } = {}): PayPalOrder => {
  const { value = '153.00', captureStatus, ...rest } = overrides;
  return {
    id: ORDER_ID,
    status: 'APPROVED',
    intent: 'CAPTURE',
    purchase_units: [
      {
        reference_id: BOOKING_ID,
        custom_id: 'pay-1',
        amount: { currency_code: 'EUR', value },
        ...(captureStatus
          ? {
              payments: {
                captures: [
                  { id: 'CAPTURE123', status: captureStatus as 'COMPLETED', amount: { currency_code: 'EUR', value } },
                ],
              },
            }
          : {}),
      },
    ],
    ...rest,
  };
};

function setup({ configured = true, demo = false } = {}) {
  const prisma = {
    booking: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    payment: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
  );
  const paypal = {
    isConfigured: configured,
    publicClientId: configured ? 'public-id' : null,
    createOrder: vi.fn(),
    getOrder: vi.fn(),
    captureOrder: vi.fn(),
    getCapture: vi.fn(),
  };
  const service = new PaymentsService(
    prisma as unknown as PrismaService,
    paypal as unknown as PayPalClient,
    {
      get: (key: string) => (key === 'DEMO_PAYMENTS_ENABLED' ? demo : 'UTC'),
    } as unknown as ConfigService as never,
    () => new Date(`${TODAY}T12:00:00Z`),
  );
  const logger = (service as unknown as { logger: { error: () => void; log: () => void } }).logger;
  vi.spyOn(logger, 'error').mockImplementation(() => undefined);
  vi.spyOn(logger, 'log').mockImplementation(() => undefined);
  return { service, prisma, paypal };
}

describe('PaymentsService', () => {
  describe('config', () => {
    it('exposes only the public client ID', () => {
      expect(setup().service.config()).toEqual({
        enabled: true,
        clientId: 'public-id',
        currency: 'EUR',
        environment: 'sandbox',
        demoPayments: false,
      });
      expect(setup({ configured: false }).service.config()).toMatchObject({ enabled: false, clientId: null });
    });
  });

  describe('createOrder', () => {
    function withBooking(overrides: Record<string, unknown> = {}) {
      const ctx = setup();
      ctx.prisma.booking.findUnique.mockResolvedValue(booking(overrides));
      ctx.prisma.booking.findUniqueOrThrow.mockResolvedValue({ id: BOOKING_ID, product: { name: 'Drill' } });
      ctx.prisma.payment.create.mockImplementation(({ data }) =>
        Promise.resolve({ ...payment({ providerOrderId: null }), amount: data.amount, currency: data.currency }),
      );
      ctx.paypal.createOrder.mockResolvedValue(order({ status: 'CREATED' }));
      return ctx;
    }

    it('uses the booking total from the database and stores the PayPal order ID', async () => {
      const { service, prisma, paypal } = withBooking();

      const result = await service.createOrder(BOOKING_ID, customer);

      expect(prisma.$queryRaw.mock.calls[0][0].join('?')).toContain('FOR UPDATE');
      expect(prisma.payment.create.mock.calls[0][0].data).toMatchObject({
        status: 'PENDING',
        provider: 'PAYPAL',
        currency: 'EUR',
      });
      expect(prisma.payment.create.mock.calls[0][0].data.amount.toFixed(2)).toBe('153.00');
      expect(paypal.createOrder).toHaveBeenCalledWith(
        expect.objectContaining({ bookingId: BOOKING_ID, paymentId: 'pay-1', amount: '153.00', currency: 'EUR' }),
        'gearflow-order-pay-1',
      );
      expect(prisma.payment.update).toHaveBeenCalledWith({
        where: { id: 'pay-1' },
        data: { providerOrderId: ORDER_ID },
      });
      expect(result).toEqual({ paymentId: 'pay-1', orderId: ORDER_ID, amount: '153.00', currency: 'EUR' });
    });

    it("refuses other customers' bookings", async () => {
      const { service, paypal } = withBooking();
      await expect(service.createOrder(BOOKING_ID, stranger)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.createOrder(BOOKING_ID, admin)).rejects.toBeInstanceOf(NotFoundException);
      expect(paypal.createOrder).not.toHaveBeenCalled();
    });

    it('prevents paying a booking twice', async () => {
      const { service, paypal, prisma } = withBooking({ payments: [payment({ status: 'COMPLETED' })] });
      await expect(service.createOrder(BOOKING_ID, customer)).rejects.toThrow('This booking has already been paid');
      expect(prisma.payment.create).not.toHaveBeenCalled();
      expect(paypal.createOrder).not.toHaveBeenCalled();
    });

    it('reuses an open payment for the same amount instead of creating another', async () => {
      const open = payment();
      const { service, prisma, paypal } = withBooking({ payments: [open] });
      paypal.createOrder.mockResolvedValue(order({ status: 'APPROVED' }));

      const result = await service.createOrder(BOOKING_ID, customer);

      expect(prisma.payment.create).not.toHaveBeenCalled();
      expect(paypal.createOrder.mock.calls[0][1]).toBe('gearflow-order-pay-1'); // same idempotency key
      expect(result.orderId).toBe(ORDER_ID);
    });

    it('replaces an open payment whose amount no longer matches the booking', async () => {
      const { service, prisma } = withBooking({
        payments: [payment({ id: 'old', amount: new Prisma.Decimal('100.00') })],
      });

      await service.createOrder(BOOKING_ID, customer);

      expect(prisma.payment.update).toHaveBeenCalledWith({
        where: { id: 'old' },
        data: { status: 'CANCELLED', failureReason: 'Replaced: the booking total changed' },
      });
      expect(prisma.payment.create).toHaveBeenCalled();
    });

    it.each([
      [{ status: 'CANCELLED' }, 'A cancelled booking cannot be paid'],
      [{ status: 'COMPLETED' }, 'A completed booking cannot be paid'],
      [{ startDate: d('2026-12-01') }, /already started/],
    ])('refuses bookings that cannot be paid (%o)', async (overrides, message) => {
      const { service, paypal } = withBooking(overrides);
      await expect(service.createOrder(BOOKING_ID, customer)).rejects.toThrow(message);
      expect(paypal.createOrder).not.toHaveBeenCalled();
    });

    it('rejects an order whose amount differs from the booking', async () => {
      const { service, paypal, prisma } = withBooking();
      paypal.createOrder.mockResolvedValue(order({ status: 'CREATED', value: '1.00' }));

      await expect(service.createOrder(BOOKING_ID, customer)).rejects.toThrow(/unexpected order/);
      expect(prisma.payment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }),
      );
    });

    it('returns 503 when PayPal is not configured', async () => {
      const { service } = setup({ configured: false });
      await expect(service.createOrder(BOOKING_ID, customer)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('captureOrder', () => {
    function withPayment(overrides: Record<string, unknown> = {}) {
      const ctx = setup();
      const row = payment(overrides);
      ctx.prisma.payment.findUnique.mockResolvedValue(row);
      ctx.prisma.payment.findUniqueOrThrow.mockResolvedValue(row);
      ctx.paypal.getOrder.mockResolvedValue(order());
      ctx.paypal.captureOrder.mockResolvedValue(order({ status: 'COMPLETED', captureStatus: 'COMPLETED' }));
      return ctx;
    }

    it('verifies the order with PayPal, captures once and confirms the booking', async () => {
      const { service, prisma, paypal } = withPayment();

      await service.captureOrder(ORDER_ID, customer);

      expect(paypal.getOrder).toHaveBeenCalledWith(ORDER_ID);
      expect(paypal.captureOrder).toHaveBeenCalledWith(ORDER_ID, 'gearflow-capture-pay-1');
      expect(prisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay-1', status: { in: ['PENDING', 'CANCELLED', 'FAILED'] } },
        data: expect.objectContaining({ status: 'COMPLETED', providerCaptureId: 'CAPTURE123', paidAt: expect.any(Date) }),
      });
      expect(prisma.booking.updateMany).toHaveBeenCalledWith({
        where: { id: BOOKING_ID, status: 'PENDING' },
        data: { status: 'CONFIRMED', confirmedAt: expect.any(Date) },
      });
    });

    it('locks the booking before recording the capture, like every other booking change', async () => {
      const { service, prisma } = withPayment();

      await service.captureOrder(ORDER_ID, customer);

      const lock = prisma.$queryRaw.mock.calls.findIndex((c) => String(c[0]).includes('FROM bookings'));
      expect(lock).toBeGreaterThanOrEqual(0);
      expect(prisma.$queryRaw.mock.invocationCallOrder[lock]).toBeLessThan(
        prisma.payment.updateMany.mock.invocationCallOrder[0],
      );
    });

    it('never captures an already completed payment again', async () => {
      const { service, paypal } = withPayment({ status: 'COMPLETED', providerCaptureId: 'CAPTURE123' });

      const result = await service.captureOrder(ORDER_ID, customer);

      expect(result.status).toBe('COMPLETED');
      expect(paypal.getOrder).not.toHaveBeenCalled();
      expect(paypal.captureOrder).not.toHaveBeenCalled();
    });

    it('treats ORDER_ALREADY_CAPTURED as success by re-reading the order', async () => {
      const { service, paypal, prisma } = withPayment();
      paypal.captureOrder.mockRejectedValue(new PayPalApiError('already', 422, 'ORDER_ALREADY_CAPTURED'));
      paypal.getOrder
        .mockResolvedValueOnce(order())
        .mockResolvedValueOnce(order({ status: 'COMPLETED', captureStatus: 'COMPLETED' }));

      await service.captureOrder(ORDER_ID, customer);

      expect(prisma.payment.updateMany.mock.calls[0][0].data.status).toBe('COMPLETED');
    });

    it.each([
      ['a different amount', order({ value: '1.00' })],
      ['a different currency', { ...order(), purchase_units: [{ ...order().purchase_units[0], amount: { currency_code: 'USD', value: '153.00' } }] }],
      ['another booking', { ...order(), purchase_units: [{ ...order().purchase_units[0], reference_id: 'other' }] }],
      ['another payment', { ...order(), purchase_units: [{ ...order().purchase_units[0], custom_id: 'pay-x' }] }],
    ])('refuses to capture an order with %s', async (_label, paypalOrder) => {
      const { service, paypal, prisma } = withPayment();
      paypal.getOrder.mockResolvedValue(paypalOrder);

      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toBeInstanceOf(BadRequestException);
      expect(paypal.captureOrder).not.toHaveBeenCalled();
      expect(prisma.payment.updateMany.mock.calls[0][0].data.status).toBe('FAILED');
    });

    it("hides other customers' orders", async () => {
      const { service, paypal } = withPayment();
      await expect(service.captureOrder(ORDER_ID, stranger)).rejects.toBeInstanceOf(NotFoundException);
      expect(paypal.getOrder).not.toHaveBeenCalled();
    });

    it('does not capture before the customer approved the order', async () => {
      const { service, paypal } = withPayment();
      paypal.getOrder.mockResolvedValue(order({ status: 'CREATED' }));
      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toThrow(/not been approved/);
      expect(paypal.captureOrder).not.toHaveBeenCalled();
    });

    it('refuses payment for a booking that was cancelled meanwhile', async () => {
      const { service, paypal, prisma } = withPayment({ booking: booking({ status: 'CANCELLED' }) });

      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toThrow(/No money was taken/);
      expect(paypal.captureOrder).not.toHaveBeenCalled();
      expect(prisma.payment.updateMany.mock.calls[0][0].data.status).toBe('CANCELLED');
    });

    it('refuses payment when the booking total changed after the order was created', async () => {
      const { service, paypal } = withPayment({ booking: booking({ totalAmount: new Prisma.Decimal('200.00') }) });
      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toThrow(/changed after the payment/);
      expect(paypal.captureOrder).not.toHaveBeenCalled();
    });

    it('refuses when another payment already completed for the booking', async () => {
      const { service, paypal, prisma } = withPayment();
      prisma.payment.count.mockResolvedValue(1);
      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toThrow(/already been paid/);
      expect(paypal.captureOrder).not.toHaveBeenCalled();
    });

    it('keeps the payment open when the card is declined so the customer can retry', async () => {
      const { service, paypal, prisma } = withPayment();
      paypal.captureOrder.mockRejectedValue(new PayPalApiError('declined', 422, 'INSTRUMENT_DECLINED'));

      const error = (await service.captureOrder(ORDER_ID, customer).catch((e: unknown) => e)) as UnprocessableEntityException;
      expect(error.getStatus()).toBe(422);
      expect(error.getResponse()).toMatchObject({ code: 'INSTRUMENT_DECLINED' });
      expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    });

    it('marks the payment failed when PayPal declines the capture', async () => {
      const { service, paypal, prisma } = withPayment();
      paypal.captureOrder.mockResolvedValue(order({ status: 'COMPLETED', captureStatus: 'DECLINED' }));

      await service.captureOrder(ORDER_ID, customer);

      expect(prisma.payment.updateMany.mock.calls[0][0].data).toMatchObject({
        status: 'FAILED',
        providerCaptureId: 'CAPTURE123',
      });
      expect(prisma.booking.updateMany).not.toHaveBeenCalled();
    });

    it('keeps the payment pending when PayPal holds the capture for review', async () => {
      const { service, paypal, prisma } = withPayment();
      paypal.captureOrder.mockResolvedValue(order({ status: 'COMPLETED', captureStatus: 'PENDING' }));

      await service.captureOrder(ORDER_ID, customer);

      expect(prisma.payment.updateMany.mock.calls[0][0].data).toMatchObject({
        status: 'PENDING',
        providerCaptureId: 'CAPTURE123',
      });
      expect(prisma.booking.updateMany).not.toHaveBeenCalled();
    });

    it('rejects retrying a cancelled or failed payment', async () => {
      const { service, paypal } = withPayment({ status: 'CANCELLED' });
      await expect(service.captureOrder(ORDER_ID, customer)).rejects.toBeInstanceOf(ConflictException);
      expect(paypal.getOrder).not.toHaveBeenCalled();
    });
  });

  describe('cancelOrder', () => {
    it('marks an open payment as cancelled after checking PayPal', async () => {
      const { service, prisma, paypal } = setup();
      prisma.payment.findUnique.mockResolvedValue(payment());
      prisma.payment.findUniqueOrThrow.mockResolvedValue(payment({ status: 'CANCELLED' }));
      paypal.getOrder.mockResolvedValue(order({ status: 'CREATED' }));

      const result = await service.cancelOrder(ORDER_ID, customer);

      expect(prisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay-1', status: 'PENDING' },
        data: { status: 'CANCELLED', failureReason: 'Cancelled by the customer at PayPal' },
      });
      expect(result.status).toBe('CANCELLED');
    });

    it('records the payment instead if PayPal already captured it', async () => {
      const { service, prisma, paypal } = setup();
      prisma.payment.findUnique.mockResolvedValue(payment());
      prisma.payment.findUniqueOrThrow.mockResolvedValue(payment({ status: 'COMPLETED' }));
      paypal.getOrder.mockResolvedValue(order({ status: 'COMPLETED', captureStatus: 'COMPLETED' }));

      await service.cancelOrder(ORDER_ID, customer);

      expect(prisma.payment.updateMany.mock.calls[0][0].data.status).toBe('COMPLETED');
    });

    it('leaves completed payments untouched', async () => {
      const { service, prisma, paypal } = setup();
      prisma.payment.findUnique.mockResolvedValue(payment({ status: 'COMPLETED' }));
      await service.cancelOrder(ORDER_ID, customer);
      expect(paypal.getOrder).not.toHaveBeenCalled();
      expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('reading payments', () => {
    it("lets owners and admins see a payment, but not other customers", async () => {
      const { service, prisma } = setup();
      prisma.payment.findUnique.mockResolvedValue(payment({ status: 'COMPLETED' }));

      await expect(service.findOne('pay-1', customer)).resolves.toMatchObject({ amount: '153.00' });
      await expect(service.findOne('pay-1', admin)).resolves.toBeDefined();
      await expect(service.findOne('pay-1', stranger)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refreshes a pending capture from PayPal', async () => {
      const { service, prisma, paypal } = setup();
      prisma.payment.findUnique.mockResolvedValue(payment({ providerCaptureId: 'CAPTURE123' }));
      prisma.payment.findUniqueOrThrow.mockResolvedValue(payment({ status: 'COMPLETED' }));
      paypal.getCapture.mockResolvedValue({ id: 'CAPTURE123', status: 'COMPLETED' });

      const result = await service.findOne('pay-1', customer);

      expect(paypal.getCapture).toHaveBeenCalledWith('CAPTURE123');
      expect(result.status).toBe('COMPLETED');
    });

    it("limits customers' payment history to their own bookings", async () => {
      const { service, prisma } = setup();
      prisma.payment.count.mockResolvedValue(0);
      prisma.payment.findMany.mockResolvedValue([]);

      await service.findAll({}, customer);
      expect(prisma.payment.findMany.mock.calls[0][0].where).toEqual({
        status: undefined,
        bookingId: undefined,
        booking: { userId: customer.id },
      });

      await service.findAll({}, admin);
      expect(prisma.payment.findMany.mock.calls[1][0].where.booking).toBeUndefined();
    });
  });
  describe('completeDemoPayment (test payments)', () => {
    const PAID_AT = new Date(`${TODAY}T12:00:00Z`);

    function withBooking(overrides: Record<string, unknown> = {}, opts: { demo?: boolean; configured?: boolean } = {}) {
      const ctx = setup({ demo: true, ...opts });
      ctx.prisma.booking.findUnique.mockResolvedValue(booking(overrides));
      ctx.prisma.payment.create.mockResolvedValue({ id: 'demo-pay' });
      ctx.prisma.payment.findUniqueOrThrow.mockResolvedValue(
        payment({
          id: 'demo-pay',
          provider: 'DEMO',
          providerOrderId: null,
          status: 'COMPLETED',
          paidAt: PAID_AT,
          booking: booking({ status: 'CONFIRMED' }),
        }),
      );
      return ctx;
    }

    function expectNothingWritten(ctx: ReturnType<typeof setup>) {
      expect(ctx.prisma.payment.create).not.toHaveBeenCalled();
      expect(ctx.prisma.payment.updateMany).not.toHaveBeenCalled();
      expect(ctx.prisma.booking.updateMany).not.toHaveBeenCalled();
    }

    it('is unavailable (404) unless enabled, without touching the database', async () => {
      const ctx = withBooking({}, { demo: false });

      await expect(ctx.service.completeDemoPayment(BOOKING_ID, customer)).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.prisma.$transaction).not.toHaveBeenCalled();
      expect(ctx.prisma.booking.findUnique).not.toHaveBeenCalled();
      expectNothingWritten(ctx);
      expect(ctx.service.config().demoPayments).toBe(false);
    });

    it('treats any value other than true as disabled', async () => {
      // A stray truthy string must never enable test payments.
      const ctx = setup({ demo: 'true' as unknown as boolean });
      await expect(ctx.service.completeDemoPayment(BOOKING_ID, customer)).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.service.config().demoPayments).toBe(false);
    });

    it('records a completed DEMO payment with the database amount and confirms the booking', async () => {
      const ctx = withBooking();

      const result = await ctx.service.completeDemoPayment(BOOKING_ID, customer);

      expect(ctx.prisma.$queryRaw).toHaveBeenCalled(); // booking row locked
      expect(ctx.prisma.payment.create).toHaveBeenCalledWith({
        data: {
          booking: { connect: { id: BOOKING_ID } },
          provider: 'DEMO',
          status: 'COMPLETED',
          amount: new Prisma.Decimal('153.00'),
          currency: 'EUR',
          paidAt: PAID_AT,
        },
      });
      // Same auto-confirmation as a PayPal capture.
      expect(ctx.prisma.booking.updateMany).toHaveBeenCalledWith({
        where: { id: BOOKING_ID, status: 'PENDING' },
        data: { status: 'CONFIRMED', confirmedAt: PAID_AT },
      });
      expect(result).toMatchObject({ status: 'COMPLETED', provider: 'DEMO', testPayment: true });
      expect(result.booking.status).toBe('CONFIRMED');
      expect(ctx.service.config().demoPayments).toBe(true);
    });

    it('never contacts PayPal, even when PayPal is configured', async () => {
      const ctx = withBooking({}, { configured: true });
      await ctx.service.completeDemoPayment(BOOKING_ID, customer);

      expect(ctx.paypal.createOrder).not.toHaveBeenCalled();
      expect(ctx.paypal.getOrder).not.toHaveBeenCalled();
      expect(ctx.paypal.captureOrder).not.toHaveBeenCalled();
      expect(ctx.paypal.getCapture).not.toHaveBeenCalled();
    });

    it('works without PayPal credentials', async () => {
      const ctx = withBooking({}, { configured: false });
      await expect(ctx.service.completeDemoPayment(BOOKING_ID, customer)).resolves.toMatchObject({
        testPayment: true,
      });
    });

    it.each([
      ['another customer', stranger],
      ['an admin', admin],
    ])('refuses %s (only the booking owner can pay)', async (_label, user) => {
      const ctx = withBooking();
      await expect(ctx.service.completeDemoPayment(BOOKING_ID, user)).rejects.toBeInstanceOf(NotFoundException);
      expectNothingWritten(ctx);
    });

    it('refuses a booking that does not exist', async () => {
      const ctx = withBooking();
      ctx.prisma.booking.findUnique.mockResolvedValue(null);
      await expect(ctx.service.completeDemoPayment(BOOKING_ID, customer)).rejects.toBeInstanceOf(NotFoundException);
      expectNothingWritten(ctx);
    });

    it.each([
      ['already paid', { payments: [payment({ status: 'COMPLETED', provider: 'DEMO' })] }, /already been paid/],
      ['cancelled', { status: 'CANCELLED' }, /cancelled booking cannot be paid/],
      ['completed', { status: 'COMPLETED' }, /completed booking cannot be paid/],
      ['active', { status: 'ACTIVE' }, /active booking cannot be paid/],
      ['already started', { startDate: d('2026-12-01') }, /already started/],
    ])('applies the normal payment rules: refuses a booking that is %s', async (_label, overrides, message) => {
      const ctx = withBooking(overrides);
      const error = await ctx.service.completeDemoPayment(BOOKING_ID, customer).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toMatch(message);
      expectNothingWritten(ctx);
    });

    it('pays a confirmed (unpaid) booking without changing its status', async () => {
      const ctx = withBooking({ status: 'CONFIRMED' });
      await ctx.service.completeDemoPayment(BOOKING_ID, customer);
      expect(ctx.prisma.payment.create).toHaveBeenCalled();
      // The update only ever moves PENDING bookings, so CONFIRMED stays CONFIRMED.
      expect(ctx.prisma.booking.updateMany.mock.calls[0][0].where.status).toBe('PENDING');
    });

    it('closes an unfinished PayPal checkout so it can never be captured later', async () => {
      const ctx = withBooking({ payments: [payment({ id: 'open-paypal' })] });

      await ctx.service.completeDemoPayment(BOOKING_ID, customer);

      expect(ctx.prisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['open-paypal'] }, status: 'PENDING' },
        data: { status: 'CANCELLED', failureReason: 'Replaced by a test payment' },
      });
      expect(ctx.prisma.payment.create).toHaveBeenCalled();
    });

    it('refuses while PayPal is already processing a capture', async () => {
      const ctx = withBooking({ payments: [payment({ providerCaptureId: 'CAPTURE123' })] });
      await expect(ctx.service.completeDemoPayment(BOOKING_ID, customer)).rejects.toBeInstanceOf(ConflictException);
      expectNothingWritten(ctx);
    });
  });
});
