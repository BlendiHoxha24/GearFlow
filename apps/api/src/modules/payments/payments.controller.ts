import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Paginated } from '../../common/dto/pagination.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import type { PublicUser } from '../users/user.types.js';
import {
  CompleteDemoPaymentDto,
  CreatePayPalOrderDto,
  ListPaymentsQueryDto,
  PayPalOrderActionDto,
} from './dto/payment.dto.js';
import type { CreateOrderResponse, PaymentResponse, PaymentsConfigResponse } from './payment.types.js';
import { PaymentsService } from './payments.service.js';

const PAYMENT_RATE_LIMIT = { default: { limit: 20, ttl: 60_000 } };

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** GET /api/v1/payments/config (public): whether payments are enabled + public PayPal client ID. */
  @Public()
  @Get('config')
  config(): PaymentsConfigResponse {
    return this.payments.config();
  }

  /** POST /api/v1/payments/paypal/create-order { bookingId } */
  @Throttle(PAYMENT_RATE_LIMIT)
  @Post('paypal/create-order')
  @HttpCode(HttpStatus.CREATED)
  createOrder(@Body() dto: CreatePayPalOrderDto, @CurrentUser() user: PublicUser): Promise<CreateOrderResponse> {
    return this.payments.createOrder(dto.bookingId, user);
  }

  /** POST /api/v1/payments/paypal/capture-order { orderId } */
  @Throttle(PAYMENT_RATE_LIMIT)
  @Post('paypal/capture-order')
  @HttpCode(HttpStatus.OK)
  captureOrder(@Body() dto: PayPalOrderActionDto, @CurrentUser() user: PublicUser): Promise<PaymentResponse> {
    return this.payments.captureOrder(dto.orderId, user);
  }

  /** POST /api/v1/payments/paypal/cancel-order { orderId }: customer closed the PayPal window */
  @Throttle(PAYMENT_RATE_LIMIT)
  @Post('paypal/cancel-order')
  @HttpCode(HttpStatus.OK)
  cancelOrder(@Body() dto: PayPalOrderActionDto, @CurrentUser() user: PublicUser): Promise<PaymentResponse> {
    return this.payments.cancelOrder(dto.orderId, user);
  }

  /**
   * POST /api/v1/payments/demo/complete { bookingId }: simulated test payment, no real money.
   * Development only: responds 404 in any other environment.
   */
  @Throttle(PAYMENT_RATE_LIMIT)
  @Post('demo/complete')
  @HttpCode(HttpStatus.CREATED)
  completeDemoPayment(@Body() dto: CompleteDemoPaymentDto, @CurrentUser() user: PublicUser): Promise<PaymentResponse> {
    return this.payments.completeDemoPayment(dto.bookingId, user);
  }

  /** GET /api/v1/payments: own payments (admins: all) */
  @Get()
  findAll(@Query() query: ListPaymentsQueryDto, @CurrentUser() user: PublicUser): Promise<Paginated<PaymentResponse>> {
    return this.payments.findAll(query, user);
  }

  /** GET /api/v1/payments/:id */
  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: PublicUser): Promise<PaymentResponse> {
    return this.payments.findOne(id, user);
  }
}
