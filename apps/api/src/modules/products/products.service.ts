import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { containsText } from '../../common/utils/search.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma, ProductStatus, Role } from '../../generated/prisma/client.js';
import { fieldConflictError, fieldValidationError } from '../../common/http-errors.js';
import {
  paginationMeta,
  type Paginated,
  DEFAULT_PAGE_SIZE,
} from '../../common/dto/pagination.js';
import {
  isForeignKeyViolation,
  isNotFound,
  isUniqueViolation,
} from '../../common/utils/prisma-errors.js';
import { slugify, uniqueSlug } from '../../common/utils/slug.js';
import { lockProducts } from '../bookings/booking-availability.js';
import { detectImageType, type ImageType } from '../storage/image-type.js';
import { StorageService } from '../storage/storage.service.js';
import type { PublicUser } from '../users/user.types.js';
import type { ListProductsQueryDto, ProductSort } from './dto/list-products.query.js';
import type { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import {
  MAX_IMAGES_PER_PRODUCT,
  productInclude,
  toProductResponse,
  type ProductImageResponse,
  type ProductResponse,
} from './product.types.js';

export const PRODUCT_NOT_FOUND = 'Product not found';
export const CATEGORY_NOT_FOUND = 'The selected category does not exist';
export const SLUG_TAKEN = 'This slug is already used by another product';
export const SKU_TAKEN = 'This SKU is already used by another product';

/** Max number of search words; extra words are ignored. */
const MAX_SEARCH_TERMS = 5;

const SORT_ORDERS: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  price_asc: [{ dailyRate: 'asc' }, { id: 'asc' }],
  price_desc: [{ dailyRate: 'desc' }, { id: 'desc' }],
  name_asc: [{ name: 'asc' }, { id: 'asc' }],
  name_desc: [{ name: 'desc' }, { id: 'desc' }],
};

export interface UploadedImage {
  buffer: Buffer;
  originalname: string;
  size: number;
}

