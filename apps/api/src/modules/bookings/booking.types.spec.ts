import { paidWithTestPayment, paymentStatusOf } from './booking.types.js';

describe('booking payment summary', () => {
  it('counts a completed test payment as paid but flags it as a test payment', () => {
    const payments = [{ status: 'COMPLETED' as const, provider: 'DEMO' as const }];
    expect(paymentStatusOf(payments)).toBe('PAID');
    expect(paidWithTestPayment(payments)).toBe(true);
  });

  it('does not flag real or unfinished payments', () => {
    expect(paidWithTestPayment([{ status: 'COMPLETED', provider: 'PAYPAL' }])).toBe(false);
    expect(paidWithTestPayment([{ status: 'CANCELLED', provider: 'DEMO' }])).toBe(false);
    expect(paidWithTestPayment([])).toBe(false);
  });
});
