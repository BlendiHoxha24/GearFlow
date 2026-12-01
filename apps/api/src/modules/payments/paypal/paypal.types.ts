/** Subset of the PayPal Orders v2 / Payments v2 REST API used by GearFlow. */

export interface PayPalMoney {
  currency_code: string;
  value: string;
}

export type PayPalOrderStatus =
  | 'CREATED'
  | 'SAVED'
  | 'APPROVED'
  | 'VOIDED'
  | 'COMPLETED'
  | 'PAYER_ACTION_REQUIRED';

export type PayPalCaptureStatus =
  | 'COMPLETED'
  | 'DECLINED'
  | 'PARTIALLY_REFUNDED'
  | 'PENDING'
  | 'REFUNDED'
  | 'FAILED';

export interface PayPalCapture {
  id: string;
  status: PayPalCaptureStatus;
  amount?: PayPalMoney;
  status_details?: { reason?: string };
  custom_id?: string;
}

export interface PayPalPurchaseUnit {
  reference_id?: string;
  custom_id?: string;
  invoice_id?: string;
  amount: PayPalMoney;
  payments?: { captures?: PayPalCapture[] };
}

export interface PayPalOrder {
  id: string;
  status: PayPalOrderStatus;
  intent?: 'CAPTURE' | 'AUTHORIZE';
  purchase_units: PayPalPurchaseUnit[];
}

export interface CreatePayPalOrderInput {
  /** Our booking ID (sent as reference_id). */
  bookingId: string;
  /** Our payment ID (sent as custom_id and invoice_id). */
  paymentId: string;
  amount: string;
  currency: string;
  description: string;
}

export interface PayPalErrorBody {
  name?: string;
  message?: string;
  debug_id?: string;
  details?: Array<{ issue?: string; description?: string }>;
  error?: string;
  error_description?: string;
}
