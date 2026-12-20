import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { containsText } from '../../common/utils/search.js';
import { DEFAULT_PAGE_SIZE, paginationMeta, type Paginated } from '../../common/dto/pagination.js';
import { fieldValidationError } from '../../common/http-errors.js';
import { isUniqueViolation } from '../../common/utils/prisma-errors.js';
import { formatMoney } from '../../common/validation/money.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  BookingStatus,
  OrderStatus,
  Prisma,
  ProductStatus,
  Role,
} from '../../generated/prisma/client.js';
import { freeUnitsForProducts, lockProducts } from '../bookings/booking-availability.js';
import { calculateBookingTotals, validateRentalPeriod } from '../bookings/booking-calculations.js';
import { rentalDays, toDbDate, todayIn } from '../bookings/booking-dates.js';
import { BOOKING_CLOCK, type Clock } from '../bookings/bookings.service.js';
import { quoteDeliveryFee, type Coordinates } from '../delivery/delivery-pricing.js';
import { DeliverySettingsService, type DeliveryConfig } from '../delivery/delivery-settings.service.js';
import { imageOrder, imageSelect } from '../products/product.types.js';
import type { PublicUser } from '../users/user.types.js';
import type {
  CreateOrderDto,
  DeliveryAddressDto,
  ListOrdersQueryDto,
  OrderCartDto,
  OrderSort,
} from './dto/order.dto.js';
import {
  allowedOrderTransitions,
  bookingUpdateFor,
  orderTransitionError,
  STATUS_TIMESTAMP,
} from './order-rules.js';
import {
  generateOrderReference,
  orderInclude,
  toOrderResponse,
  type OrderResponse,
  type OrderWithRelations,
} from './order.types.js';

export const ORDER_NOT_FOUND = 'Order not found';
export const DELIVERY_UNAVAILABLE = 'Home delivery is not available at the moment.';
export const ITEMS_UNAVAILABLE = 'Some products are not available for the selected dates.';
export const CHECKOUT_REUSED =
  'This checkout was already submitted with different details. Reload the page and try again.';

const ORDER_CURRENCY = 'EUR';
const TRANSACTION_OPTIONS = { timeout: 15_000, maxWait: 5_000 };
const REFERENCE_ATTEMPTS = 3;

const SORT_ORDERS: Record<OrderSort, Prisma.OrderOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  delivery_asc: [{ startDate: 'asc' }, { id: 'asc' }],
  delivery_desc: [{ startDate: 'desc' }, { id: 'desc' }],
};

const productSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  status: true,
  quantity: true,
  dailyRate: true,
  depositAmount: true,
  currency: true,
  images: { select: imageSelect, orderBy: [...imageOrder], take: 1 },
} as const satisfies Prisma.ProductSelect;
type PricedProduct = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

export type QuoteProblem = 'UNAVAILABLE' | 'NOT_ENOUGH_STOCK' | 'FULLY_BOOKED';

export interface QuoteItem {
  productId: string;
  name: string | null;
  slug: string | null;
  image: PricedProduct['images'][number] | null;
  quantity: number;
  /** Units of the product that exist / are free for the whole period (null if unavailable). */
  stock: number | null;
  available: number | null;
  dailyRate: string | null;
  lineTotal: string | null;
  depositAmount: string | null;
  problem: QuoteProblem | null;
  message: string | null;
}

export interface QuoteResponse {
  startDate: string;
  endDate: string;
  days: number;
  currency: string;
  items: QuoteItem[];
  /** Products subtotal (rental only), from current database prices. */
  subtotal: string;
  deliveryFee: string;
  total: string;
  depositTotal: string;
  delivery: { enabled: boolean; pricingMode: DeliveryConfig['pricingMode'] };
  /** True when every item is available and delivery is offered. */
  canOrder: boolean;
}

interface PricedLine {
  index: number;
  product: PricedProduct;
  quantity: number;
  available: number;
  dailyRate: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  depositAmount: Prisma.Decimal;
  problem: QuoteProblem | null;
  message: string | null;
}

