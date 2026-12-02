import { Controller, Get, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsNotEmpty, IsNumber, IsString, MaxLength, MinLength } from 'class-validator';
import { trim } from '../../common/dto/transforms.js';
import { GeocodingService, type GeocodeResult } from './geocoding.service.js';

export class GeocodeSearchQueryDto {
  @MaxLength(200, { message: 'Search must be at most 200 characters' })
  @MinLength(3, { message: 'Enter at least 3 characters' })
  @IsNotEmpty({ message: 'Enter an address to search for' })
  @IsString()
  @Transform(trim)
  q!: string;
}

export class GeocodeReverseQueryDto {
  @IsLatitude({ message: 'Latitude must be between -90 and 90' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Latitude must be a number' })
  @Type(() => Number)
  latitude!: number;

  @IsLongitude({ message: 'Longitude must be between -180 and 180' })
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'Longitude must be a number' })
  @Type(() => Number)
  longitude!: number;
}

/**
 * Address lookup for the delivery checkout. Signed-in users only (global guard),
 * with a per-client rate limit on top of the provider-wide one in the service.
 */
@Controller('geocoding')
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class GeocodingController {
  constructor(private readonly geocoding: GeocodingService) {}

  /** GET /api/v1/geocoding/search?q= */
  @Get('search')
  async search(@Query() query: GeocodeSearchQueryDto): Promise<{ items: GeocodeResult[] }> {
    return { items: await this.geocoding.search(query.q) };
  }

  /** GET /api/v1/geocoding/reverse?latitude&longitude */
  @Get('reverse')
  async reverse(@Query() query: GeocodeReverseQueryDto): Promise<{ result: GeocodeResult | null }> {
    return { result: await this.geocoding.reverse(query.latitude, query.longitude) };
  }
}
