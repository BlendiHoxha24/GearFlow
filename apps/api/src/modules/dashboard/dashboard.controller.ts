import { Controller, Get, Header, Query } from '@nestjs/common';
import { Role } from '../../generated/prisma/client.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  DashboardService,
  type BookingsResponse,
  type RevenueResponse,
  type SummaryResponse,
  type TopProductsResponse,
} from './dashboard.service.js';
import { DashboardPagedQueryDto, DashboardRangeQueryDto } from './dto/dashboard-query.dto.js';

/** Admin analytics. Every endpoint accepts ?from=YYYY-MM-DD&to=YYYY-MM-DD. */
@Roles(Role.ADMIN)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** GET /api/v1/dashboard/summary */
  @Get('summary')
  @Header('Cache-Control', 'no-store')
  summary(@Query() query: DashboardRangeQueryDto): Promise<SummaryResponse> {
    return this.dashboard.summary(query);
  }

  /** GET /api/v1/dashboard/revenue: monthly revenue from completed payments */
  @Get('revenue')
  @Header('Cache-Control', 'no-store')
  revenue(@Query() query: DashboardRangeQueryDto): Promise<RevenueResponse> {
    return this.dashboard.revenue(query);
  }

  /** GET /api/v1/dashboard/bookings: bookings by status + recent bookings (paginated) */
  @Get('bookings')
  @Header('Cache-Control', 'no-store')
  bookings(@Query() query: DashboardPagedQueryDto): Promise<BookingsResponse> {
    return this.dashboard.bookings(query);
  }

  /** GET /api/v1/dashboard/top-products: most rented products (paginated) */
  @Get('top-products')
  @Header('Cache-Control', 'no-store')
  topProducts(@Query() query: DashboardPagedQueryDto): Promise<TopProductsResponse> {
    return this.dashboard.topProducts(query);
  }
}
