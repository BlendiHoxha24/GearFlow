export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'REFUNDED'

export interface Payment {
  id: string
  status: PaymentStatus
  /** DEMO: simulated test payment (development only, no real money). */
  provider: 'PAYPAL' | 'DEMO'
  /** True for simulated test payments: no real money moved. */
  testPayment: boolean
  amount: string
  currency: string
  /** PayPal order ID */
  providerOrderId: string | null
  /** PayPal capture (transaction) ID */
  providerCaptureId: string | null
  failureReason: string | null
  paidAt: string | null
  refundedAt: string | null
  createdAt: string
  updatedAt: string
  booking: {
    id: string
    reference: string
    status: string
    startDate: string
    endDate: string
    quantity: number
    product: { id: string; name: string }
    customer: { id: string; email: string; firstName: string; lastName: string }
  }
}

export interface PaymentsConfig {
  enabled: boolean
  clientId: string | null
  currency: string
  environment: 'sandbox'
  /** Simulated test payments are offered (development only). */
  demoPayments: boolean
}

export interface CreateOrderResult {
  paymentId: string
  orderId: string
  amount: string
  currency: string
}
