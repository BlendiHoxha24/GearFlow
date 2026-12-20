import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsOmittable } from '../../../common/validation/omittable.js';
import { trim, trimLower, trimToNull } from '../../../common/dto/transforms.js';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '../../../common/utils/slug.js';
import { IsMoney } from '../../../common/validation/money.js';
import { ProductStatus } from '../../../generated/prisma/client.js';

/** Upper bound for prices entered by admins (guards against typos like 1000000). */
export const MAX_PRICE = 100_000;
export const MAX_QUANTITY = 10_000;

const nullable = (_: object, value: unknown) => value !== null;

// Validators run bottom-up; only the first failing message per field is returned.
// Currency is not accepted from clients: all products are priced in EUR.

export class CreateProductDto {
  @MaxLength(200, { message: 'Name must be at most 200 characters' })
  @IsNotEmpty({ message: 'Name is required' })
  @IsString({ message: 'Name is required' })
  @Transform(trim)
  name!: string;

  /** Optional; generated from the name when omitted. */
  @Matches(SLUG_PATTERN, {
    message: 'Slug may only contain lowercase letters, numbers and single hyphens',
  })
  @MaxLength(SLUG_MAX_LENGTH)
  @IsString()
  @Transform(trimLower)
  @IsOmittable()
  slug?: string;

  @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, {
    message: 'SKU may only contain letters, numbers, dots, dashes and underscores',
  })
  @MaxLength(64, { message: 'SKU must be at most 64 characters' })
  @IsString()
  @ValidateIf(nullable)
  @Transform(trimToNull)
  @IsOptional()
  sku?: string | null;

  @MaxLength(120, { message: 'Brand must be at most 120 characters' })
  @IsString()
  @ValidateIf(nullable)
  @Transform(trimToNull)
  @IsOptional()
  brand?: string | null;

  @MaxLength(120, { message: 'Model must be at most 120 characters' })
  @IsString()
  @ValidateIf(nullable)
  @Transform(trimToNull)
  @IsOptional()
  model?: string | null;

  @MaxLength(10_000, { message: 'Description must be at most 10,000 characters' })
  @IsString()
  @ValidateIf(nullable)
  @Transform(trimToNull)
  @IsOptional()
  description?: string | null;

  @IsUUID('all', { message: 'Select a valid category' })
  @IsNotEmpty({ message: 'Category is required' })
  categoryId!: string;

  /** Price per day in EUR, as a decimal string ("49.90"). */
  @IsMoney(
    { max: MAX_PRICE },
    { message: `Daily rate must be between 0.01 and ${MAX_PRICE} with at most 2 decimals` },
  )
  @IsNotEmpty({ message: 'Daily rate is required' })
  dailyRate!: string;

  /** Refundable deposit per unit in EUR. Defaults to 0. */
  @IsMoney(
    { allowZero: true, max: MAX_PRICE },
    { message: `Deposit must be between 0 and ${MAX_PRICE} with at most 2 decimals` },
  )
  @IsOmittable()
  depositAmount?: string;

  @Max(MAX_QUANTITY, { message: `Quantity must be at most ${MAX_QUANTITY}` })
  @Min(1, { message: 'Quantity must be at least 1' })
  @IsInt({ message: 'Quantity must be a whole number' })
  @Type(() => Number)
  @IsOmittable()
  quantity?: number;

  @IsEnum(ProductStatus, { message: 'Status must be ACTIVE or INACTIVE' })
  @IsOmittable()
  status?: ProductStatus;
}

export class UpdateProductDto extends PartialType(CreateProductDto, { skipNullProperties: false }) {}
