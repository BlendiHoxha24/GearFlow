import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { containsText } from '../../common/utils/search.js';
import { DEFAULT_PAGE_SIZE, paginationMeta, type Paginated } from '../../common/dto/pagination.js';
import { fieldValidationError } from '../../common/http-errors.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  BookingStatus,
  PaymentStatus,
  Prisma,
  ProductStatus,
  Role,
} from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';
import { freeUnits, lockProducts } from './booking-availability.js';
import { availableUnits, calculateBookingTotals, validateRentalPeriod } from './booking-calculations.js';
import { fromDbDate, rentalDays, toDbDate, todayIn } from './booking-dates.js';
import {
  bookingPermissions,
  canEdit,
  RESERVING_STATUSES,
  transitionError,
  type Actor,
} from './booking-rules.js';
import {
  bookingInclude,
  toBookingResponse,
  type BookingResponse,
  type BookingWithRelations,
} from './booking.types.js';
import type {
  AvailabilityQueryDto,
  BookingSort,
  CreateBookingDto,
  ListBookingsQueryDto,
  UpdateBookingDto,
} from './dto/booking.dto.js';

/** Injection token for the clock (overridable in tests). */
export const BOOKING_CLOCK = Symbol('BOOKING_CLOCK');
export type Clock = () => Date;

export const BOOKING_NOT_FOUND = 'Booking not found';
export const PRODUCT_UNAVAILABLE = 'This product is not available for booking';

const SORT_ORDERS: Record<BookingSort, Prisma.BookingOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  start_asc: [{ startDate: 'asc' }, { id: 'asc' }],
  start_desc: [{ startDate: 'desc' }, { id: 'desc' }],
};

const TRANSACTION_OPTIONS = { timeout: 10_000, maxWait: 5_000 };

export interface AvailabilityResponse {
  productId: string;
  startDate: string;
  endDate: string;
  days: number;
  /** Units of the product that exist in total. */
  stock: number;
  /** Units free for the whole requested period. */
  available: number;
}

type Tx = Prisma.TransactionClient;

const actorOf = (user: PublicUser): Actor => ({ isAdmin: user.role === Role.ADMIN });

/** Loaded with bookings that are about to change, so payment and order state can be checked. */
const paymentStatuses = {
  payments: { select: { status: true } },
  orderItem: { select: { orderId: true } },
} as const;

