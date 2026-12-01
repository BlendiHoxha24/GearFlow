import { IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.js';
import { IsDateOnly } from '../../../common/validation/date-only.js';

/** Optional analytics window. Defaults to the current month and the 11 before it. */
export class DashboardRangeQueryDto {
  @IsDateOnly({ message: 'from must be a date (YYYY-MM-DD)' })
  @IsOptional()
  from?: string;

  @IsDateOnly({ message: 'to must be a date (YYYY-MM-DD)' })
  @IsOptional()
  to?: string;
}

/** Range plus pagination (page, pageSize ≤ 100). */
export class DashboardPagedQueryDto extends PaginationQueryDto {
  @IsDateOnly({ message: 'from must be a date (YYYY-MM-DD)' })
  @IsOptional()
  from?: string;

  @IsDateOnly({ message: 'to must be a date (YYYY-MM-DD)' })
  @IsOptional()
  to?: string;
}
