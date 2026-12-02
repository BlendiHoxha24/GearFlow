import { Body, Controller, Get, Put } from '@nestjs/common';
import { Role } from '../../generated/prisma/client.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  DeliverySettingsService,
  type DeliverySettingsResponse,
} from './delivery-settings.service.js';
import { UpdateDeliverySettingsDto } from './dto/delivery-settings.dto.js';

@Controller('delivery')
export class DeliveryController {
  constructor(private readonly settings: DeliverySettingsService) {}

  /** GET /api/v1/delivery/settings (public): whether delivery is offered and its fee. */
  @Public()
  @Get('settings')
  get(): Promise<DeliverySettingsResponse> {
    return this.settings.get();
  }

  /** PUT /api/v1/delivery/settings (admin) { enabled, fixedFee } */
  @Roles(Role.ADMIN)
  @Put('settings')
  update(@Body() dto: UpdateDeliverySettingsDto): Promise<DeliverySettingsResponse> {
    return this.settings.update(dto);
  }
}
