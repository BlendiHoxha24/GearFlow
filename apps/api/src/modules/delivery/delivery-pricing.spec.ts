import { DeliveryPricingMode, Prisma } from '../../generated/prisma/client.js';
import { fixedFeeStrategy, quoteDeliveryFee } from './delivery-pricing.js';

const settings = (fixedFee: string) => ({
  pricingMode: DeliveryPricingMode.FIXED,
  fixedFee: new Prisma.Decimal(fixedFee),
  currency: 'EUR',
});

describe('delivery pricing', () => {
  it('charges the configured fixed fee regardless of order value or destination', () => {
    const subtotal = new Prisma.Decimal('999.99');
    const destination = { latitude: 52.52, longitude: 13.405 };
    expect(quoteDeliveryFee({ settings: settings('15.00'), subtotal }).fee.toFixed(2)).toBe('15.00');
    expect(quoteDeliveryFee({ settings: settings('15.00'), subtotal, destination }).fee.toFixed(2)).toBe('15.00');
    expect(quoteDeliveryFee({ settings: settings('0'), subtotal }).fee.toFixed(2)).toBe('0.00');
  });

  it('reports which pricing mode produced the fee', () => {
    expect(quoteDeliveryFee({ settings: settings('9.90'), subtotal: new Prisma.Decimal(10) }).mode).toBe('FIXED');
    expect(fixedFeeStrategy.mode).toBe('FIXED');
  });

  it('uses exact decimal arithmetic and rounds to cents', () => {
    const { fee } = quoteDeliveryFee({ settings: settings('0.1'), subtotal: new Prisma.Decimal('0.2') });
    expect(fee.add(new Prisma.Decimal('0.2')).toFixed(2)).toBe('0.30');
  });

  it('never returns a negative fee', () => {
    expect(quoteDeliveryFee({ settings: settings('-5'), subtotal: new Prisma.Decimal(10) }).fee.toFixed(2)).toBe('0.00');
  });
});
