import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../../database/prisma.service.js';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import type { DeliverySettingsService } from '../delivery/delivery-settings.service.js';
import type { PublicUser } from '../users/user.types.js';
import type { CreateOrderDto } from './dto/order.dto.js';
import { OrdersController } from './orders.controller.js';
import { checkoutHash, CHECKOUT_REUSED, DELIVERY_UNAVAILABLE, OrdersService } from './orders.service.js';

const TODAY = '2026-12-02';
const customer = { id: 'cust-1', role: Role.CUSTOMER } as PublicUser;
const stranger = { id: 'cust-2', role: Role.CUSTOMER } as PublicUser;
const admin = { id: 'admin-1', role: Role.ADMIN } as PublicUser;
const CAMERA = '0193f6a0-0000-7000-8000-00000000000a';
const DRONE = '0193f6a0-0000-7000-8000-00000000000b';
const ORDER_ID = '0193f6a0-0000-7000-8000-0000000000aa';
const d = (date: string) => new Date(`${date}T00:00:00.000Z`);
const dec = (v: string) => new Prisma.Decimal(v);

const product = (overrides: Record<string, unknown> = {}) => ({
  id: CAMERA,
  name: 'Canon EOS R5',
  slug: 'canon-eos-r5',
  sku: 'CAM-1',
  status: 'ACTIVE',
  quantity: 3,
  dailyRate: dec('89.00'),
  depositAmount: dec('1500.00'),
  currency: 'EUR',
  images: [],
  ...overrides,
});
const drone = () =>
  product({ id: DRONE, name: 'DJI Mini 4 Pro', slug: 'dji-mini', sku: 'DRN-1', quantity: 1, dailyRate: dec('45.50'), depositAmount: dec('800') });

const delivery = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  phone: '+49 30 1234567',
  city: 'Berlin',
  street: 'Unter den Linden',
  houseNumber: '12a',
  apartment: null,
  instructions: null,
  latitude: 52.5170371234,
  longitude: 13.388860987,
};
const createDto = (overrides: Partial<CreateOrderDto> = {}): CreateOrderDto =>
  ({
    idempotencyKey: '0193f6a0-aaaa-7abc-8def-0123456789ab',
    items: [
      { productId: CAMERA, quantity: 2 },
      { productId: DRONE, quantity: 1 },
    ],
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    delivery,
    ...overrides,
  }) as CreateOrderDto;

const storedOrder = (overrides: Record<string, unknown> = {}) => ({
  id: ORDER_ID,
  reference: 'ORD-7K3M9QX2',
  userId: customer.id,
  status: 'PENDING',
  startDate: d('2026-12-10'),
  endDate: d('2026-12-12'),
  subtotal: dec('670.50'),
  deliveryFee: dec('15.00'),
  total: dec('685.50'),
  depositTotal: dec('3800.00'),
  currency: 'EUR',
  deliveryPricingMode: 'FIXED',
  idempotencyKey: createDto().idempotencyKey,
  requestHash: checkoutHash(createDto()),
  confirmedAt: null,
  preparingAt: null,
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  user: { id: customer.id, email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
  deliveryAddress: { ...delivery, latitude: dec('52.517037'), longitude: dec('13.388861') },
  items: [
    {
      id: 'item-1',
      productId: CAMERA,
      productName: 'Canon EOS R5',
      productSku: 'CAM-1',
      dailyRate: dec('89.00'),
      quantity: 2,
      days: 3,
      lineTotal: dec('534.00'),
      depositAmount: dec('3000.00'),
      currency: 'EUR',
      product: { id: CAMERA, slug: 'canon-eos-r5', images: [] },
      booking: { id: '0193f6a0-0000-7000-8000-0000000000b1', status: 'PENDING' },
    },
  ],
  ...overrides,
});

function setup({ enabled = true, fee = '15.00' } = {}) {
  const prisma = {
    product: { findMany: vi.fn().mockResolvedValue([product(), drone()]) },
    booking: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), updateMany: vi.fn() },
    order: {
      create: vi.fn().mockResolvedValue({ id: ORDER_ID, reference: 'ORD-7K3M9QX2' }),
      findUnique: vi.fn().mockResolvedValue(null),
      findUniqueOrThrow: vi.fn().mockResolvedValue(storedOrder()),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      update: vi.fn(),
    },
    orderItem: { create: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
  let bookingSeq = 0;
  prisma.booking.create.mockImplementation(async () => ({ id: `booking-${++bookingSeq}` }));
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
  );
  const config = {
    enabled,
    pricingMode: 'FIXED',
    fixedFee: dec(fee),
    currency: 'EUR',
  };
  const deliverySettings = { config: vi.fn().mockResolvedValue(config) };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    deliverySettings as unknown as DeliverySettingsService,
    { get: () => 'UTC' } as unknown as ConfigService as never,
    () => new Date(`${TODAY}T10:00:00Z`),
  );
  return { service, prisma, deliverySettings };
}

