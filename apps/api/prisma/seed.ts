/**
 * Demo data for GearFlow.
 *
 *   npm run db:seed          add the demo catalogue, customers, bookings and payments
 *   npm run db:seed:reset    remove the demo data again (and nothing else)
 *
 * Safe to run repeatedly: existing records are never updated or deleted, records
 * that already exist are skipped, and only records carrying a demo marker are
 * created or removed:
 *   - categories  slugs from seed-data/catalogue.ts
 *   - products    SKUs starting with GF-DEMO-
 *   - customers   emails ending in @demo.example.com
 *   - bookings    belonging to demo customers (deterministic IDs)
 *   - payments    belonging to demo bookings; provider IDs start with DEMO-
 *
 * No payment provider is contacted and no real transactions are created.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  BookingStatus,
  PrismaClient,
  ProductStatus,
  Role,
} from '../src/generated/prisma/client.js';
import { PasswordService } from '../src/modules/auth/password.service.js';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../src/modules/auth/dto/register.dto.js';
import { fromDbDate, todayIn } from '../src/modules/bookings/booking-dates.js';
import { demoBookingIds, planDemoBookings } from './seed-data/bookings.js';
import {
  DEMO_SKU_PREFIX,
  demoCategories,
  demoProducts,
  type DemoProduct,
} from './seed-data/catalogue.js';
import { DEMO_EMAIL_DOMAIN, demoCustomers } from './seed-data/customers.js';
import { demoImages } from './seed-data/images.js';
import { cleanEnv, cleanEnvValue, defaultNodeEnv } from '../src/config/env-values.js';

const DAY_MS = 86_400_000;
/** Delivery fee used when the seed sets up delivery for the first time. */
const DEMO_DELIVERY_FEE = '15.00';
const log = (message = '') => console.log(message);

