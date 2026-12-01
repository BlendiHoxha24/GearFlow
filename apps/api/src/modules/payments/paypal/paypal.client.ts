import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../../config/env.validation.js';
import type {
  CreatePayPalOrderInput,
  PayPalCapture,
  PayPalErrorBody,
  PayPalOrder,
} from './paypal.types.js';

const REQUEST_TIMEOUT_MS = 15_000;
/** Refresh the access token this long before PayPal says it expires. */
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

/** Error returned by the PayPal REST API (or a network failure talking to it). */
export class PayPalApiError extends Error {
  constructor(
    message: string,
    /** HTTP status from PayPal; 0 for network errors/timeouts. */
    readonly status: number,
    /** First `details[].issue`, e.g. INSTRUMENT_DECLINED, ORDER_ALREADY_CAPTURED. */
    readonly issue?: string,
    /** PayPal debug id, useful when contacting PayPal support. */
    readonly debugId?: string,
  ) {
    super(message);
    this.name = 'PayPalApiError';
  }
}

export class PayPalNotConfiguredError extends Error {
  constructor() {
    super('PayPal credentials are not configured');
    this.name = 'PayPalNotConfiguredError';
  }
}

/**
 * Minimal PayPal REST client (Orders v2) using the official HTTP API.
 * Credentials and the (Sandbox-only) base URL come from the environment.
 */
@Injectable()
export class PayPalClient {
  private readonly logger = new Logger('PayPal');
  private readonly clientId: string;
  private readonly clientSecret: string;
  readonly baseUrl: string;
  private token?: { value: string; expiresAt: number };
  private tokenRequest?: Promise<string>;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.clientId = config.get('PAYPAL_CLIENT_ID', { infer: true });
    this.clientSecret = config.get('PAYPAL_CLIENT_SECRET', { infer: true });
    this.baseUrl = config.get('PAYPAL_BASE_URL', { infer: true });
  }

  get isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  /** The public client ID used by the browser SDK. */
  get publicClientId(): string | null {
    return this.isConfigured ? this.clientId : null;
  }

  /** POST /v2/checkout/orders: idempotent per `requestId` (PayPal-Request-Id). */
  createOrder(input: CreatePayPalOrderInput, requestId: string): Promise<PayPalOrder> {
    return this.request<PayPalOrder>('POST', '/v2/checkout/orders', {
      requestId,
      body: {
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: input.bookingId,
            custom_id: input.paymentId,
            invoice_id: input.paymentId,
            description: input.description.slice(0, 127),
            amount: { currency_code: input.currency, value: input.amount },
          },
        ],
        application_context: {
          brand_name: 'GearFlow',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'PAY_NOW',
        },
      },
    });
  }

  /** GET /v2/checkout/orders/:id */
  getOrder(orderId: string): Promise<PayPalOrder> {
    return this.request<PayPalOrder>('GET', `/v2/checkout/orders/${encodeURIComponent(orderId)}`);
  }

  /** POST /v2/checkout/orders/:id/capture: idempotent per `requestId`. */
  captureOrder(orderId: string, requestId: string): Promise<PayPalOrder> {
    return this.request<PayPalOrder>(
      'POST',
      `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      { requestId, body: {} },
    );
  }

  /** GET /v2/payments/captures/:id */
  getCapture(captureId: string): Promise<PayPalCapture> {
    return this.request<PayPalCapture>(
      'GET',
      `/v2/payments/captures/${encodeURIComponent(captureId)}`,
    );
  }

  // ─── Internals ─────────────────────────────────────────────────────────

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    options: { body?: unknown; requestId?: string } = {},
  ): Promise<T> {
    const token = await this.accessToken();
    const res = await this.fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.requestId ? { 'PayPal-Request-Id': options.requestId } : {}),
        Prefer: 'return=representation',
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (res.status === 401) this.token = undefined; // force a fresh token next time
    return this.parse<T>(res, `${method} ${path}`);
  }

  private async accessToken(): Promise<string> {
    if (!this.isConfigured) throw new PayPalNotConfiguredError();
    if (this.token && Date.now() < this.token.expiresAt) return this.token.value;

    // Share one token request between concurrent callers.
    this.tokenRequest ??= (async () => {
      try {
        const res = await this.fetch(`${this.baseUrl}/v1/oauth2/token`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: 'grant_type=client_credentials',
        });
        const data = await this.parse<{ access_token: string; expires_in: number }>(
          res,
          'POST /v1/oauth2/token',
        );
        this.token = {
          value: data.access_token,
          expiresAt: Date.now() + data.expires_in * 1000 - TOKEN_EXPIRY_MARGIN_MS,
        };
        return data.access_token;
      } finally {
        this.tokenRequest = undefined;
      }
    })();
    return this.tokenRequest;
  }

  private async fetch(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (error) {
      this.logger.error(`Request to PayPal failed: ${(error as Error).message}`);
      throw new PayPalApiError('Could not reach PayPal', 0);
    }
  }

  private async parse<T>(res: Response, label: string): Promise<T> {
    const text = await res.text();
    let data: unknown = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }

    if (!res.ok) {
      const body = (data ?? {}) as PayPalErrorBody;
      const issue = body.details?.[0]?.issue ?? body.name ?? body.error;
      const message =
        body.details?.[0]?.description ?? body.message ?? body.error_description ?? `HTTP ${res.status}`;
      this.logger.warn(
        `${label} → ${res.status} ${issue ?? ''} ${message}${body.debug_id ? ` (debug_id ${body.debug_id})` : ''}`,
      );
      throw new PayPalApiError(message, res.status, issue, body.debug_id);
    }
    return data as T;
  }
}
