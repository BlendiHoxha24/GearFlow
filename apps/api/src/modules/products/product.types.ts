import { Prisma, type ProductStatus } from '../../generated/prisma/client.js';
import { formatMoney } from '../../common/validation/money.js';

export const MAX_IMAGES_PER_PRODUCT = 10;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGES_PER_UPLOAD = MAX_IMAGES_PER_PRODUCT;

export interface ProductImageResponse {
  id: string;
  url: string;
  altText: string | null;
  sortOrder: number;
}

export interface ProductResponse {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  brand: string | null;
  model: string | null;
  description: string | null;
  /** Decimal string with 2 places, e.g. "49.90" */
  dailyRate: string;
  depositAmount: string;
  currency: string;
  quantity: number;
  status: ProductStatus;
  category: { id: string; name: string; slug: string };
  images: ProductImageResponse[];
  createdAt: Date;
  updatedAt: Date;
}

export const imageSelect = {
  id: true,
  url: true,
  altText: true,
  sortOrder: true,
} as const satisfies Prisma.ProductImageSelect;

export const imageOrder = [
  { sortOrder: 'asc' },
  { createdAt: 'asc' },
] as const satisfies Prisma.ProductImageOrderByWithRelationInput[];

/** Relations loaded for product responses. `imageLimit` keeps list payloads small. */
export function productInclude(imageLimit?: number) {
  return {
    category: { select: { id: true, name: true, slug: true } },
    images: {
      select: imageSelect,
      orderBy: [...imageOrder],
      ...(imageLimit ? { take: imageLimit } : {}),
    },
  } satisfies Prisma.ProductInclude;
}

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: ReturnType<typeof productInclude>;
}>;

export function toProductResponse(product: ProductWithRelations): ProductResponse {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    model: product.model,
    description: product.description,
    dailyRate: formatMoney(product.dailyRate),
    depositAmount: formatMoney(product.depositAmount),
    currency: product.currency,
    quantity: product.quantity,
    status: product.status,
    category: product.category,
    images: product.images,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