@Injectable()
export class BookingsService {
  private readonly timeZone: string;
  private readonly clock: Clock;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<EnvironmentVariables, true>,
    @Optional() @Inject(BOOKING_CLOCK) clock?: Clock,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
    this.clock = clock ?? (() => new Date());
  }

  /** Today's date in the business time zone. */
  today(): string {
    return todayIn(this.timeZone, this.clock());
  }

  // ─── Availability ──────────────────────────────────────────────────────

  async availability(query: AvailabilityQueryDto): Promise<AvailabilityResponse> {
    this.assertPeriod(query.startDate, query.endDate, this.today());

    // Product and its overlapping reservations in one query (one database round trip).
    const product = await this.prisma.product.findUnique({
      where: { id: query.productId },
      select: {
        id: true,
        status: true,
        quantity: true,
        bookings: {
          where: {
            status: { in: RESERVING_STATUSES },
            startDate: { lte: toDbDate(query.endDate) },
            endDate: { gte: toDbDate(query.startDate) },
          },
          select: { startDate: true, endDate: true, quantity: true },
        },
      },
    });
    if (!product || product.status !== ProductStatus.ACTIVE) {
      throw new NotFoundException(PRODUCT_UNAVAILABLE);
    }

    return {
      productId: product.id,
      startDate: query.startDate,
      endDate: query.endDate,
      days: rentalDays(query.startDate, query.endDate),
      stock: product.quantity,
      available: availableUnits(
        product.quantity,
        product.bookings.map((b) => ({
          startDate: fromDbDate(b.startDate),
          endDate: fromDbDate(b.endDate),
          quantity: b.quantity,
        })),
        query.startDate,
        query.endDate,
      ),
    };
  }

  // ─── Create ────────────────────────────────────────────────────────────

  async create(dto: CreateBookingDto, user: PublicUser): Promise<BookingResponse> {
    const quantity = dto.quantity ?? 1;
    const today = this.today();
    this.assertPeriod(dto.startDate, dto.endDate, today);

    const booking = await this.prisma.$transaction(async (tx) => {
      // Serialise bookings per product: concurrent requests wait here, so two
      // customers can never both book the last available unit.
      await this.lockProduct(tx, dto.productId);

      const product = await tx.product.findUnique({
        where: { id: dto.productId },
        select: {
          id: true,
          status: true,
          quantity: true,
          dailyRate: true,
          depositAmount: true,
          currency: true,
        },
      });
      if (!product || product.status !== ProductStatus.ACTIVE) {
        throw fieldValidationError('productId', PRODUCT_UNAVAILABLE);
      }

      await this.assertUnitsAvailable(tx, product, dto.startDate, dto.endDate, quantity);

      // Price is taken from the database at this moment and stored on the booking.
      const totals = calculateBookingTotals({
        dailyRate: product.dailyRate,
        depositPerUnit: product.depositAmount,
        quantity,
        startDate: dto.startDate,
        endDate: dto.endDate,
      });

      return tx.booking.create({
        data: {
          user: { connect: { id: user.id } },
          product: { connect: { id: product.id } },
          startDate: toDbDate(dto.startDate),
          endDate: toDbDate(dto.endDate),
          quantity,
          status: BookingStatus.PENDING,
          dailyRate: totals.dailyRate,
          totalAmount: totals.totalAmount,
          depositAmount: totals.depositAmount,
          currency: product.currency,
          notes: dto.notes ?? null,
        },
        include: bookingInclude,
      });
    }, TRANSACTION_OPTIONS);

    return this.respond(booking, user, today);
  }

  // ─── Read ──────────────────────────────────────────────────────────────

  async findAll(query: ListBookingsQueryDto, user: PublicUser): Promise<Paginated<BookingResponse>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = this.buildWhere(query, user);

    // Count and page run in parallel: one round trip instead of BEGIN + 2 queries + COMMIT.

    const [total, bookings] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        orderBy: SORT_ORDERS[query.sort ?? 'newest'],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: bookingInclude,
      }),
    ]);

    const today = this.today();
    return {
      items: bookings.map((b) => this.respond(b, user, today)),
      meta: paginationMeta(page, pageSize, total),
    };
  }

  /** Customers only ever see their own bookings; admins see all. */
  buildWhere(query: ListBookingsQueryDto, user: PublicUser): Prisma.BookingWhereInput {
    const { isAdmin } = actorOf(user);
    const where: Prisma.BookingWhereInput = {
      userId: isAdmin ? undefined : user.id,
      status: query.status,
    };
    const q = query.q?.trim();
    if (q) {
      const contains = containsText(q);
      where.OR = isAdmin
        ? [
            { product: { name: contains } },
            { user: { email: contains } },
            { user: { firstName: contains } },
            { user: { lastName: contains } },
          ]
        : [{ product: { name: contains } }];
    }
    return where;
  }

  async findOne(id: string, user: PublicUser): Promise<BookingResponse> {
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    this.assertVisible(booking, user);
    return this.respond(booking, user, this.today());
  }

  // ─── Update ────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateBookingDto, user: PublicUser): Promise<BookingResponse> {
    const actor = actorOf(user);
    const scheduleChange =
      dto.startDate !== undefined || dto.endDate !== undefined || dto.quantity !== undefined;
    const notesChange = dto.notes !== undefined;

    if (dto.status !== undefined) {
      if (!actor.isAdmin) {
        throw new ForbiddenException('Only administrators can change the booking status');
      }
      if (scheduleChange || notesChange) {
        throw fieldValidationError('status', 'Change the status separately from other details');
      }
      return this.changeStatus(id, dto.status, user);
    }
    if (!scheduleChange && !notesChange) {
      throw new BadRequestException('No changes were provided');
    }

    const today = this.today();
    const booking = await this.prisma.$transaction(async (tx) => {
      await this.lockBooking(tx, id);
      const current = await tx.booking.findUnique({ where: { id }, include: paymentStatuses });
      this.assertVisible(current, user);
      const state = this.stateOf(current);
      if (!canEdit(state, actor)) {
        throw new ConflictException(
          state.paid
            ? 'A paid booking can no longer be changed'
            : `A ${current.status.toLowerCase()} booking can no longer be changed`,
        );
      }

      const data: Prisma.BookingUpdateInput = {};
      if (notesChange) data.notes = dto.notes;

      if (scheduleChange) {
        const startDate = dto.startDate ?? state.startDate;
        const endDate = dto.endDate ?? state.endDate;
        const quantity = dto.quantity ?? current.quantity;

        if (dto.startDate !== undefined || dto.endDate !== undefined) {
          // An unchanged start date may already be today or in the past (confirmed bookings).
          const reference = dto.startDate === undefined && startDate < today ? startDate : today;
          this.assertPeriod(startDate, endDate, reference);
        }

        await this.lockProduct(tx, current.productId);
        const product = await tx.product.findUniqueOrThrow({
          where: { id: current.productId },
          select: { id: true, quantity: true },
        });
        await this.assertUnitsAvailable(tx, product, startDate, endDate, quantity, current.id);

        // Keep the original daily rate and deposit per unit: price changes made to the
        // product after booking never affect existing bookings.
        const totals = calculateBookingTotals({
          dailyRate: current.dailyRate,
          depositPerUnit: current.depositAmount.div(current.quantity),
          quantity,
          startDate,
          endDate,
        });
        Object.assign(data, {
          startDate: toDbDate(startDate),
          endDate: toDbDate(endDate),
          quantity,
          totalAmount: totals.totalAmount,
          depositAmount: totals.depositAmount,
        });
      }

      return tx.booking.update({ where: { id }, data, include: bookingInclude });
    }, TRANSACTION_OPTIONS);

    return this.respond(booking, user, today);
  }

  cancel(id: string, user: PublicUser): Promise<BookingResponse> {
    return this.changeStatus(id, BookingStatus.CANCELLED, user);
  }

  private async changeStatus(
    id: string,
    to: BookingStatus,
    user: PublicUser,
  ): Promise<BookingResponse> {
    const today = this.today();
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.lockBooking(tx, id);
      const current = await tx.booking.findUnique({ where: { id }, include: paymentStatuses });
      this.assertVisible(current, user);

      const error = transitionError(this.stateOf(current), to, actorOf(user), today);
      if (error) throw new ConflictException(error);

      const now = this.clock();
      return tx.booking.update({
        where: { id },
        data: {
          status: to,
          ...(to === BookingStatus.CONFIRMED ? { confirmedAt: now } : {}),
          ...(to === BookingStatus.CANCELLED ? { cancelledAt: now } : {}),
        },
        include: bookingInclude,
      });
    }, TRANSACTION_OPTIONS);
    return this.respond(updated, user, today);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────

  private assertPeriod(startDate: string, endDate: string, today: string): void {
    const error = validateRentalPeriod(startDate, endDate, today);
    if (error) throw fieldValidationError(error.field, error.message);
  }

  /**
   * Payments take the same lock, so a booking can't be paid while it is being
   * changed or cancelled. Always lock the booking before its product.
   */
  private async lockBooking(tx: Tx, id: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id}::uuid FOR UPDATE`;
  }

  private async lockProduct(tx: Tx, productId: string): Promise<void> {
    await lockProducts(tx, [productId]);
  }

  /** Units free for the whole period, ignoring `excludeBookingId` (when rescheduling). */
  private freeUnits(
    db: Tx | PrismaService,
    product: { id: string; quantity: number },
    startDate: string,
    endDate: string,
    excludeBookingId?: string,
  ): Promise<number> {
    return freeUnits(db, product, startDate, endDate, excludeBookingId);
  }

  private async assertUnitsAvailable(
    tx: Tx,
    product: { id: string; quantity: number },
    startDate: string,
    endDate: string,
    quantity: number,
    excludeBookingId?: string,
  ): Promise<void> {
    if (quantity > product.quantity) {
      throw fieldValidationError(
        'quantity',
        `Only ${product.quantity} unit${product.quantity === 1 ? '' : 's'} of this product exist`,
      );
    }
    const free = await this.freeUnits(tx, product, startDate, endDate, excludeBookingId);
    if (quantity > free) {
      const message =
        free === 0
          ? 'This product is fully booked for the selected dates'
          : `Only ${free} unit${free === 1 ? ' is' : 's are'} available for the selected dates`;
      throw new ConflictException({
        statusCode: 409,
        message,
        error: 'Conflict',
        errors: { quantity: [message] },
        available: free,
      });
    }
  }

  private assertVisible<T extends { userId: string }>(
    booking: T | null,
    user: PublicUser,
  ): asserts booking is T {
    // Other customers' bookings are reported as missing, not forbidden, so their
    // existence is not revealed.
    if (!booking || (user.role !== Role.ADMIN && booking.userId !== user.id)) {
      throw new NotFoundException(BOOKING_NOT_FOUND);
    }
  }

  private stateOf(booking: {
    status: BookingStatus;
    startDate: Date;
    endDate: Date;
    payments?: Array<{ status: PaymentStatus }>;
    /** Present when the booking belongs to a delivery order. */
    orderItem?: object | null;
  }) {
    return {
      status: booking.status,
      startDate: fromDbDate(booking.startDate),
      endDate: fromDbDate(booking.endDate),
      paid: booking.payments?.some((p) => p.status === PaymentStatus.COMPLETED) ?? false,
      inOrder: Boolean(booking.orderItem),
    };
  }

  private respond(booking: BookingWithRelations, user: PublicUser, today: string): BookingResponse {
    const actor = { ...actorOf(user), isOwner: booking.userId === user.id };
    return toBookingResponse(booking, bookingPermissions(this.stateOf(booking), actor, today));
  }
}
