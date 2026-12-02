import { DeliveryPricingMode, Prisma } from '../../generated/prisma/client.js';

/** Where an order is delivered (optional: customers may enter an address without a map pin). */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DeliveryPricingSettings {
  pricingMode: DeliveryPricingMode;
  fixedFee: Prisma.Decimal;
  currency: string;
}

export interface DeliveryQuoteInput {
  settings: DeliveryPricingSettings;
  /** Products subtotal (rental only), for strategies that depend on the order value. */
  subtotal: Prisma.Decimal;
  destination?: Coordinates | null;
}

export interface DeliveryQuote {
  fee: Prisma.Decimal;
  mode: DeliveryPricingMode;
}

/**
 * Calculates the delivery fee for one pricing mode. To add distance-based pricing,
 * add a DeliveryPricingMode value plus its settings, and register a strategy that
 * uses `destination` (and a depot location) here. Nothing else needs to change:
 * quotes and orders always go through `quoteDeliveryFee`.
 */
export interface DeliveryPricingStrategy {
  readonly mode: DeliveryPricingMode;
  quote(input: DeliveryQuoteInput): Prisma.Decimal;
}

/** The same fee for every order. */
export const fixedFeeStrategy: DeliveryPricingStrategy = {
  mode: DeliveryPricingMode.FIXED,
  quote: ({ settings }) => new Prisma.Decimal(settings.fixedFee),
};

const STRATEGIES: Record<DeliveryPricingMode, DeliveryPricingStrategy> = {
  [DeliveryPricingMode.FIXED]: fixedFeeStrategy,
};

/** Delivery fee for an order, rounded to cents. Never negative. */
export function quoteDeliveryFee(input: DeliveryQuoteInput): DeliveryQuote {
  const strategy = STRATEGIES[input.settings.pricingMode];
  if (!strategy) throw new Error(`No delivery pricing strategy for ${input.settings.pricingMode}`);
  const fee = strategy.quote(input).toDecimalPlaces(2);
  return { fee: fee.isNegative() ? new Prisma.Decimal(0) : fee, mode: strategy.mode };
}
