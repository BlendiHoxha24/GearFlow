import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Paginated } from '../../common/dto/pagination.js';
import { Role } from '../../generated/prisma/client.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { PublicUser } from '../users/user.types.js';
import {
  CreateOrderDto,
  ListOrdersQueryDto,
  OrderCartDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';
import type { OrderResponse } from './order.types.js';
import { OrdersService, type QuoteResponse } from './orders.service.js';

const uuid = new ParseUUIDPipe();

/**
 * Home delivery orders. Every route except the price quote requires a signed-in
 * user (global JwtAuthGuard). Customers only see their own orders; status
 * changes are for administrators only.
 */
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** POST /api/v1/orders/quote (public) { items, startDate, endDate }: prices from the database. */
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('quote')
  @HttpCode(HttpStatus.OK)
  quote(@Body() dto: OrderCartDto): Promise<QuoteResponse> {
    return this.orders.quote(dto);
  }

  /** POST /api/v1/orders { idempotencyKey, items, startDate, endDate, delivery } */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: PublicUser): Promise<OrderResponse> {
    return this.orders.create(dto, user);
  }

  /** GET /api/v1/orders?status&q&sort&page&pageSize: own orders (admins: all). */
  @Get()
  findAll(@Query() query: ListOrdersQueryDto, @CurrentUser() user: PublicUser): Promise<Paginated<OrderResponse>> {
    return this.orders.findAll(query, user);
  }

  /** GET /api/v1/orders/:id (owner or admin) */
  @Get(':id')
  findOne(@Param('id', uuid) id: string, @CurrentUser() user: PublicUser): Promise<OrderResponse> {
    return this.orders.findOne(id, user);
  }

  /** PATCH /api/v1/orders/:id/status { status } (admin) */
  @Roles(Role.ADMIN)
  @Patch(':id/status')
  updateStatus(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: PublicUser,
  ): Promise<OrderResponse> {
    return this.orders.changeStatus(id, dto.status, user);
  }
}
