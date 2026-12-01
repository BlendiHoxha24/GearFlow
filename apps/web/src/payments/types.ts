export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'REFUNDED'

export interface Payment {
  id: string
  status: PaymentStatus
  provider: 'PAYPAL'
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
}

export interface CreateOrderResult {
  paymentId: string
  orderId: string
  amount: string
  currency: string
}
