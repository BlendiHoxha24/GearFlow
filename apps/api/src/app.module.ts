import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { validateEnv } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { LOGIN_ACCOUNT_RATE_LIMIT, LOGIN_ACCOUNT_THROTTLER } from './modules/auth/auth.constants.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { DeliveryModule } from './modules/delivery/delivery.module.js';
import { GeocodingModule } from './modules/geocoding/geocoding.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { StorageModule } from './modules/storage/storage.module.js';

/** The account a sign-in request is for, normalised like LoginDto. */
function loginAccount(req: Request): string {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    // Default rate limit per client IP; credential endpoints use stricter limits.
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 120 },
        {
          name: LOGIN_ACCOUNT_THROTTLER,
          ...LOGIN_ACCOUNT_RATE_LIMIT,
          skipIf: (context) => context.getHandler() !== AuthController.prototype.login,
          getTracker: (req) => loginAccount(req as Request),
          setHeaders: false,
        },
      ],
      errorMessage: 'Too many requests. Please wait a minute and try again.',
    }),
    DatabaseModule,
    StorageModule,
    HealthModule,
    AuthModule,
    CategoriesModule,
    ProductsModule,
    BookingsModule,
    PaymentsModule,
    DashboardModule,
    DeliveryModule,
    OrdersModule,
    GeocodingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
