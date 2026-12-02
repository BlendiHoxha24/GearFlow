import { IsBoolean, IsNotEmpty } from 'class-validator';
import { IsMoney } from '../../../common/validation/money.js';

/** Highest delivery fee an administrator can set (a guard against typos). */
export const MAX_DELIVERY_FEE = 10_000;

export class UpdateDeliverySettingsDto {
  @IsBoolean({ message: 'enabled must be true or false' })
  enabled!: boolean;

  /** Fee per order in EUR, e.g. "15.00". 0 means free delivery. */
  @IsMoney(
    { allowZero: true, max: MAX_DELIVERY_FEE },
    { message: `Enter a delivery fee between 0 and ${MAX_DELIVERY_FEE} with at most 2 decimals` },
  )
  @IsNotEmpty({ message: 'Delivery fee is required' })
  fixedFee!: string;
}
