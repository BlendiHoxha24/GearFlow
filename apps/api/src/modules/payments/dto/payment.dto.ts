import { IsEnum, IsNotEmpty, IsOptional, IsUUID, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.js';
import { PaymentStatus } from '../../../generated/prisma/client.js';

/** PayPal order IDs are short upper-case alphanumeric strings, e.g. 5O190127TN364715T. */
export const PAYPAL_ORDER_ID = /^[A-Z0-9]{10,36}$/;

export class CreatePayPalOrderDto {
  /** Only the booking is sent; the amount is always taken from the database. */
  @IsUUID('all', { message: 'Select a valid booking' })
  @IsNotEmpty({ message: 'Booking is required' })
  bookingId!: string;
}

export class CompleteDemoPaymentDto {
  /** Only the booking is sent; the amount is always taken from the database. */
  @IsUUID('all', { message: 'Select a valid booking' })
  @IsNotEmpty({ message: 'Booking is required' })
  bookingId!: string;
}

export class PayPalOrderActionDto {
  @Matches(PAYPAL_ORDER_ID, { message: 'Invalid PayPal order ID' })
  @IsNotEmpty({ message: 'PayPal order ID is required' })
  orderId!: string;
}

export class ListPaymentsQueryDto extends PaginationQueryDto {
  @IsEnum(PaymentStatus, { message: 'Invalid payment status' })
  @IsOptional()
  status?: PaymentStatus;

  @IsUUID('all', { message: 'bookingId must be a valid ID' })
  @IsOptional()
  bookingId?: string;
}
