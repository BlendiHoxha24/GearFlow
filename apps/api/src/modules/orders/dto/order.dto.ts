import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
  type ValidationOptions,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.js';
import { trim, trimToNull } from '../../../common/dto/transforms.js';
import { IsDateOnly } from '../../../common/validation/date-only.js';
import { OrderStatus } from '../../../generated/prisma/client.js';
import { MAX_BOOKING_QUANTITY } from '../../bookings/booking-calculations.js';

// Validators run bottom-up; only the first failing message per field is returned.

/** Most products in one order. */
export const MAX_ORDER_ITEMS = 20;

/**
 * Phone numbers: digits with optional leading +, spaces, dashes, dots and
 * parentheses; 6–15 digits in total (E.164 allows at most 15).
 */
export const PHONE_PATTERN = /^\+?[0-9 ()./-]{6,32}$/;
const phoneDigits = (value: string) => value.replace(/\D/g, '').length;

/** House numbers like "12", "12a", "12/3", "12-14". */
export const HOUSE_NUMBER_PATTERN = /^[0-9A-Za-z][0-9A-Za-z /-]{0,19}$/;

/** Rejects the same product twice in one order (change the quantity instead). */
function HasUniqueProducts(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'hasUniqueProducts',
      validator: {
        validate: (items: unknown) => {
          if (!Array.isArray(items)) return true;
          const ids = items.map((item) => (item as { productId?: unknown })?.productId);
          return new Set(ids).size === ids.length;
        },
      },
    },
    options,
  );
}

function HasPhoneDigits(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'hasPhoneDigits',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && phoneDigits(value) >= 6 && phoneDigits(value) <= 15,
      },
    },
    options,
  );
}

/** Both coordinates or neither. */
function PairedWith(other: 'latitude' | 'longitude', options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'pairedWith',
      validator: {
        validate: (value: unknown, args) => {
          const object = (args?.object ?? {}) as Record<string, unknown>;
          const otherValue = object[other];
          return (value === undefined || value === null) === (otherValue === undefined || otherValue === null);
        },
      },
    },
    options,
  );
}

export class OrderItemDto {
  @IsUUID('all', { message: 'Select a valid product' })
  @IsNotEmpty({ message: 'Product is required' })
  productId!: string;

  @Max(MAX_BOOKING_QUANTITY, { message: `Quantity must be at most ${MAX_BOOKING_QUANTITY}` })
  @Min(1, { message: 'Quantity must be at least 1' })
  @IsInt({ message: 'Quantity must be a whole number' })
  @Type(() => Number)
  quantity!: number;
}

/** What to price: products and the rental period. Shared by quotes and orders. */
export class OrderCartDto {
  @HasUniqueProducts({ message: 'Each product can only appear once. Change its quantity instead.' })
  @ArrayMaxSize(MAX_ORDER_ITEMS, { message: `An order can contain at most ${MAX_ORDER_ITEMS} products` })
  @ArrayMinSize(1, { message: 'Add at least one product' })
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  @IsArray({ message: 'items must be a list' })
  items!: OrderItemDto[];

  /** First rental day; the equipment is delivered on this day. */
  @IsDateOnly({ message: 'Enter a valid delivery date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'Delivery date is required' })
  startDate!: string;

  /** Last rental day (inclusive). */
  @IsDateOnly({ message: 'Enter a valid end date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'End date is required' })
  endDate!: string;
}

/** Delivery contact and address. Coordinates are optional: a map pin is never required. */
export class DeliveryAddressDto {
  @MaxLength(100, { message: 'First name must be at most 100 characters' })
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  @Transform(trim)
  firstName!: string;

  @MaxLength(100, { message: 'Last name must be at most 100 characters' })
  @IsString()
  @IsNotEmpty({ message: 'Last name is required' })
  @Transform(trim)
  lastName!: string;

  @HasPhoneDigits({ message: 'Enter a phone number with 6 to 15 digits' })
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. +49 30 1234567' })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Transform(trim)
  phone!: string;

  @MaxLength(100, { message: 'City must be at most 100 characters' })
  @IsString()
  @IsNotEmpty({ message: 'City is required' })
  @Transform(trim)
  city!: string;

  @MaxLength(200, { message: 'Street must be at most 200 characters' })
  @IsString()
  @IsNotEmpty({ message: 'Street is required' })
  @Transform(trim)
  street!: string;

  @Matches(HOUSE_NUMBER_PATTERN, { message: 'Enter a valid house number, e.g. 12, 12a or 12/3' })
  @IsString()
  @IsNotEmpty({ message: 'House number is required' })
  @Transform(trim)
  houseNumber!: string;

  @MaxLength(20, { message: 'Apartment must be at most 20 characters' })
  @IsString()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimToNull)
  @IsOptional()
  apartment?: string | null;

  @MaxLength(500, { message: 'Delivery instructions must be at most 500 characters' })
  @IsString()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimToNull)
  @IsOptional()
  instructions?: string | null;

  @PairedWith('longitude', { message: 'Set both latitude and longitude, or neither' })
  @IsLatitude({ message: 'Latitude must be between -90 and 90' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Latitude must be a number' })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsOptional()
  latitude?: number | null;

  @PairedWith('latitude', { message: 'Set both latitude and longitude, or neither' })
  @IsLongitude({ message: 'Longitude must be between -180 and 180' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Longitude must be a number' })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsOptional()
  longitude?: number | null;
}

export class CreateOrderDto extends OrderCartDto {
  /**
   * Generated by the client once per checkout. Submitting the same checkout again
   * (double click, retry after a network error) returns the order that was created.
   */
  @IsUUID('all', { message: 'idempotencyKey must be a UUID' })
  @IsNotEmpty({ message: 'idempotencyKey is required' })
  idempotencyKey!: string;

  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  @IsNotEmpty({ message: 'Delivery details are required' })
  delivery!: DeliveryAddressDto;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus, { message: 'Invalid order status' })
  @IsNotEmpty({ message: 'Status is required' })
  status!: OrderStatus;
}

export const ORDER_SORTS = ['newest', 'oldest', 'delivery_asc', 'delivery_desc'] as const;
export type OrderSort = (typeof ORDER_SORTS)[number];

export class ListOrdersQueryDto extends PaginationQueryDto {
  @IsEnum(OrderStatus, { message: 'Invalid order status' })
  @IsOptional()
  status?: OrderStatus;

  /**
   * Admins: order reference, customer name, email or phone, and delivery city or street.
   * Customers: order reference or product name.
   */
  @MaxLength(100)
  @IsString()
  @Transform(trim)
  @IsOptional()
  q?: string;

  @IsIn(ORDER_SORTS, { message: `sort must be one of: ${ORDER_SORTS.join(', ')}` })
  @IsOptional()
  sort?: OrderSort = 'newest';
}
