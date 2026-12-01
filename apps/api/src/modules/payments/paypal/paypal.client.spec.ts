import type { ConfigService } from '@nestjs/config';
import { PayPalApiError, PayPalClient, PayPalNotConfiguredError } from './paypal.client.js';

const BASE = 'https://api-m.sandbox.paypal.com';

function client(id = 'sandbox-client-id', secret = 'sandbox-secret') {
  const values: Record<string, string> = {
    PAYPAL_CLIENT_ID: id,
    PAYPAL_CLIENT_SECRET: secret,
    PAYPAL_BASE_URL: BASE,
  };
  return new PayPalClient({ get: (key: string) => values[key] } as unknown as ConfigService as never);
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const tokenResponse = () => json(200, { access_token: 'token-1', expires_in: 32400 });

describe('PayPalClient', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is disabled without credentials and never calls PayPal', async () => {
    const paypal = client('', '');
    expect(paypal.isConfigured).toBe(false);
    expect(paypal.publicClientId).toBeNull();
    await expect(paypal.getOrder('ORDER123456')).rejects.toBeInstanceOf(PayPalNotConfiguredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('authenticates with client credentials and reuses the token', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(json(200, { id: 'A', status: 'CREATED', purchase_units: [] }))
      .mockResolvedValueOnce(json(200, { id: 'B', status: 'CREATED', purchase_units: [] }));
    const paypal = client();

    await paypal.getOrder('ORDERAAAAAA');
    await paypal.getOrder('ORDERBBBBBB');

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0];
    expect(tokenUrl).toBe(`${BASE}/v1/oauth2/token`);
    expect(tokenInit.headers.Authorization).toBe(
      `Basic ${Buffer.from('sandbox-client-id:sandbox-secret').toString('base64')}`,
    );
    expect(tokenInit.body).toBe('grant_type=client_credentials');
    expect(fetchMock).toHaveBeenCalledTimes(3); // one token for two calls
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer token-1');
  });

  it('creates CAPTURE orders with the server amount and an idempotency key', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(json(201, { id: 'ORDER1', status: 'CREATED', purchase_units: [] }));

    await client().createOrder(
      { bookingId: 'book-1', paymentId: 'pay-1', amount: '153.00', currency: 'EUR', description: 'Drill' },
      'gearflow-order-pay-1',
    );

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(`${BASE}/v2/checkout/orders`);
    expect(init.method).toBe('POST');
    expect(init.headers['PayPal-Request-Id']).toBe('gearflow-order-pay-1');
    expect(JSON.parse(init.body)).toMatchObject({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: 'book-1',
          custom_id: 'pay-1',
          invoice_id: 'pay-1',
          amount: { currency_code: 'EUR', value: '153.00' },
        },
      ],
    });
  });

  it('escapes order IDs in URLs', async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(json(200, {}));
    await client().getOrder('../v1/x');
    expect(fetchMock.mock.calls[1][0]).toBe(`${BASE}/v2/checkout/orders/..%2Fv1%2Fx`);
  });

  it('parses PayPal errors including the issue code and debug id', async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(
      json(422, {
        name: 'UNPROCESSABLE_ENTITY',
        debug_id: 'abc123',
        details: [{ issue: 'INSTRUMENT_DECLINED', description: 'The instrument was declined.' }],
      }),
    );

    const error = (await client()
      .captureOrder('ORDER1234567', 'req')
      .catch((e: unknown) => e)) as PayPalApiError;

    expect(error).toBeInstanceOf(PayPalApiError);
    expect(error).toMatchObject({ status: 422, issue: 'INSTRUMENT_DECLINED', debugId: 'abc123' });
  });

  it('reports network failures as status 0', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(client().getOrder('ORDER1234567')).rejects.toMatchObject({ status: 0 });
  });
});