describe('OrdersController', () => {
  const reflector = new Reflector();
  const handler = (name: keyof OrdersController) => OrdersController.prototype[name];

  it('lets only administrators change an order status', () => {
    expect(reflector.get(ROLES_KEY, handler('updateStatus'))).toEqual([Role.ADMIN]);
  });

  it('requires sign-in for everything except price quotes', () => {
    expect(reflector.get(IS_PUBLIC_KEY, handler('quote'))).toBe(true);
    for (const name of ['create', 'findAll', 'findOne', 'updateStatus'] as const) {
      expect(reflector.get(IS_PUBLIC_KEY, handler(name))).toBeUndefined();
    }
  });
});

describe('OrdersService', () => {
  describe('quote', () => {
    const cart = { items: createDto().items, startDate: '2026-12-10', endDate: '2026-12-12' };

    it('prices every item from the database and adds the configured delivery fee', async () => {
      const { service } = setup();
      const quote = await service.quote(cart);

      expect(quote.days).toBe(3);
      expect(quote.items.map((i) => [i.name, i.dailyRate, i.lineTotal, i.problem])).toEqual([
        ['Canon EOS R5', '89.00', '534.00', null], // 89 × 3 days × 2
        ['DJI Mini 4 Pro', '45.50', '136.50', null], // 45.50 × 3 × 1
      ]);
      expect(quote).toMatchObject({
        subtotal: '670.50',
        deliveryFee: '15.00',
        total: '685.50',
        depositTotal: '3800.00',
        canOrder: true,
      });
    });

    it('reports unavailable products instead of failing, and leaves them out of the totals', async () => {
      const { service, prisma } = setup();
      prisma.product.findMany.mockResolvedValue([product({ status: 'INACTIVE' }), drone()]);
      // The only drone is already booked for these dates.
      // Stock for all products is loaded with one query.
      prisma.booking.findMany.mockImplementation(async ({ where }: { where: { productId: { in: string[] } } }) =>
        where.productId.in.includes(DRONE)
          ? [{ productId: DRONE, startDate: d('2026-12-11'), endDate: d('2026-12-11'), quantity: 1 }]
          : [],
      );

      const quote = await service.quote(cart);

      expect(quote.items[0]).toMatchObject({ problem: 'UNAVAILABLE', lineTotal: null });
      expect(quote.items[1]).toMatchObject({
        problem: 'FULLY_BOOKED',
        available: 0,
        message: 'DJI Mini 4 Pro is fully booked for the selected dates.',
      });
      expect(quote.canOrder).toBe(false);
    });

    it('flags quantities above the stock that exists', async () => {
      const { service } = setup();
      const quote = await service.quote({ ...cart, items: [{ productId: CAMERA, quantity: 5 }] });
      expect(quote.items[0]).toMatchObject({ problem: 'NOT_ENOUGH_STOCK', message: 'Only 3 units of Canon EOS R5 exist.' });
    });

    it('quotes no delivery fee and refuses ordering while delivery is switched off', async () => {
      const { service } = setup({ enabled: false });
      const quote = await service.quote(cart);
      expect(quote).toMatchObject({ deliveryFee: '0.00', total: '670.50', canOrder: false, delivery: { enabled: false } });
    });

    it('rejects past or invalid rental periods', async () => {
      const { service } = setup();
      await expect(service.quote({ ...cart, startDate: '2026-12-01' })).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.quote({ ...cart, endDate: '2026-12-09' })).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('create', () => {
    it('creates the order, its address, one booking per item and item snapshots in one transaction', async () => {
      const { service, prisma } = setup();

      await service.create(createDto(), customer);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const orderData = prisma.order.create.mock.calls[0][0].data;
      expect(orderData).toMatchObject({
        user: { connect: { id: customer.id } },
        status: 'PENDING',
        startDate: d('2026-12-10'),
        endDate: d('2026-12-12'),
        currency: 'EUR',
        deliveryPricingMode: 'FIXED',
        idempotencyKey: createDto().idempotencyKey,
        requestHash: checkoutHash(createDto()),
      });
      expect(orderData.reference).toMatch(/^ORD-[0-9A-HJKMNP-TV-Z]{8}$/);
      // Totals are calculated on the server from database prices.
      expect([orderData.subtotal, orderData.deliveryFee, orderData.total, orderData.depositTotal].map(String)).toEqual([
        '670.5',
        '15',
        '685.5',
        '3800',
      ]);
      // Coordinates are stored with 6 decimals (~10 cm).
      expect(orderData.deliveryAddress.create).toMatchObject({ city: 'Berlin', houseNumber: '12a' });
      expect(String(orderData.deliveryAddress.create.latitude)).toBe('52.517037');
      expect(String(orderData.deliveryAddress.create.longitude)).toBe('13.388861');

      expect(prisma.booking.create).toHaveBeenCalledTimes(2);
      expect(prisma.booking.create.mock.calls[0][0].data).toMatchObject({
        user: { connect: { id: customer.id } },
        product: { connect: { id: CAMERA } },
        quantity: 2,
        status: 'PENDING',
        notes: 'Home delivery order ORD-7K3M9QX2',
      });
      expect(String(prisma.booking.create.mock.calls[0][0].data.totalAmount)).toBe('534');

      expect(prisma.orderItem.create).toHaveBeenCalledTimes(2);
      expect(prisma.orderItem.create.mock.calls[1][0].data).toMatchObject({
        order: { connect: { id: ORDER_ID } },
        product: { connect: { id: DRONE } },
        booking: { connect: { id: 'booking-2' } },
        productName: 'DJI Mini 4 Pro',
        productSku: 'DRN-1',
        quantity: 1,
        days: 3,
      });
      expect(String(prisma.orderItem.create.mock.calls[1][0].data.lineTotal)).toBe('136.5');
    });

    it('stores no coordinates when the customer did not place a pin', async () => {
      const { service, prisma } = setup();
      await service.create(createDto({ delivery: { ...delivery, latitude: null, longitude: null } }), customer);
      expect(prisma.order.create.mock.calls[0][0].data.deliveryAddress.create).toMatchObject({ latitude: null, longitude: null });
    });

    it('locks the products in a fixed order before checking stock', async () => {
      const { service, prisma } = setup();
      await service.create(createDto({ items: [{ productId: DRONE, quantity: 1 }, { productId: CAMERA, quantity: 1 }] }), customer);

      const locked = prisma.$queryRaw.mock.calls.map((call) => call[1]);
      expect(locked).toEqual([CAMERA, DRONE]);
      expect(prisma.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(prisma.product.findMany.mock.invocationCallOrder[0]);
    });

    it('refuses the whole order when any item is no longer available, without writing anything', async () => {
      const { service, prisma } = setup();
      prisma.booking.findMany.mockImplementation(async ({ where }: { where: { productId: { in: string[] } } }) =>
        where.productId.in.includes(CAMERA)
          ? [{ productId: CAMERA, startDate: d('2026-12-10'), endDate: d('2026-12-12'), quantity: 2 }]
          : [],
      );

      const error = await service.create(createDto(), customer).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        errors: { 'items.0.quantity': ['Only 1 unit of Canon EOS R5 is available for the selected dates.'] },
      });
      expect(prisma.order.create).not.toHaveBeenCalled();
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('refuses inactive or unknown products', async () => {
      const { service, prisma } = setup();
      prisma.product.findMany.mockResolvedValue([drone()]);
      const error = await service.create(createDto(), customer).catch((e: unknown) => e);
      expect((error as ConflictException).getResponse()).toMatchObject({
        errors: { 'items.0.productId': ['This product is no longer available.'] },
      });
      expect(prisma.order.create).not.toHaveBeenCalled();
    });

    it('refuses orders while delivery is switched off', async () => {
      const { service, prisma } = setup({ enabled: false });
      await expect(service.create(createDto(), customer)).rejects.toThrow(DELIVERY_UNAVAILABLE);
      expect(prisma.order.create).not.toHaveBeenCalled();
    });

    it('rejects a delivery date in the past', async () => {
      const { service, prisma } = setup();
      await expect(service.create(createDto({ startDate: '2026-11-30' }), customer)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns the existing order when the same checkout is submitted again', async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(storedOrder());

      const result = await service.create(createDto(), customer);

      expect(result.reference).toBe('ORD-7K3M9QX2');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.order.findUnique.mock.calls[0][0].where).toEqual({
        userId_idempotencyKey: { userId: customer.id, idempotencyKey: createDto().idempotencyKey },
      });
    });

    it('refuses an idempotency key reused for a different checkout', async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(storedOrder());
      await expect(
        service.create(createDto({ items: [{ productId: CAMERA, quantity: 1 }] }), customer),
      ).rejects.toThrow(CHECKOUT_REUSED);
    });

    it('returns the winning order when two identical submissions race', async () => {
      const { service, prisma } = setup();
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
      );
      prisma.order.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(storedOrder());

      await expect(service.create(createDto(), customer)).resolves.toMatchObject({ id: ORDER_ID });
    });

    it('retries with a new reference if the random reference collides', async () => {
      const { service, prisma } = setup();
      prisma.order.create
        .mockRejectedValueOnce(
          new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
        )
        .mockResolvedValue({ id: ORDER_ID, reference: 'ORD-7K3M9QX2' });

      await service.create(createDto(), customer);

      expect(prisma.$transaction).toHaveBeenCalledTimes(2);
      expect(prisma.order.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('reading orders', () => {
    it("never shows another customer's order (reported as not found)", async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(storedOrder());
      await expect(service.findOne(ORDER_ID, stranger)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('shows customers their own orders, without admin actions', async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(storedOrder());
      const order = await service.findOne(ORDER_ID, customer);
      expect(order).toMatchObject({
        reference: 'ORD-7K3M9QX2',
        total: '685.50',
        allowedTransitions: [],
        delivery: { city: 'Berlin', latitude: 52.517037, longitude: 13.388861 },
      });
      expect(order.items[0]).toMatchObject({ productName: 'Canon EOS R5', lineTotal: '534.00', booking: { reference: 'GF-000000B1' } });
    });

    it('shows admins any order with the status changes they can make', async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(storedOrder());
      expect((await service.findOne(ORDER_ID, admin)).allowedTransitions).toEqual(['CONFIRMED', 'CANCELLED']);
    });

    it('limits customers to their own orders in lists', () => {
      const { service } = setup();
      expect(service.buildWhere({ q: 'canon' }, customer)).toEqual({
        userId: customer.id,
        status: undefined,
        OR: [
          { reference: { contains: 'canon', mode: 'insensitive' } },
          { items: { some: { productName: { contains: 'canon', mode: 'insensitive' } } } },
        ],
      });
    });

    it('lets admins search all orders by reference, customer and address', () => {
      const { service } = setup();
      const where = service.buildWhere({ q: 'berlin', status: 'SHIPPED' }, admin);
      expect(where.userId).toBeUndefined();
      expect(where.status).toBe('SHIPPED');
      expect(where.OR).toContainEqual({ deliveryAddress: { city: { contains: 'berlin', mode: 'insensitive' } } });
      expect(where.OR).toContainEqual({ user: { email: { contains: 'berlin', mode: 'insensitive' } } });
    });
  });

  describe('changeStatus', () => {
    function withCurrent(status: string, bookingStatus = 'PENDING') {
      const ctx = setup();
      ctx.prisma.order.findUnique.mockResolvedValue({
        id: ORDER_ID,
        status,
        items: [{ booking: { id: 'b1', status: bookingStatus, startDate: d('2026-12-01'), endDate: d('2026-12-05') } }],
      });
      return ctx;
    }

    it('confirms the order and its pending bookings, with timestamps', async () => {
      const { service, prisma } = withCurrent('PENDING');
      await service.changeStatus(ORDER_ID, 'CONFIRMED', admin);

      // The order is locked first, then the bookings that reserve its units.
      expect(prisma.$queryRaw.mock.calls.map((c) => /FROM (\w+)/.exec(String(c[0]))?.[1])).toEqual([
        'orders',
        'bookings',
      ]);
      expect(prisma.order.update).toHaveBeenCalledWith({
        where: { id: ORDER_ID },
        data: { status: 'CONFIRMED', confirmedAt: new Date(`${TODAY}T10:00:00Z`) },
      });
      expect(prisma.booking.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['b1'] }, status: { in: ['PENDING'] } },
        data: { status: 'CONFIRMED', confirmedAt: new Date(`${TODAY}T10:00:00Z`) },
      });
    });

    it('cancelling frees the reserved units', async () => {
      const { service, prisma } = withCurrent('PREPARING', 'CONFIRMED');
      await service.changeStatus(ORDER_ID, 'CANCELLED', admin);
      expect(prisma.booking.updateMany.mock.calls[0][0]).toMatchObject({
        where: { status: { in: ['PENDING', 'CONFIRMED'] } },
        data: { status: 'CANCELLED' },
      });
    });

    it('marks bookings as handed over on delivery only within the rental period', async () => {
      const { service, prisma } = withCurrent('SHIPPED', 'CONFIRMED');
      await service.changeStatus(ORDER_ID, 'DELIVERED', admin);
      expect(prisma.booking.updateMany.mock.calls[0][0]).toEqual({
        where: {
          id: { in: ['b1'] },
          status: { in: ['CONFIRMED'] },
          startDate: { lte: d(TODAY) },
          endDate: { gte: d(TODAY) },
        },
        data: { status: 'ACTIVE' },
      });
    });

    it('does not touch bookings while preparing or shipping', async () => {
      const { service, prisma } = withCurrent('CONFIRMED', 'CONFIRMED');
      await service.changeStatus(ORDER_ID, 'PREPARING', admin);
      expect(prisma.order.update.mock.calls[0][0].data).toMatchObject({ status: 'PREPARING' });
      expect(prisma.booking.updateMany).not.toHaveBeenCalled();
    });

    it('rejects transitions that are not allowed, without writing', async () => {
      const { service, prisma } = withCurrent('PENDING');
      await expect(service.changeStatus(ORDER_ID, 'SHIPPED', admin)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.order.update).not.toHaveBeenCalled();
    });

    it('refuses to cancel once equipment was handed over', async () => {
      const { service } = withCurrent('PREPARING', 'ACTIVE');
      await expect(service.changeStatus(ORDER_ID, 'CANCELLED', admin)).rejects.toThrow(/already been handed over/);
    });

    it('reports unknown orders as not found', async () => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValue(null);
      await expect(service.changeStatus(ORDER_ID, 'CONFIRMED', admin)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
