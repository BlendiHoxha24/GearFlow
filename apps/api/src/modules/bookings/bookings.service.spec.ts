import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../database/prisma.service.js';
import { BookingStatus, Prisma, Role } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';
import { BookingsService } from './bookings.service.js';

const TODAY = '2026-12-02';
const customer = { id: 'cust-1', role: Role.CUSTOMER } as PublicUser;
const otherCustomer = { id: 'cust-2', role: Role.CUSTOMER } as PublicUser;
const admin = { id: 'admin-1', role: Role.ADMIN } as PublicUser;

const PRODUCT_ID = '0193f6a0-1234-7abc-8def-0123456789ab';
const product = {
  id: PRODUCT_ID,
  status: 'ACTIVE',
  quantity: 3,
  dailyRate: new Prisma.Decimal('25.50'),
  depositAmount: new Prisma.Decimal('100'),
  currency: 'EUR',
};

const d = (date: string) => new Date(`${date}T00:00:00.000Z`);

function bookingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'book-1',
    userId: customer.id,
    productId: PRODUCT_ID,
    startDate: d('2026-12-10'),
    endDate: d('2026-12-12'),
    quantity: 1,
    status: BookingStatus.PENDING,
    dailyRate: new Prisma.Decimal('25.50'),
    totalAmount: new Prisma.Decimal('76.50'),
    depositAmount: new Prisma.Decimal('100'),
    currency: 'EUR',
    notes: null,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    product: { id: PRODUCT_ID, name: 'Drill', slug: 'drill', brand: null, model: null, status: 'ACTIVE', images: [] },
    user: { id: customer.id, email: 'c@example.com', firstName: 'Cara', lastName: 'Customer' },
    payments: [],
    ...overrides,
  };
}

function setup() {
  const prisma = {
    product: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
    booking: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $queryRaw: vi.fn().mockResolvedValue([]),
    $transaction: vi.fn(),
  };
  // Interactive transactions run the callback with the same client; array form runs all.
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
  );
  const config = { get: () => 'UTC' } as unknown as ConfigService;
  const service = new BookingsService(
    prisma as unknown as PrismaService,
    config as never,
    () => new Date(`${TODAY}T12:00:00Z`),
  );
  return { service, prisma };
}

const createDto = { productId: PRODUCT_ID, startDate: '2026-12-10', endDate: '2026-12-12', quantity: 2 };

async function errorOf(promise: Promise<unknown>) {
  return promise.then(
    () => {
      throw new Error('expected an error');
    },
    (e: unknown) => e as Error & { getResponse?: () => unknown },
  );
}

