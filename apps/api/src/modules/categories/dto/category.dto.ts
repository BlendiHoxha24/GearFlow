import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsOmittable } from '../../../common/validation/omittable.js';
import { trim, trimLower, trimToNull } from '../../../common/dto/transforms.js';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '../../../common/utils/slug.js';

// Validators run bottom-up; only the first failing message per field is returned.

export class CreateCategoryDto {
  @MaxLength(120, { message: 'Name must be at most 120 characters' })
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

  @MaxLength(2000, { message: 'Description must be at most 2000 characters' })
  @IsString()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimToNull)
  @IsOptional()
  description?: string | null;

  @Max(10_000)
  @Min(0, { message: 'Sort order must be 0 or greater' })
  @IsInt({ message: 'Sort order must be a whole number' })
  @Type(() => Number)
  @IsOmittable()
  sortOrder?: number;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, { skipNullProperties: false }) {}