const isAdmin = (viewer?: PublicUser) => viewer?.role === Role.ADMIN;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Queries ───────────────────────────────────────────────────────────

  async findAll(
    query: ListProductsQueryDto,
    viewer?: PublicUser,
  ): Promise<Paginated<ProductResponse>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = this.buildWhere(query, viewer);

    // Count and page run in parallel: one round trip instead of BEGIN + 2 queries + COMMIT.

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: SORT_ORDERS[query.sort ?? 'newest'],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: productInclude(1),
      }),
    ]);

    return {
      items: products.map(toProductResponse),
      meta: paginationMeta(page, pageSize, total),
    };
  }

  async findOne(id: string, viewer?: PublicUser): Promise<ProductResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: productInclude(),
    });
    // Inactive products are hidden from everyone but admins.
    if (!product || (product.status !== ProductStatus.ACTIVE && !isAdmin(viewer))) {
      throw new NotFoundException(PRODUCT_NOT_FOUND);
    }
    return toProductResponse(product);
  }

  /** Exposed for tests: the filter built from query parameters. */
  buildWhere(query: ListProductsQueryDto, viewer?: PublicUser): Prisma.ProductWhereInput {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      new Prisma.Decimal(query.minPrice).greaterThan(query.maxPrice)
    ) {
      throw fieldValidationError(
        'maxPrice',
        'Maximum price must be greater than or equal to the minimum price',
      );
    }

    const terms = (query.q ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, MAX_SEARCH_TERMS);

    const where: Prisma.ProductWhereInput = {
      status: isAdmin(viewer) ? query.status : ProductStatus.ACTIVE,
      categoryId: query.categoryId,
    };

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.dailyRate = { gte: query.minPrice, lte: query.maxPrice };
    }

    if (terms.length > 0) {
      where.AND = terms.map((term) => ({
        OR: [
          { name: containsText(term) },
          { brand: containsText(term) },
          { model: containsText(term) },
        ],
      }));
    }

    return where;
  }

  // ─── Mutations (admin) ─────────────────────────────────────────────────

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    await this.assertCategoryExists(dto.categoryId);
    if (dto.sku) await this.assertSkuAvailable(dto.sku);
    const slug = dto.slug
      ? await this.assertSlugAvailable(dto.slug)
      : await uniqueSlug(slugify(dto.name), (s) => this.slugTaken(s));

    try {
      const product = await this.prisma.product.create({
        data: {
          name: dto.name,
          slug,
          sku: dto.sku ?? null,
          brand: dto.brand ?? null,
          model: dto.model ?? null,
          description: dto.description ?? null,
          category: { connect: { id: dto.categoryId } },
          // Validated decimal strings; Prisma stores them exactly (no floats).
          dailyRate: dto.dailyRate,
          depositAmount: dto.depositAmount ?? '0',
          quantity: dto.quantity ?? 1,
          status: dto.status ?? ProductStatus.ACTIVE,
        },
        include: productInclude(),
      });
      return toProductResponse(product);
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(id: string, dto: UpdateProductDto): Promise<ProductResponse> {
    await this.assertProductExists(id);
    if (dto.categoryId) await this.assertCategoryExists(dto.categoryId);
    if (dto.sku) await this.assertSkuAvailable(dto.sku, id);
    if (dto.slug) await this.assertSlugAvailable(dto.slug, id);

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          name: dto.name,
          slug: dto.slug,
          sku: dto.sku,
          brand: dto.brand,
          model: dto.model,
          description: dto.description,
          category: dto.categoryId ? { connect: { id: dto.categoryId } } : undefined,
          dailyRate: dto.dailyRate,
          depositAmount: dto.depositAmount,
          quantity: dto.quantity,
          status: dto.status,
        },
        include: productInclude(),
      });
      return toProductResponse(product);
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  /** Deletes a product and its images. Refused while bookings reference it. */
  async remove(id: string): Promise<void> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        images: { select: { url: true } },
        _count: { select: { bookings: true } },
      },
    });
    if (!product) throw new NotFoundException(PRODUCT_NOT_FOUND);

    if (product._count.bookings > 0) {
      throw new ConflictException(
        `This product has ${product._count.bookings} booking${
          product._count.bookings === 1 ? '' : 's'
        } and cannot be deleted. Set its status to Inactive to hide it instead.`,
      );
    }

    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      if (isNotFound(error)) throw new NotFoundException(PRODUCT_NOT_FOUND);
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'This product has bookings and cannot be deleted. Set its status to Inactive instead.',
        );
      }
      throw error;
    }

    // Image rows were removed by the cascade; now remove the files.
    await this.storage.deleteManyByUrl(product.images.map((image) => image.url));
  }

  // ─── Images (admin) ────────────────────────────────────────────────────

  async addImages(productId: string, files: UploadedImage[]): Promise<ProductImageResponse[]> {
    if (files.length === 0) {
      throw fieldValidationError('images', 'Select at least one image to upload');
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        name: true,
        _count: { select: { images: true } },
      },
    });
    if (!product) throw new NotFoundException(PRODUCT_NOT_FOUND);

    assertImageSlots(product._count.images, files.length);

    // Verify every file's actual content before writing anything.
    const typed: Array<{ file: UploadedImage; type: ImageType }> = files.map((file) => {
      const type = detectImageType(file.buffer);
      if (!type) {
        throw fieldValidationError(
          'images',
          `"${sanitizeFileName(file.originalname)}" is not a valid JPEG, PNG or WebP image`,
        );
      }
      return { file, type };
    });

    const savedUrls: string[] = [];
    try {
      for (const { file, type } of typed) {
        savedUrls.push(await this.storage.saveImage('products', file.buffer, type));
      }

      await this.prisma.$transaction(async (tx) => {
        // Uploads to the same product wait here, so together they can't exceed the limit.
        await lockProducts(tx, [productId]);
        const { _count, _max } = await tx.productImage.aggregate({
          where: { productId },
          _count: { _all: true },
          _max: { sortOrder: true },
        });
        assertImageSlots(_count._all, files.length);
        const nextSortOrder = (_max.sortOrder ?? -1) + 1;
        await tx.productImage.createMany({
          data: savedUrls.map((url, index) => ({
            productId,
            url,
            altText: product.name,
            sortOrder: nextSortOrder + index,
          })),
        });
      });
    } catch (error) {
      // Leave no orphaned files behind.
      await this.storage.deleteManyByUrl(savedUrls);
      if (isForeignKeyViolation(error)) throw new NotFoundException(PRODUCT_NOT_FOUND);
      throw error;
    }

    return this.listImages(productId);
  }

  async removeImage(productId: string, imageId: string): Promise<ProductImageResponse[]> {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
      select: { id: true, url: true },
    });
    if (!image) throw new NotFoundException('Image not found');

    await this.prisma.productImage.delete({ where: { id: image.id } });
    await this.storage.deleteByUrl(image.url);
    return this.listImages(productId);
  }

  /** Moves an image to the front so it becomes the product's cover image. */
  async setPrimaryImage(productId: string, imageId: string): Promise<ProductImageResponse[]> {
    const images = await this.prisma.productImage.findMany({
      where: { productId },
      select: { id: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    if (!images.some((image) => image.id === imageId)) {
      throw new NotFoundException('Image not found');
    }

    const ordered = [imageId, ...images.map((i) => i.id).filter((id) => id !== imageId)];
    await this.prisma.$transaction(
      ordered.map((id, sortOrder) =>
        this.prisma.productImage.update({ where: { id }, data: { sortOrder } }),
      ),
    );
    return this.listImages(productId);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────

  private listImages(productId: string): Promise<ProductImageResponse[]> {
    return this.prisma.productImage.findMany({
      where: { productId },
      select: productInclude().images.select,
      orderBy: [...productInclude().images.orderBy],
    });
  }

  private async assertProductExists(id: string): Promise<void> {
    const found = await this.prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException(PRODUCT_NOT_FOUND);
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const found = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!found) throw fieldValidationError('categoryId', CATEGORY_NOT_FOUND);
  }

  private async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    const found = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    return found !== null && found.id !== exceptId;
  }

  private async assertSlugAvailable(slug: string, exceptId?: string): Promise<string> {
    if (await this.slugTaken(slug, exceptId)) throw fieldConflictError('slug', SLUG_TAKEN);
    return slug;
  }

  private async assertSkuAvailable(sku: string, exceptId?: string): Promise<void> {
    const found = await this.prisma.product.findUnique({ where: { sku }, select: { id: true } });
    if (found && found.id !== exceptId) throw fieldConflictError('sku', SKU_TAKEN);
  }

  /** Maps races that slip past the pre-checks to clear HTTP errors. */
  private mapWriteError(error: unknown): unknown {
    if (isNotFound(error)) {
      // Either the product or the connected category vanished meanwhile.
      return new NotFoundException(PRODUCT_NOT_FOUND);
    }
    if (isUniqueViolation(error)) {
      return new ConflictException('A product with this slug or SKU already exists');
    }
    return error;
  }
}

function assertImageSlots(existing: number, added: number): void {
  const remaining = MAX_IMAGES_PER_PRODUCT - existing;
  if (added <= remaining) return;
  throw fieldValidationError(
    'images',
    remaining > 0
      ? `You can add ${remaining} more image${remaining === 1 ? '' : 's'} (maximum ${MAX_IMAGES_PER_PRODUCT} per product)`
      : `This product already has the maximum of ${MAX_IMAGES_PER_PRODUCT} images`,
  );
}

/** Strips anything unusual from a client file name before echoing it in an error. */
function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\- ]/g, '').slice(0, 80) || 'file';
}