function fail(message: string): never {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function describeTarget(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}:${u.port || 5432}${u.pathname}`;
  } catch {
    return '(unparseable DATABASE_URL)';
  }
}

function productDescription(product: DemoProduct): string {
  const specs = product.specs
    .map(([label, value]) => `• ${label}: ${value}`)
    .join('\n');
  return `${product.summary}\n\nSpecifications\n${specs}`;
}

async function seed(prisma: PrismaClient): Promise<void> {
  const timeZone = (process.env.APP_TIMEZONE ?? 'UTC').trim() || 'UTC';
  let today: string;
  try {
    today = todayIn(timeZone);
  } catch {
    fail(`APP_TIMEZONE "${timeZone}" is not a valid IANA time zone`);
  }
  const now = new Date();

  // ── Categories ────────────────────────────────────────────────────────────
  const existingCategories = new Set(
    (
      await prisma.category.findMany({
        where: { slug: { in: demoCategories.map((c) => c.slug) } },
        select: { slug: true },
      })
    ).map((c) => c.slug),
  );
  const categoryIds = new Map<string, string>();
  for (const c of demoCategories) {
    const category = await prisma.category.upsert({
      where: { slug: c.slug },
      create: {
        slug: c.slug,
        name: c.name,
        description: c.description,
        sortOrder: c.sortOrder,
      },
      update: {},
      select: { id: true },
    });
    categoryIds.set(c.slug, category.id);
  }
  log(
    `Categories: ${demoCategories.length - existingCategories.size} created, ${existingCategories.size} already present`,
  );

  // ── Products (with images) ─────────────────────────────────────────────────
  const existingProducts = await prisma.product.findMany({
    where: {
      OR: [
        { slug: { in: demoProducts.map((p) => p.slug) } },
        { sku: { in: demoProducts.map((p) => DEMO_SKU_PREFIX + p.sku) } },
      ],
    },
    select: { slug: true, sku: true },
  });
  const bySku = new Set(
    existingProducts.flatMap((p) =>
      p.sku?.startsWith(DEMO_SKU_PREFIX) ? [p.sku] : [],
    ),
  );
  const slugOwner = new Map(existingProducts.map((p) => [p.slug, p.sku]));
  let createdProducts = 0;
  const skippedProducts: string[] = [];
  for (const p of demoProducts) {
    const sku = DEMO_SKU_PREFIX + p.sku;
    if (bySku.has(sku)) continue;
    // A product with the same slug but no demo SKU is a real record: leave it alone.
    if (slugOwner.has(p.slug)) {
      skippedProducts.push(p.slug);
      continue;
    }
    const image = demoImages[p.slug];
    if (!image) fail(`No image configured for demo product "${p.slug}"`);
    const categoryId = categoryIds.get(p.category);
    if (!categoryId)
      fail(`Unknown category "${p.category}" for demo product "${p.slug}"`);
    await prisma.product.upsert({
      where: { sku },
      create: {
        sku,
        slug: p.slug,
        name: p.name,
        brand: p.brand ?? null,
        model: p.model,
        description: productDescription(p),
        dailyRate: p.dailyRate,
        depositAmount: p.deposit,
        currency: 'EUR',
        quantity: p.quantity,
        status: ProductStatus.ACTIVE,
        category: { connect: { id: categoryId } },
        images: {
          create: [{ url: image.url, altText: image.alt, sortOrder: 0 }],
        },
      },
      update: {},
    });
    createdProducts++;
  }
  log(`Products:   ${createdProducts} created, ${bySku.size} already present`);
  if (skippedProducts.length) {
    log(
      `            skipped (slug used by a non-demo product): ${skippedProducts.join(', ')}`,
    );
  }

  // ── Customers ─────────────────────────────────────────────────────────────
  const password = cleanEnvValue('SEED_DEMO_PASSWORD', process.env.SEED_DEMO_PASSWORD) || undefined;
  if (
    password !== undefined &&
    (password.length < PASSWORD_MIN_LENGTH ||
      password.length > PASSWORD_MAX_LENGTH)
  ) {
    fail(
      `SEED_DEMO_PASSWORD must be ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters`,
    );
  }
  const passwordHash = password
    ? await new PasswordService().hash(password)
    : null;
  const existingCustomers = new Set(
    (
      await prisma.user.findMany({
        where: { email: { in: demoCustomers.map((c) => c.email) } },
        select: { email: true },
      })
    ).map((u) => u.email),
  );
  for (const c of demoCustomers) {
    await prisma.user.upsert({
      where: { email: c.email },
      create: {
        email: c.email,
        firstName: c.firstName,
        lastName: c.lastName,
        role: Role.CUSTOMER,
        passwordHash,
        createdAt: new Date(now.getTime() - c.registeredDaysAgo * DAY_MS),
      },
      update: {},
    });
  }
  const createdCustomers = demoCustomers.length - existingCustomers.size;
  log(
    `Customers:  ${createdCustomers} created, ${existingCustomers.size} already present` +
      (createdCustomers && passwordHash
        ? ' (sign-in enabled with SEED_DEMO_PASSWORD)'
        : ''),
  );

  // ── Home delivery ─────────────────────────────────────────────────────────
  // Only when nothing is configured yet: an administrator's settings are never changed.
  const deliveryConfigured = await prisma.deliverySettings.findUnique({
    where: { id: 1 },
  });
  if (deliveryConfigured) {
    log('Delivery:   already configured, left unchanged');
  } else {
    await prisma.deliverySettings.create({
      data: {
        id: 1,
        enabled: true,
        pricingMode: 'FIXED',
        fixedFee: DEMO_DELIVERY_FEE,
        currency: 'EUR',
      },
    });
    log(
      `Delivery:   enabled with a fixed fee of EUR ${DEMO_DELIVERY_FEE} (change it under Admin → Delivery)`,
    );
  }

  // ── Bookings and payments ─────────────────────────────────────────────────
  const plannedIds = demoBookingIds();
  const alreadySeeded = await prisma.booking.count({
    where: { id: { in: plannedIds } },
  });
  if (alreadySeeded > 0) {
    log(`Bookings:   already present (${alreadySeeded}), none added`);
    return;
  }

  const products = await prisma.product.findMany({
    where: {
      sku: { startsWith: DEMO_SKU_PREFIX },
      status: ProductStatus.ACTIVE,
    },
    select: { id: true, dailyRate: true, depositAmount: true, quantity: true },
    orderBy: { sku: 'asc' },
  });
  const customers = await prisma.user.findMany({
    where: {
      email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
      role: Role.CUSTOMER,
    },
    select: { id: true, createdAt: true },
    orderBy: { email: 'asc' },
  });
  // Bookings that already hold units of these products (from anyone) are respected.
  const existing = await prisma.booking.findMany({
    where: {
      productId: { in: products.map((p) => p.id) },
      status: { not: BookingStatus.CANCELLED },
    },
    select: { productId: true, startDate: true, endDate: true, quantity: true },
  });

  const plan = planDemoBookings({
    today,
    now,
    products,
    customers,
    existing: existing.map((b) => ({
      productId: b.productId,
      startDate: fromDbDate(b.startDate),
      endDate: fromDbDate(b.endDate),
      quantity: b.quantity,
    })),
  });
  await prisma.$transaction([
    prisma.booking.createMany({ data: plan.bookings, skipDuplicates: true }),
    prisma.payment.createMany({ data: plan.payments, skipDuplicates: true }),
  ]);

  const byStatus = new Map<string, number>();
  for (const b of plan.bookings)
    byStatus.set(b.status, (byStatus.get(b.status) ?? 0) + 1);
  const statusSummary = [...byStatus]
    .map(([s, n]) => `${s.toLowerCase()} ${n}`)
    .join(', ');
  log(`Bookings:   ${plan.bookings.length} created (${statusSummary})`);
  log(
    `Payments:   ${plan.payments.length} demo records created (no payment provider contacted)`,
  );
}

async function reset(prisma: PrismaClient): Promise<void> {
  const result = await prisma.$transaction(async (tx) => {
    const customers = await tx.user.findMany({
      where: {
        email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
        role: Role.CUSTOMER,
      },
      select: { id: true },
    });
    const customerIds = customers.map((c) => c.id);
    const bookings = await tx.booking.findMany({
      where: { userId: { in: customerIds } },
      select: { id: true },
    });
    const bookingIds = bookings.map((b) => b.id);

    // Delivery orders placed with demo accounts (items and addresses are removed with them).
    const orders = await tx.order.deleteMany({
      where: { userId: { in: customerIds } },
    });
    const payments = await tx.payment.deleteMany({
      where: { bookingId: { in: bookingIds } },
    });
    const deletedBookings = await tx.booking.deleteMany({
      where: { id: { in: bookingIds } },
    });

    // Demo products that real customers have booked are kept (their bookings need them).
    const products = await tx.product.findMany({
      where: { sku: { startsWith: DEMO_SKU_PREFIX } },
      select: { id: true, slug: true, _count: { select: { bookings: true } } },
    });
    const removable = products
      .filter((p) => p._count.bookings === 0)
      .map((p) => p.id);
    const keptProducts = products
      .filter((p) => p._count.bookings > 0)
      .map((p) => p.slug);
    const images = await tx.productImage.count({
      where: { productId: { in: removable } },
    });
    const deletedProducts = await tx.product.deleteMany({
      where: { id: { in: removable } },
    });

    // A category is removed only if it is still exactly as seeded and now empty.
    let deletedCategories = 0;
    const keptCategories: string[] = [];
    for (const c of demoCategories) {
      const category = await tx.category.findUnique({
        where: { slug: c.slug },
        select: {
          id: true,
          name: true,
          description: true,
          _count: { select: { products: true } },
        },
      });
      if (!category) continue;
      if (
        category._count.products === 0 &&
        category.name === c.name &&
        category.description === c.description
      ) {
        await tx.category.delete({ where: { id: category.id } });
        deletedCategories++;
      } else {
        keptCategories.push(c.slug);
      }
    }

    const deletedCustomers = await tx.user.deleteMany({
      where: { id: { in: customerIds }, bookings: { none: {} } },
    });
    return {
      orders: orders.count,
      payments: payments.count,
      bookings: deletedBookings.count,
      products: deletedProducts.count,
      images,
      categories: deletedCategories,
      customers: deletedCustomers.count,
      keptProducts,
      keptCategories,
    };
  });

  log(
    `Removed: ${result.orders} orders, ${result.payments} payments, ${result.bookings} bookings, ${result.products} products ` +
      `(${result.images} images), ${result.categories} categories, ${result.customers} customers`,
  );
  if (result.keptProducts.length) {
    log(
      `Kept demo products that have bookings by other users: ${result.keptProducts.join(', ')}`,
    );
  }
  if (result.keptCategories.length) {
    log(
      `Kept categories that are in use or were edited: ${result.keptCategories.join(', ')}`,
    );
  }
}

async function main(): Promise<void> {
  const resetMode = process.argv.includes('--reset');
  const env = cleanEnv(process.env);
  const url = env.DATABASE_URL;
  if (!url)
    fail(
      'DATABASE_URL is not set. Copy apps/api/.env.example to apps/api/.env and configure it.',
    );
  if (defaultNodeEnv(env) === 'production' && env.SEED_ALLOW_PRODUCTION !== 'true') {
    // Seeding runs as part of every production release, so a database that isn't
    // meant for demo data is simply left alone. Removing data still refuses.
    if (!resetMode) {
      log('Demo data skipped: this is production and SEED_ALLOW_PRODUCTION is not "true".');
      return;
    }
    fail(
      'NODE_ENV is "production". Set SEED_ALLOW_PRODUCTION=true to work with demo data in this database.',
    );
  }

  log(
    `${resetMode ? 'Removing' : 'Seeding'} GearFlow demo data in ${describeTarget(url)}\n`,
  );
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    if (resetMode) await reset(prisma);
    else await seed(prisma);
    log('\nDone.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
