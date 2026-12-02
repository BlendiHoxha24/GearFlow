import { Injectable } from '@nestjs/common';
import { formatMoney } from '../../common/validation/money.js';
import { PrismaService } from '../../database/prisma.service.js';
import { DeliveryPricingMode, Prisma } from '../../generated/prisma/client.js';
import type { DeliveryPricingSettings } from './delivery-pricing.js';
import type { UpdateDeliverySettingsDto } from './dto/delivery-settings.dto.js';

/** The settings row always has this ID (enforced by a database CHECK constraint). */
export const DELIVERY_SETTINGS_ID = 1;

export interface DeliverySettingsResponse {
  /** Whether customers can place delivery orders. */
  enabled: boolean;
  pricingMode: DeliveryPricingMode;
  /** Fee per order for the FIXED pricing mode. */
  fixedFee: string;
  currency: string;
  updatedAt: Date | null;
}

export interface DeliveryConfig extends DeliveryPricingSettings {
  enabled: boolean;
}

/** Delivery is off until an administrator saves the settings for the first time. */
const NOT_CONFIGURED: DeliveryConfig = {
  enabled: false,
  pricingMode: DeliveryPricingMode.FIXED,
  fixedFee: new Prisma.Decimal(0),
  currency: 'EUR',
};

type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class DeliverySettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Current configuration (inside a transaction when `db` is a transaction client). */
  async config(db: Db = this.prisma): Promise<DeliveryConfig> {
    const row = await db.deliverySettings.findUnique({ where: { id: DELIVERY_SETTINGS_ID } });
    return row
      ? { enabled: row.enabled, pricingMode: row.pricingMode, fixedFee: row.fixedFee, currency: row.currency }
      : NOT_CONFIGURED;
  }

  async get(): Promise<DeliverySettingsResponse> {
    const row = await this.prisma.deliverySettings.findUnique({ where: { id: DELIVERY_SETTINGS_ID } });
    return row ? toResponse(row) : { ...toResponse({ ...NOT_CONFIGURED, updatedAt: null }) };
  }

  async update(dto: UpdateDeliverySettingsDto): Promise<DeliverySettingsResponse> {
    const data = {
      enabled: dto.enabled,
      pricingMode: DeliveryPricingMode.FIXED,
      fixedFee: dto.fixedFee,
    };
    const row = await this.prisma.deliverySettings.upsert({
      where: { id: DELIVERY_SETTINGS_ID },
      create: { id: DELIVERY_SETTINGS_ID, currency: 'EUR', ...data },
      update: data,
    });
    return toResponse(row);
  }
}

function toResponse(row: {
  enabled: boolean;
  pricingMode: DeliveryPricingMode;
  fixedFee: Prisma.Decimal;
  currency: string;
  updatedAt: Date | null;
}): DeliverySettingsResponse {
  return {
    enabled: row.enabled,
    pricingMode: row.pricingMode,
    fixedFee: formatMoney(row.fixedFee),
    currency: row.currency,
    updatedAt: row.updatedAt,
  };
}
