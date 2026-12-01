import { VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import { createValidationPipe } from './common/pipes/validation.pipe.js';
import type { EnvironmentVariables } from './config/env.validation.js';
import { StorageService, UPLOADS_URL_PREFIX } from './modules/storage/storage.service.js';

/**
 * Global HTTP setup shared by the server and the e2e tests.
 * Routes are served under /api/v{n}, e.g. GET /api/v1/health.
 * Uploaded files are served under /uploads/...
 */
export function setupApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService<EnvironmentVariables, true>);

  // Behind a reverse proxy, use X-Forwarded-For so rate limits apply per client, not per proxy.
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  if (trustProxy > 0) app.set('trust proxy', trustProxy);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // Security headers. The API serves JSON and images only, so the strictest CSP
  // applies. Images may be embedded by the front end on the same site.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(cookieParser());

  // Uploaded images. Names are server-generated UUIDs, so they can be cached forever.
  app.useStaticAssets(app.get(StorageService).root, {
    prefix: `${UPLOADS_URL_PREFIX}/`,
    index: false,
    dotfiles: 'deny',
    redirect: false,
    immutable: true,
    maxAge: '365d',
  });

  // Cookies are sent cross-origin only to the configured front-end origins.
  app.enableCors({
    origin: config.get('CORS_ORIGINS', { infer: true }),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    maxAge: 600,
  });

  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new PrismaExceptionFilter());
}
