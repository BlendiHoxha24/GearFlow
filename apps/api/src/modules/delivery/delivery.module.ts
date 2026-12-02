import { Module } from '@nestjs/common';
import { DeliveryController } from './delivery.controller.js';
import { DeliverySettingsService } from './delivery-settings.service.js';

@Module({
  controllers: [DeliveryController],
  providers: [DeliverySettingsService],
  exports: [DeliverySettingsService],
})
export class DeliveryModule {}
