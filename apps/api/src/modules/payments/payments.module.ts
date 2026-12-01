import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { PayPalClient } from './paypal/paypal.client.js';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, PayPalClient],
})
export class PaymentsModule {}
