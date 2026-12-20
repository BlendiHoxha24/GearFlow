import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsOmittable } from '../../../common/validation/omittable.js';
import { PaginationQueryDto } from '../../../common/dto/pagination.js';
import { trim, trimToNull } from '../../../common/dto/transforms.js';
import { BookingStatus } from '../../../generated/prisma/client.js';
import { MAX_BOOKING_QUANTITY } from '../booking-calculations.js';
import { IsDateOnly } from '../../../common/validation/date-only.js';

// Validators run bottom-up; only the first failing message per field is returned.

export class CreateBookingDto {
  @IsUUID('all', { message: 'Select a valid product' })
  @IsNotEmpty({ message: 'Product is required' })
  productId!: string;

  @IsDateOnly({ message: 'Enter a valid start date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'Start date is required' })
  startDate!: string;

  @IsDateOnly({ message: 'Enter a valid end date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'End date is required' })
  endDate!: string;

  @Max(MAX_BOOKING_QUANTITY, { message: `Quantity must be at most ${MAX_BOOKING_QUANTITY}` })
  @Min(1, { message: 'Quantity must be at least 1' })
  @IsInt({ message: 'Quantity must be a whole number' })
  @Type(() => Number)
  @IsOmittable()
  quantity?: number;

  @MaxLength(1000, { message: 'Notes must be at most 1000 characters' })
  @IsString()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimToNull)
  @IsOptional()
  notes?: string | null;
}

export class UpdateBookingDto {
  @IsDateOnly({ message: 'Enter a valid start date (YYYY-MM-DD)' })
  @IsOmittable()
  startDate?: string;

  @IsDateOnly({ message: 'Enter a valid end date (YYYY-MM-DD)' })
  @IsOmittable()
  endDate?: string;

  @Max(MAX_BOOKING_QUANTITY, { message: `Quantity must be at most ${MAX_BOOKING_QUANTITY}` })
  @Min(1, { message: 'Quantity must be at least 1' })
  @IsInt({ message: 'Quantity must be a whole number' })
  @Type(() => Number)
  @IsOmittable()
  quantity?: number;

  @MaxLength(1000, { message: 'Notes must be at most 1000 characters' })
  @IsString()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimToNull)
  @IsOptional()
  notes?: string | null;

  /** Admins only. Use PATCH /bookings/:id/cancel to cancel. */
  @IsEnum(BookingStatus, { message: 'Invalid booking status' })
  @IsOmittable()
  status?: BookingStatus;
}

export const BOOKING_SORTS = ['newest', 'oldest', 'start_asc', 'start_desc'] as const;
export type BookingSort = (typeof BOOKING_SORTS)[number];

export class ListBookingsQueryDto extends PaginationQueryDto {
  @IsEnum(BookingStatus, { message: 'Invalid booking status' })
  @IsOptional()
  status?: BookingStatus;

  /** Admins only: searches product name, customer name and email. */
  @MaxLength(100)
  @IsString()
  @Transform(trim)
  @IsOptional()
  q?: string;

  @IsIn(BOOKING_SORTS, { message: `sort must be one of: ${BOOKING_SORTS.join(', ')}` })
  @IsOptional()
  sort?: BookingSort = 'newest';
}

export class AvailabilityQueryDto {
  @IsUUID('all', { message: 'productId must be a valid ID' })
  @IsNotEmpty({ message: 'productId is required' })
  productId!: string;

  @IsDateOnly({ message: 'Enter a valid start date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'startDate is required' })
  startDate!: string;

  @IsDateOnly({ message: 'Enter a valid end date (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'endDate is required' })
  endDate!: string;
}
