import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma, ProductStatus } from '../../generated/prisma/client.js';
import {
  isForeignKeyViolation,
  isNotFound,
  isUniqueViolation,
} from '../../common/utils/prisma-errors.js';
import { slugify, uniqueSlug } from '../../common/utils/slug.js';
import type {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto.js';

export interface CategoryResponse {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  /** Active products for visitors; all products for admins. */
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const CATEGORY_NOT_FOUND = 'Category not found';
export const SLUG_TAKEN = 'This slug is already used by another category';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(includeInactive: boolean): Promise<CategoryResponse[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: this.countInclude(includeInactive),
    });
    return categories.map(toResponse);
  }

  async findOne(id: string, includeInactive: boolean): Promise<CategoryResponse> {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: this.countInclude(includeInactive),
    });
    if (!category) throw new NotFoundException(CATEGORY_NOT_FOUND);
    return toResponse(category);
  }

  async create(dto: CreateCategoryDto): Promise<CategoryResponse> {
    const slug = dto.slug
      ? await this.assertSlugAvailable(dto.slug)
      : await uniqueSlug(slugify(dto.name), (s) => this.slugExists(s));

    try {
      const category = await this.prisma.category.create({
        data: {
          name: dto.name,
          slug,
          description: dto.description ?? null,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: this.countInclude(true),
      });
      return toResponse(category);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(SLUG_TAKEN);
      throw error;
    }
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryResponse> {
    if (dto.slug) await this.assertSlugAvailable(dto.slug, id);

    try {
      const category = await this.prisma.category.update({
        where: { id },
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
          sortOrder: dto.sortOrder,
        },
        include: this.countInclude(true),
      });
      return toResponse(category);
    } catch (error) {
      if (isNotFound(error)) throw new NotFoundException(CATEGORY_NOT_FOUND);
      if (isUniqueViolation(error)) throw new ConflictException(SLUG_TAKEN);
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const category = await this.prisma.category.findUnique({
      where: { id },
      select: { _count: { select: { products: true } } },
    });
    if (!category) throw new NotFoundException(CATEGORY_NOT_FOUND);

    const products = category._count.products;
    if (products > 0) {
      throw new ConflictException(
        `This category still contains ${products} product${products === 1 ? '' : 's'}. ` +
          'Move or delete them before deleting the category.',
      );
    }

    try {
      await this.prisma.category.delete({ where: { id } });
    } catch (error) {
      if (isNotFound(error)) throw new NotFoundException(CATEGORY_NOT_FOUND);
      // A product was added between the check and the delete.
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'This category still contains products. Move or delete them first.',
        );
      }
      throw error;
    }
  }

  private countInclude(includeInactive: boolean) {
    return {
      _count: {
        select: {
          products: includeInactive
            ? true
            : { where: { status: ProductStatus.ACTIVE } },
        },
      },
    } satisfies Prisma.CategoryInclude;
  }

  private async slugExists(slug: string, exceptId?: string): Promise<boolean> {
    const existing = await this.prisma.category.findUnique({
      where: { slug },
      select: { id: true },
    });
    return existing !== null && existing.id !== exceptId;
  }

  private async assertSlugAvailable(slug: string, exceptId?: string): Promise<string> {
    if (await this.slugExists(slug, exceptId)) throw new ConflictException(SLUG_TAKEN);
    return slug;
  }
}

type CategoryWithCount = Prisma.CategoryGetPayload<{
  include: { _count: { select: { products: true } } };
}>;

function toResponse(category: CategoryWithCount): CategoryResponse {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    sortOrder: category.sortOrder,
    productCount: category._count.products,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}