type Tx = Prisma.TransactionClient;

const isAdmin = (user: PublicUser) => user.role === Role.ADMIN;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Home delivery orders: several products rented for one period and delivered on the
 * start date. Each item reserves its units through a regular booking, so stock,
 * pricing and the booking tools stay consistent with pick-up bookings.
 * Prices and totals are always calculated here from the database.
 */
@Injectable()
export class OrdersService {
  private readonly timeZone: string;
  private readonly clock: Clock;

  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: DeliverySettingsService,
    config: ConfigService<EnvironmentVariables, true>,
    @Optional() @Inject(BOOKING_CLOCK) clock?: Clock,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
    this.clock = clock ?? (() => new Date());
  }

  private today(): string {
    return todayIn(this.timeZone, this.clock());
  }

  // ─── Quote ─────────────────────────────────────────────────────────────

  /** Prices a cart without reserving anything. Unavailable items are reported, not rejected. */
  async quote(dto: OrderCartDto): Promise<QuoteResponse> {
    this.assertPeriod(dto.startDate, dto.endDate);
    // Settings and prices are independent: load them in parallel.
    const [settings, lines] = await Promise.all([this.delivery.config(), this.priceLines(this.prisma, dto)]);
    const byIndex = new Map(lines.map((line) => [line.index, line]));
    const valid = lines.filter((line) => line.problem === null);
    const totals = this.totals(valid, settings, null);

    const items: QuoteItem[] = dto.items.map((item, index) => {
      const line = byIndex.get(index);
      if (!line) {
        return {
          productId: item.productId,
          name: null,
          slug: null,
          image: null,
          quantity: item.quantity,
          stock: null,
          available: null,
          dailyRate: null,
          lineTotal: null,
          depositAmount: null,
          problem: 'UNAVAILABLE',
          message: 'This product is no longer available.',
        };
      }
      return {
        productId: line.product.id,
        name: line.product.name,
        slug: line.product.slug,
        image: line.product.images[0] ?? null,
        quantity: line.quantity,
        stock: line.product.quantity,
        available: line.available,
        dailyRate: formatMoney(line.dailyRate),
        lineTotal: formatMoney(line.lineTotal),
        depositAmount: formatMoney(line.depositAmount),
        problem: line.problem,
        message: line.message,
      };
    });

    return {
      startDate: dto.startDate,
      endDate: dto.endDate,
      days: rentalDays(dto.startDate, dto.endDate),
      currency: ORDER_CURRENCY,
      items,
      subtotal: formatMoney(totals.subtotal),
      deliveryFee: formatMoney(totals.deliveryFee),
      total: formatMoney(totals.total),
      depositTotal: formatMoney(totals.depositTotal),
      delivery: { enabled: settings.enabled, pricingMode: settings.pricingMode },
      canOrder: settings.enabled && items.every((item) => item.problem === null),
    };
  }

  // ─── Create ────────────────────────────────────────────────────────────

  async create(dto: CreateOrderDto, user: PublicUser): Promise<OrderResponse> {
    this.assertPeriod(dto.startDate, dto.endDate);
    const requestHash = checkoutHash(dto);

    // The same checkout submitted again (double click, retry): return the existing order.
    const existing = await this.findByKey(user.id, dto.idempotencyKey);
    if (existing) return this.replay(existing, requestHash, user);

    for (let attempt = 1; ; attempt++) {
      try {
        const order = await this.prisma.$transaction(
          (tx) => this.createInTransaction(tx, dto, user, requestHash),
          TRANSACTION_OPTIONS,
        );
        return this.respond(order, user);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // A concurrent submission of the same checkout won the race.
        const winner = await this.findByKey(user.id, dto.idempotencyKey);
        if (winner) return this.replay(winner, requestHash, user);
        // Otherwise the random reference collided: try again with a new one.
        if (attempt >= REFERENCE_ATTEMPTS) throw error;
      }
    }
  }

  private async createInTransaction(
    tx: Tx,
    dto: CreateOrderDto,
    user: PublicUser,
    requestHash: string,
  ): Promise<OrderWithRelations> {
    const settings = await this.delivery.config(tx);
    if (!settings.enabled) throw new ConflictException(DELIVERY_UNAVAILABLE);

    // Serialise reservations per product, exactly like single bookings.
    await lockProducts(
      tx,
      dto.items.map((item) => item.productId),
    );
    const lines = await this.priceLines(tx, dto);
    const errors: Record<string, string[]> = {};
    dto.items.forEach((item, index) => {
      const line = lines.find((l) => l.index === index);
      if (!line) errors[`items.${index}.productId`] = ['This product is no longer available.'];
      else if (line.problem) errors[`items.${index}.quantity`] = [line.message ?? ITEMS_UNAVAILABLE];
    });
    if (Object.keys(errors).length > 0) {
      throw new ConflictException({ statusCode: 409, message: ITEMS_UNAVAILABLE, error: 'Conflict', errors });
    }

    const destination = coordinatesOf(dto.delivery);
    const totals = this.totals(lines, settings, destination);
    const now = this.clock();

    const order = await tx.order.create({
      data: {
        reference: generateOrderReference(),
        user: { connect: { id: user.id } },
        status: OrderStatus.PENDING,
        startDate: toDbDate(dto.startDate),
        endDate: toDbDate(dto.endDate),
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        depositTotal: totals.depositTotal,
        currency: ORDER_CURRENCY,
        deliveryPricingMode: totals.mode,
        idempotencyKey: dto.idempotencyKey,
        requestHash,
        createdAt: now,
        deliveryAddress: {
          create: {
            firstName: dto.delivery.firstName,
            lastName: dto.delivery.lastName,
            phone: dto.delivery.phone,
            city: dto.delivery.city,
            street: dto.delivery.street,
            houseNumber: dto.delivery.houseNumber,
            apartment: dto.delivery.apartment ?? null,
            instructions: dto.delivery.instructions ?? null,
            latitude: destination ? new Prisma.Decimal(destination.latitude).toDecimalPlaces(6) : null,
            longitude: destination ? new Prisma.Decimal(destination.longitude).toDecimalPlaces(6) : null,
          },
        },
      },
      select: { id: true, reference: true },
    });

    // One booking per item reserves the units for the rental period.
    for (const line of lines) {
      const booking = await tx.booking.create({
        data: {
          user: { connect: { id: user.id } },
          product: { connect: { id: line.product.id } },
          startDate: toDbDate(dto.startDate),
          endDate: toDbDate(dto.endDate),
          quantity: line.quantity,
          status: BookingStatus.PENDING,
          dailyRate: line.dailyRate,
          totalAmount: line.lineTotal,
          depositAmount: line.depositAmount,
          currency: ORDER_CURRENCY,
          notes: `Home delivery order ${order.reference}`,
          createdAt: now,
        },
        select: { id: true },
      });
      await tx.orderItem.create({
        data: {
          order: { connect: { id: order.id } },
          product: { connect: { id: line.product.id } },
          booking: { connect: { id: booking.id } },
          productName: line.product.name,
          productSku: line.product.sku,
          dailyRate: line.dailyRate,
          quantity: line.quantity,
          days: rentalDays(dto.startDate, dto.endDate),
          lineTotal: line.lineTotal,
          depositAmount: line.depositAmount,
          currency: ORDER_CURRENCY,
        },
      });
    }

    return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  }

  // ─── Read ──────────────────────────────────────────────────────────────

  async findAll(query: ListOrdersQueryDto, user: PublicUser): Promise<Paginated<OrderResponse>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = this.buildWhere(query, user);
    // Count and page run in parallel: one round trip instead of BEGIN + 2 queries + COMMIT.
    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: SORT_ORDERS[query.sort ?? 'newest'],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: orderInclude,
      }),
    ]);
    return { items: orders.map((o) => this.respond(o, user)), meta: paginationMeta(page, pageSize, total) };
  }

  /** Customers only ever see their own orders; admins see and search all. */
  buildWhere(query: ListOrdersQueryDto, user: PublicUser): Prisma.OrderWhereInput {
    const admin = isAdmin(user);
    const where: Prisma.OrderWhereInput = {
      userId: admin ? undefined : user.id,
      status: query.status,
    };
    const q = query.q?.trim();
    if (q) {
      const contains = containsText(q);
      where.OR = admin
        ? [
            { reference: contains },
            { user: { email: contains } },
            { user: { firstName: contains } },
            { user: { lastName: contains } },
            { deliveryAddress: { firstName: contains } },
            { deliveryAddress: { lastName: contains } },
            { deliveryAddress: { phone: contains } },
            { deliveryAddress: { city: contains } },
            { deliveryAddress: { street: contains } },
          ]
        : [{ reference: contains }, { items: { some: { productName: contains } } }];
    }
    return where;
  }

  async findOne(id: string, user: PublicUser): Promise<OrderResponse> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    this.assertVisible(order, user);
    return this.respond(order, user);
  }

  // ─── Status (admins) ───────────────────────────────────────────────────

  async changeStatus(id: string, to: OrderStatus, user: PublicUser): Promise<OrderResponse> {
    const order = await this.prisma.$transaction(async (tx) => {
      // Lock the order so two administrators can't move it in different directions.
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      // Lock its bookings too: equipment could be handed over while the order is cancelled.
      await tx.$queryRaw`
        SELECT b.id FROM bookings b JOIN order_items i ON i.booking_id = b.id
        WHERE i.order_id = ${id}::uuid ORDER BY b.id FOR UPDATE OF b`;
      const current = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          items: { select: { booking: { select: { id: true, status: true, startDate: true, endDate: true } } } },
        },
      });
      if (!current) throw new NotFoundException(ORDER_NOT_FOUND);

      const bookings = current.items.map((item) => item.booking);
      const error = orderTransitionError(
        current.status,
        to,
        bookings.map((b) => b.status),
      );
      if (error) throw new ConflictException(error);

      const now = this.clock();
      const timestamp = STATUS_TIMESTAMP[to];
      await tx.order.update({
        where: { id },
        data: { status: to, ...(timestamp ? { [timestamp]: now } : {}) },
      });

      // Keep the bookings that reserve the units in step with the order.
      const update = bookingUpdateFor(to);
      if (update) {
        const today = toDbDate(this.today());
        await tx.booking.updateMany({
          where: {
            id: { in: bookings.map((b) => b.id) },
            status: { in: update.from },
            ...(update.onlyIfStarted ? { startDate: { lte: today }, endDate: { gte: today } } : {}),
          },
          data: {
            status: update.to,
            ...(update.to === BookingStatus.CONFIRMED ? { confirmedAt: now } : {}),
            ...(update.to === BookingStatus.CANCELLED ? { cancelledAt: now } : {}),
          },
        });
      }

      return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
    }, TRANSACTION_OPTIONS);

    return this.respond(order, user);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────

  private assertPeriod(startDate: string, endDate: string): void {
    const error = validateRentalPeriod(startDate, endDate, this.today());
    if (error) throw fieldValidationError(error.field, error.message);
  }

  /** Prices each requested item from the database and checks stock for the period. */
  private async priceLines(db: Tx | PrismaService, dto: OrderCartDto): Promise<PricedLine[]> {
    const products = await db.product.findMany({
      where: { id: { in: dto.items.map((item) => item.productId) } },
      select: productSelect,
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    // Stock for every product in one query (not one query per cart item).
    const freeByProduct = await freeUnitsForProducts(db, products, dto.startDate, dto.endDate);
    const lines: PricedLine[] = [];

    for (const [index, item] of dto.items.entries()) {
      const product = byId.get(item.productId);
      if (!product || product.status !== ProductStatus.ACTIVE || product.currency !== ORDER_CURRENCY) continue;

      const totals = calculateBookingTotals({
        dailyRate: product.dailyRate,
        depositPerUnit: product.depositAmount,
        quantity: item.quantity,
        startDate: dto.startDate,
        endDate: dto.endDate,
      });
      const available = freeByProduct.get(product.id) ?? 0;

      let problem: QuoteProblem | null = null;
      let message: string | null = null;
      if (item.quantity > product.quantity) {
        problem = 'NOT_ENOUGH_STOCK';
        message = `Only ${plural(product.quantity, 'unit', 'units')} of ${product.name} exist.`;
      } else if (item.quantity > available) {
        problem = 'FULLY_BOOKED';
        message =
          available === 0
            ? `${product.name} is fully booked for the selected dates.`
            : `Only ${plural(available, 'unit', 'units')} of ${product.name} ${available === 1 ? 'is' : 'are'} available for the selected dates.`;
      }

      lines.push({
        index,
        product,
        quantity: item.quantity,
        available,
        dailyRate: totals.dailyRate,
        lineTotal: totals.totalAmount,
        depositAmount: totals.depositAmount,
        problem,
        message,
      });
    }
    return lines;
  }

  private totals(lines: PricedLine[], settings: DeliveryConfig, destination: Coordinates | null) {
    const zero = new Prisma.Decimal(0);
    const subtotal = lines.reduce((sum, line) => sum.add(line.lineTotal), zero);
    const depositTotal = lines.reduce((sum, line) => sum.add(line.depositAmount), zero);
    // No fee is quoted for an empty cart or when delivery is switched off.
    const { fee, mode } =
      lines.length > 0 && settings.enabled
        ? quoteDeliveryFee({ settings, subtotal, destination })
        : { fee: zero, mode: settings.pricingMode };
    return { subtotal, depositTotal, deliveryFee: fee, total: subtotal.add(fee), mode };
  }

  private findByKey(userId: string, idempotencyKey: string) {
    return this.prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      include: orderInclude,
    });
  }

  private replay(order: OrderWithRelations, requestHash: string, user: PublicUser): OrderResponse {
    if (order.requestHash !== requestHash) throw new ConflictException(CHECKOUT_REUSED);
    return this.respond(order, user);
  }

  private assertVisible<T extends { userId: string }>(order: T | null, user: PublicUser): asserts order is T {
    // Other customers' orders are reported as missing, so their existence isn't revealed.
    if (!order || (!isAdmin(user) && order.userId !== user.id)) {
      throw new NotFoundException(ORDER_NOT_FOUND);
    }
  }

  private respond(order: OrderWithRelations, user: PublicUser): OrderResponse {
    const transitions = isAdmin(user)
      ? allowedOrderTransitions(
          order.status,
          order.items.map((item) => item.booking.status),
        )
      : [];
    return toOrderResponse(order, transitions);
  }
}

function coordinatesOf(delivery: DeliveryAddressDto): Coordinates | null {
  return typeof delivery.latitude === 'number' && typeof delivery.longitude === 'number'
    ? { latitude: delivery.latitude, longitude: delivery.longitude }
    : null;
}

/** Stable fingerprint of a checkout (everything except the idempotency key). */
export function checkoutHash(dto: CreateOrderDto): string {
  const d = dto.delivery;
  const canonical = JSON.stringify({
    items: dto.items.map((item) => [item.productId, item.quantity]),
    startDate: dto.startDate,
    endDate: dto.endDate,
    delivery: [
      d.firstName,
      d.lastName,
      d.phone,
      d.city,
      d.street,
      d.houseNumber,
      d.apartment ?? null,
      d.instructions ?? null,
      d.latitude ?? null,
      d.longitude ?? null,
    ],
  });
  return createHash('sha256').update(canonical).digest('hex');
}
