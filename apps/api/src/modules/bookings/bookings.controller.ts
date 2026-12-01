import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Paginated } from '../../common/dto/pagination.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import type { PublicUser } from '../users/user.types.js';
import type { BookingResponse } from './booking.types.js';
import { BookingsService, type AvailabilityResponse } from './bookings.service.js';
import {
  AvailabilityQueryDto,
  CreateBookingDto,
  ListBookingsQueryDto,
  UpdateBookingDto,
} from './dto/booking.dto.js';

const uuid = new ParseUUIDPipe();

/**
 * All booking routes require a signed-in user (global JwtAuthGuard), except the
 * public availability check. Customers only see and manage their own bookings.
 */
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** GET /api/v1/bookings/availability?productId&startDate&endDate (public) */
  @Public()
  @Get('availability')
  availability(@Query() query: AvailabilityQueryDto): Promise<AvailabilityResponse> {
    return this.bookings.availability(query);
  }

  /** POST /api/v1/bookings */
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post()
  create(@Body() dto: CreateBookingDto, @CurrentUser() user: PublicUser): Promise<BookingResponse> {
    return this.bookings.create(dto, user);
  }

  /** GET /api/v1/bookings?status&q&sort&page&pageSize */
  @Get()
  findAll(
    @Query() query: ListBookingsQueryDto,
    @CurrentUser() user: PublicUser,
  ): Promise<Paginated<BookingResponse>> {
    return this.bookings.findAll(query, user);
  }

  /** GET /api/v1/bookings/:id */
  @Get(':id')
  findOne(@Param('id', uuid) id: string, @CurrentUser() user: PublicUser): Promise<BookingResponse> {
    return this.bookings.findOne(id, user);
  }

  /**
   * PATCH /api/v1/bookings/:id
   * Dates, quantity and notes (customers: pending bookings; admins: pending/confirmed).
   * `status` is admin-only and follows the booking lifecycle.
   */
  @Patch(':id')
  update(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateBookingDto,
    @CurrentUser() user: PublicUser,
  ): Promise<BookingResponse> {
    return this.bookings.update(id, dto, user);
  }

  /** PATCH /api/v1/bookings/:id/cancel */
  @Patch(':id/cancel')
  cancel(@Param('id', uuid) id: string, @CurrentUser() user: PublicUser): Promise<BookingResponse> {
    return this.bookings.cancel(id, user);
  }
}
