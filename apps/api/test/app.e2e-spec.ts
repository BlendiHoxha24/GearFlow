import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/setup-app.js';

/**
 * These tests exercise the HTTP layer (routing, guards, validation, cookies)
 * and do not need a running database.
 */
describe('GearFlow API (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    // Environment comes from test/setup-env.ts (placeholder DB, random secret, no PayPal).
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health is public and returns a health report', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body.service).toBe('gearflow-api');
    expect(['ok', 'degraded']).toContain(res.body.status);
    expect(['up', 'down']).toContain(res.body.checks.database.status);
  });

  it('sets security headers', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  describe('products & categories', () => {
    const someId = '0193f6a0-1234-7abc-8def-0123456789ab';

    it.each([
      ['post', '/api/v1/products'],
      ['patch', `/api/v1/products/${someId}`],
      ['delete', `/api/v1/products/${someId}`],
      ['post', `/api/v1/products/${someId}/images`],
      ['delete', `/api/v1/products/${someId}/images/${someId}`],
      ['post', '/api/v1/categories'],
      ['patch', `/api/v1/categories/${someId}`],
      ['delete', `/api/v1/categories/${someId}`],
    ] as const)('%s %s requires authentication', async (method, path) => {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
    });

    it('validates listing query parameters before touching the database', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/products')
        .query({ pageSize: 500, sort: 'random', minPrice: '-3', role: 'ADMIN' })
        .expect(400);

      expect(Object.keys(res.body.errors).sort()).toEqual([
        'minPrice',
        'pageSize',
        'role',
        'sort',
      ]);
    });

    it('rejects malformed ids', async () => {
      await request(app.getHttpServer()).get('/api/v1/products/42').expect(400);
      await request(app.getHttpServer()).get('/api/v1/categories/abc').expect(400);
    });

    it('does not expose files outside the uploads folder', async () => {
      await request(app.getHttpServer()).get('/uploads/products/missing.jpg').expect(404);
      const res = await request(app.getHttpServer()).get('/uploads/%2e%2e/.env');
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.text).not.toContain('JWT_SECRET');
    });
  });

  describe('bookings', () => {
    const someId = '0193f6a0-1234-7abc-8def-0123456789ab';

    it.each([
      ['get', '/api/v1/bookings'],
      ['post', '/api/v1/bookings'],
      ['get', `/api/v1/bookings/${someId}`],
      ['patch', `/api/v1/bookings/${someId}`],
      ['patch', `/api/v1/bookings/${someId}/cancel`],
    ] as const)('%s %s requires authentication', async (method, path) => {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
    });

    it('validates the public availability query', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/bookings/availability')
        .query({ productId: 'nope', startDate: '2026-02-30' })
        .expect(400);
      expect(Object.keys(res.body.errors).sort()).toEqual(['endDate', 'productId', 'startDate']);
    });

    it('rejects past dates in the availability check', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/bookings/availability')
        .query({ productId: someId, startDate: '2020-01-01', endDate: '2020-01-02' })
        .expect(400);
      expect(res.body.errors.startDate).toEqual(['The start date cannot be in the past']);
    });
  });

  describe('dashboard', () => {
    it.each(['summary', 'revenue', 'bookings', 'top-products'])(
      'GET /api/v1/dashboard/%s requires authentication',
      async (endpoint) => {
        await request(app.getHttpServer()).get(`/api/v1/dashboard/${endpoint}`).expect(401);
      },
    );
  });

  describe('delivery orders', () => {
    const id = '0193f6a0-1234-7abc-8def-0123456789ab';
    it.each([
      ['post', '/api/v1/orders'],
      ['get', '/api/v1/orders'],
      ['get', `/api/v1/orders/${id}`],
      ['patch', `/api/v1/orders/${id}/status`],
      ['put', '/api/v1/delivery/settings'],
      ['get', '/api/v1/geocoding/search?q=Berlin'],
      ['get', '/api/v1/geocoding/reverse?latitude=52.5&longitude=13.4'],
    ] as const)('%s %s requires authentication', async (method, path) => {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
    });

    it('POST /api/v1/orders/quote is public but validates the cart', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/orders/quote')
        .send({ items: [{ productId: 'nope', quantity: 0, price: '1.00' }], startDate: 'soon' })
        .expect(400);
      expect(res.body.errors).toMatchObject({
        'items.0.productId': ['Select a valid product'],
        'items.0.quantity': ['Quantity must be at least 1'],
        'items.0.price': ['property price should not exist'],
        startDate: ['Enter a valid delivery date (YYYY-MM-DD)'],
        endDate: ['End date is required'],
      });
    });
  });

  describe('payments', () => {
    it.each([
      ['post', '/api/v1/payments/paypal/create-order'],
      ['post', '/api/v1/payments/paypal/capture-order'],
      ['post', '/api/v1/payments/paypal/cancel-order'],
      ['post', '/api/v1/payments/demo/complete'],
      ['get', '/api/v1/payments'],
      ['get', '/api/v1/payments/0193f6a0-1234-7abc-8def-0123456789ab'],
    ] as const)('%s %s requires authentication', async (method, path) => {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
    });

    it('exposes only public, Sandbox-only payment configuration', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/payments/config').expect(200);
      expect(res.body).toMatchObject({ currency: 'EUR', environment: 'sandbox' });
      expect(typeof res.body.enabled).toBe('boolean');
      expect(JSON.stringify(res.body)).not.toMatch(/secret/i);
    });

    it('does not offer test payments outside development', async () => {
      // The e2e suite runs with NODE_ENV=test.
      const res = await request(app.getHttpServer()).get('/api/v1/payments/config').expect(200);
      expect(res.body.demoPayments).toBe(false);
    });
  });

  describe('auth', () => {
    it('GET /api/v1/auth/me requires a session', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
      expect(res.body.message).toBe('Authentication required');
    });

    it('GET /api/v1/auth/me rejects an invalid session cookie', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Cookie', 'gf_session=not.a.jwt')
        .expect(401);
    });

    it('GET /api/v1/auth/session reports a signed-out visitor without an error', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/session')
        .expect(200);
      expect(res.body).toEqual({ user: null });
      expect(res.headers['cache-control']).toBe('no-store');
    });

    it('GET /api/v1/auth/session treats an invalid session cookie as signed out', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/session')
        .set('Cookie', 'gf_session=not.a.jwt')
        .expect(200);
      expect(res.body).toEqual({ user: null });
    });

    it('POST /api/v1/auth/register validates the payload', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'nope', password: '123', role: 'ADMIN' })
        .expect(400);

      expect(res.body.message).toBe('Validation failed');
      expect(Object.keys(res.body.errors)).toEqual(
        expect.arrayContaining(['email', 'password', 'firstName', 'role']),
      );
    });

    it('POST /api/v1/auth/login validates the payload', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({})
        .expect(400);
    });

    it('limits sign-in attempts per account, whatever address they come from', async () => {
      app.set('trust proxy', 1);
      const attempt = (email: string, ip: string) =>
        request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .set('X-Forwarded-For', ip)
          .send({ email, password: '' }); // refused before any database access

      for (let i = 1; i <= 10; i++) await attempt('guessed@example.org', `10.0.0.${i}`).expect(400);

      const blocked = await attempt(' Guessed@Example.org ', '10.0.0.99').expect(429);
      expect(blocked.body.message).toBe('Too many requests. Please wait a minute and try again.');
      await attempt('someone-else@example.org', '10.0.0.100').expect(400);
      app.set('trust proxy', false);
    });

    it('POST /api/v1/auth/logout clears the session cookie', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .expect(204);

      const setCookie = String(res.headers['set-cookie']);
      expect(setCookie).toContain('gf_session=;');
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('SameSite=Lax');
    });

    it('allows credentialed CORS only for configured origins', async () => {
      const allowed = await request(app.getHttpServer())
        .options('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'POST');
      expect(allowed.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173',
      );
      expect(allowed.headers['access-control-allow-credentials']).toBe('true');

      const denied = await request(app.getHttpServer())
        .options('/api/v1/auth/login')
        .set('Origin', 'https://evil.example')
        .set('Access-Control-Request-Method', 'POST');
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