describe('BookingsService', () => {
  describe('create', () => {
    it('calculates the price on the server and stores the daily rate snapshot', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.create.mockImplementation(({ data }) => Promise.resolve(bookingRow(data)));

      await service.create({ ...createDto, notes: 'Pick up at 9' }, customer);

      const data = prisma.booking.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        user: { connect: { id: customer.id } },
        product: { connect: { id: PRODUCT_ID } },
        startDate: d('2026-12-10'),
        endDate: d('2026-12-12'),
        quantity: 2,
        status: 'PENDING',
        currency: 'EUR',
        notes: 'Pick up at 9',
      });
      expect(data.dailyRate.toFixed(2)).toBe('25.50');
      expect(data.totalAmount.toFixed(2)).toBe('153.00'); // 25.50 × 3 days × 2
      expect(data.depositAmount.toFixed(2)).toBe('200.00');
    });

    it('locks the product row inside a transaction before checking availability', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.create.mockResolvedValue(bookingRow());

      await service.create(createDto, customer);

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), expect.any(Object));
      const sql = prisma.$queryRaw.mock.calls[0][0].join('?');
      expect(sql).toContain('FOR UPDATE');
      expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.booking.findMany.mock.invocationCallOrder[0],
      );
    });

    it('only counts reserving bookings that overlap the requested period', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.create.mockResolvedValue(bookingRow());

      await service.create(createDto, customer);

      expect(prisma.booking.findMany.mock.calls[0][0].where).toEqual({
        productId: PRODUCT_ID,
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
        startDate: { lte: d('2026-12-12') },
        endDate: { gte: d('2026-12-10') },
      });
    });

    it('rejects bookings that would exceed the available quantity', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product); // 3 units
      prisma.booking.findMany.mockResolvedValue([
        { startDate: d('2026-12-09'), endDate: d('2026-12-11'), quantity: 2 },
      ]);

      const error = await errorOf(service.create(createDto, customer)); // wants 2, 1 free
      expect(error).toBeInstanceOf(ConflictException);
      expect(error.getResponse?.()).toMatchObject({
        message: 'Only 1 unit is available for the selected dates',
        available: 1,
      });
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('allows a booking that fits next to existing ones', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.findMany.mockResolvedValue([
        { startDate: d('2026-12-10'), endDate: d('2026-12-10'), quantity: 1 },
        { startDate: d('2026-12-12'), endDate: d('2026-12-12'), quantity: 1 },
      ]);
      prisma.booking.create.mockResolvedValue(bookingRow());

      await expect(service.create(createDto, customer)).resolves.toBeDefined();
    });

    it('reports a fully booked product', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.findMany.mockResolvedValue([
        { startDate: d('2026-12-01'), endDate: d('2026-12-31'), quantity: 3 },
      ]);
      await expect(service.create({ ...createDto, quantity: 1 }, customer)).rejects.toThrow(
        'This product is fully booked for the selected dates',
      );
    });

    it('rejects a quantity above the product stock', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      await expect(service.create({ ...createDto, quantity: 4 }, customer)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.booking.findMany).not.toHaveBeenCalled();
    });

    it('rejects inactive or missing products', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue({ ...product, status: 'INACTIVE' });
      await expect(service.create(createDto, customer)).rejects.toThrow(BadRequestException);

      prisma.product.findUnique.mockResolvedValue(null);
      await expect(service.create(createDto, customer)).rejects.toThrow(BadRequestException);
    });

    it('rejects past dates before opening a transaction', async () => {
      const { service, prisma } = setup();
      await expect(
        service.create({ ...createDto, startDate: '2026-12-01' }, customer),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('defaults the quantity to 1', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(product);
      prisma.booking.create.mockResolvedValue(bookingRow());
      await service.create({ productId: PRODUCT_ID, startDate: '2026-12-10', endDate: '2026-12-10' }, customer);
      expect(prisma.booking.create.mock.calls[0][0].data.quantity).toBe(1);
    });
  });

  describe('authorization', () => {
    it('limits customers to their own bookings in lists', () => {
      const { service } = setup();
      expect(service.buildWhere({ status: 'PENDING' }, customer)).toEqual({
        userId: customer.id,
        status: 'PENDING',
      });
      expect(service.buildWhere({}, admin).userId).toBeUndefined();
    });

    it('only lets admins search by customer', () => {
      const { service } = setup();
      expect(service.buildWhere({ q: 'cara' }, admin).OR).toHaveLength(4);
      expect(service.buildWhere({ q: 'cara' }, customer).OR).toEqual([
        { product: { name: { contains: 'cara', mode: 'insensitive' } } },
      ]);
    });

    it("hides other customers' bookings as not found", async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());

      await expect(service.findOne('book-1', otherCustomer)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.cancel('book-1', otherCustomer)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.update('book-1', { notes: 'x' }, otherCustomer)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lets owners and admins view a booking, with role-specific permissions', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());

      const own = await service.findOne('book-1', customer);
      expect(own.permissions).toEqual({ cancel: true, edit: true, pay: true, transitions: [] });
      expect(own.reference).toMatch(/^GF-/);

      const asAdmin = await service.findOne('book-1', admin);
      expect(asAdmin.permissions.transitions).toEqual(['CONFIRMED']);
      // Admins viewing a customer's booking cannot pay for it.
      expect(asAdmin.permissions.pay).toBe(false);
    });

    it('forbids customers from changing the status via PATCH', async () => {
      const { service } = setup();
      await expect(
        service.update('book-1', { status: BookingStatus.CONFIRMED }, customer),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('status changes', () => {
    it('lets an admin confirm a pending booking and records the time', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());
      prisma.booking.update.mockResolvedValue(bookingRow({ status: 'CONFIRMED' }));

      await service.update('book-1', { status: BookingStatus.CONFIRMED }, admin);

      expect(prisma.booking.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'book-1' },
          data: { status: 'CONFIRMED', confirmedAt: new Date(`${TODAY}T12:00:00Z`) },
        }),
      );
    });

    it('rejects invalid transitions', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ status: 'COMPLETED' }));
      await expect(
        service.update('book-1', { status: BookingStatus.ACTIVE }, admin),
      ).rejects.toThrow('A completed booking cannot be changed to active');
      expect(prisma.booking.update).not.toHaveBeenCalled();
    });

    it('lets customers cancel before the start date', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ status: 'CONFIRMED' }));
      prisma.booking.update.mockResolvedValue(bookingRow({ status: 'CANCELLED' }));

      const result = await service.cancel('book-1', customer);

      expect(result.status).toBe('CANCELLED');
      expect(prisma.booking.update.mock.calls[0][0].data).toMatchObject({
        status: 'CANCELLED',
        cancelledAt: expect.any(Date),
      });
    });

    it('stops customers cancelling once the rental has started', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(
        bookingRow({ status: 'CONFIRMED', startDate: d(TODAY) }),
      );
      await expect(service.cancel('book-1', customer)).rejects.toBeInstanceOf(ConflictException);
    });

    it.each([
      ['cancelling', (s: BookingsService) => s.cancel('book-1', customer)],
      ['editing', (s: BookingsService) => s.update('book-1', { notes: 'Hi' }, customer)],
    ])('locks the booking before reading it when %s, like payments do', async (_, act) => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());
      prisma.booking.update.mockResolvedValue(bookingRow());

      await act(service);

      const sql = prisma.$queryRaw.mock.calls[0][0].join('?');
      expect(sql).toContain('FROM bookings');
      expect(sql).toContain('FOR UPDATE');
      expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.booking.findUnique.mock.invocationCallOrder[0],
      );
    });
  });

  describe('paid bookings', () => {
    const paid = { payments: [{ id: 'pay-1', status: 'COMPLETED', amount: new Prisma.Decimal('76.5') }] };

    it('cannot be rescheduled', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow(paid));
      await expect(service.update('book-1', { quantity: 2 }, customer)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('cannot be cancelled by the customer (refund needed), but can by an admin', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ ...paid, status: 'CONFIRMED' }));
      await expect(service.cancel('book-1', customer)).rejects.toThrow(/arrange a refund/);

      prisma.booking.update.mockResolvedValue(bookingRow({ ...paid, status: 'CANCELLED' }));
      await expect(service.cancel('book-1', admin)).resolves.toMatchObject({ status: 'CANCELLED' });
    });

    it('report their payment status and offer no further payment', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(
        bookingRow({ status: 'CONFIRMED', payments: [{ id: 'pay-1', status: 'COMPLETED', amount: new Prisma.Decimal('76.5') }] }),
      );
      const result = await service.findOne('book-1', customer);
      expect(result.paymentStatus).toBe('PAID');
      expect(result.payments[0].amount).toBe('76.50');
      expect(result.permissions).toMatchObject({ pay: false, cancel: false, edit: false });
    });
  });

  describe('update (reschedule)', () => {
    it('keeps the original daily rate when dates change', async () => {
      const { service, prisma } = setup();
      // Booked at 25.50/day; the product now costs more.
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ quantity: 2, depositAmount: new Prisma.Decimal('200') }));
      prisma.product.findUniqueOrThrow.mockResolvedValue({ id: PRODUCT_ID, quantity: 3 });
      prisma.booking.update.mockResolvedValue(bookingRow());

      await service.update('book-1', { endDate: '2026-12-14' }, customer); // now 5 days

      const data = prisma.booking.update.mock.calls[0][0].data;
      expect(data.totalAmount.toFixed(2)).toBe('255.00'); // 25.50 × 5 × 2
      expect(data.depositAmount.toFixed(2)).toBe('200.00'); // 100 per unit × 2
      expect(prisma.booking.findMany.mock.calls[0][0].where.id).toEqual({ not: 'book-1' });
    });

    it('rechecks availability when the quantity grows', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());
      prisma.product.findUniqueOrThrow.mockResolvedValue({ id: PRODUCT_ID, quantity: 3 });
      prisma.booking.findMany.mockResolvedValue([
        { startDate: d('2026-12-10'), endDate: d('2026-12-12'), quantity: 2 },
      ]);
      await expect(service.update('book-1', { quantity: 2 }, customer)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('does not let customers change confirmed bookings', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ status: 'CONFIRMED' }));
      await expect(service.update('book-1', { quantity: 1 }, customer)).rejects.toThrow(
        'A confirmed booking can no longer be changed',
      );
    });

    it('rejects moving a booking into the past', async () => {
      const { service, prisma } = setup();
      prisma.booking.findUnique.mockResolvedValue(bookingRow());
      await expect(
        service.update('book-1', { startDate: '2026-11-30' }, customer),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('requires at least one change and keeps status changes separate', async () => {
      const { service } = setup();
      await expect(service.update('book-1', {}, customer)).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.update('book-1', { status: BookingStatus.CONFIRMED, notes: 'x' }, admin),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('availability', () => {
    it('returns free units for active products', async () => {
      const { service, prisma } = setup();
      // Product and overlapping reservations come back from one query.
      prisma.product.findUnique.mockResolvedValue({
        id: PRODUCT_ID,
        status: 'ACTIVE',
        quantity: 3,
        bookings: [{ startDate: d('2026-12-11'), endDate: d('2026-12-11'), quantity: 2 }],
      });

      await expect(
        service.availability({ productId: PRODUCT_ID, startDate: '2026-12-10', endDate: '2026-12-12' }),
      ).resolves.toEqual({
        productId: PRODUCT_ID,
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        days: 3,
        stock: 3,
        available: 1,
      });
      // Only reserving bookings that overlap the period count.
      expect(prisma.product.findUnique.mock.calls[0][0].select.bookings.where).toEqual({
        status: { in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
        startDate: { lte: d('2026-12-12') },
        endDate: { gte: d('2026-12-10') },
      });
      expect(prisma.booking.findMany).not.toHaveBeenCalled();
    });

    it('hides inactive products', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue({ id: PRODUCT_ID, status: 'INACTIVE', quantity: 3 });
      await expect(
        service.availability({ productId: PRODUCT_ID, startDate: '2026-12-10', endDate: '2026-12-12' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
