import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.js';
import { trim } from '../../../common/dto/transforms.js';
import { IsMoney } from '../../../common/validation/money.js';
import { ProductStatus } from '../../../generated/prisma/client.js';

export const PRODUCT_SORTS = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'name_asc',
  'name_desc',
] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export class ListProductsQueryDto extends PaginationQueryDto {
  /** Searches name, brand and model (every word must match one of them). */
  @MaxLength(100, { message: 'Search must be at most 100 characters' })
  @IsString()
  @Transform(trim)
  @IsOptional()
  q?: string;

  @IsUUID('all', { message: 'categoryId must be a valid ID' })
  @IsOptional()
  categoryId?: string;

  /** Only honoured for admins; visitors always see ACTIVE products. */
  @IsEnum(ProductStatus, { message: 'status must be ACTIVE or INACTIVE' })
  @IsOptional()
  status?: ProductStatus;

  @IsMoney({ allowZero: true }, { message: 'minPrice must be a valid amount' })
  @IsOptional()
  minPrice?: string;

  @IsMoney({ allowZero: true }, { message: 'maxPrice must be a valid amount' })
  @IsOptional()
  maxPrice?: string;

  @IsIn(PRODUCT_SORTS, { message: `sort must be one of: ${PRODUCT_SORTS.join(', ')}` })
  @IsOptional()
  sort?: ProductSort = 'newest';
}
