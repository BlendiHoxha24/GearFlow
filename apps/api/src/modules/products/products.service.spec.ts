import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../database/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { JPEG_BYTES, PNG_BYTES } from '../storage/image-fixtures.js';
import type { PublicUser } from '../users/user.types.js';
import type { ListProductsQueryDto } from './dto/list-products.query.js';
import { MAX_IMAGES_PER_PRODUCT } from './product.types.js';
import { ProductsService, SKU_TAKEN } from './products.service.js';

const admin = { id: 'admin', role: Role.ADMIN } as PublicUser;
const customer = { id: 'cust', role: Role.CUSTOMER } as PublicUser;

const productRow = {
  id: 'prod-1',
  name: 'Canon EOS R5',
  slug: 'canon-eos-r5',
  sku: null,
  brand: 'Canon',
  model: 'EOS R5',
  description: null,
  dailyRate: new Prisma.Decimal('89.9'),
  depositAmount: new Prisma.Decimal('500'),
  currency: 'EUR',
  quantity: 2,
  status: 'ACTIVE' as const,
  categoryId: 'cat-1',
  category: { id: 'cat-1', name: 'Cameras', slug: 'cameras' },
  images: [],
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

function setup() {
  const prisma = {
    product: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    category: { findUnique: vi.fn() },
    productImage: {
      createMany: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn().mockResolvedValue({ _count: { _all: 0 }, _max: { sortOrder: null } }),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as unknown[]),
  );
  const storage = {
    saveImage: vi.fn(),
    deleteByUrl: vi.fn(),
    deleteManyByUrl: vi.fn(),
  };
  const service = new ProductsService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
  );
  return { service, prisma, storage };
}

const query = (q: Partial<ListProductsQueryDto> = {}) => q as ListProductsQueryDto;

describe('ProductsService', () => {
  describe('buildWhere', () => {
    const { service } = setup();

    it('always restricts visitors and customers to active products', () => {
      expect(service.buildWhere(query({ status: 'INACTIVE' })).status).toBe('ACTIVE');
      expect(service.buildWhere(query({ status: 'INACTIVE' }), customer).status).toBe('ACTIVE');
    });

    it('lets admins filter by any status (or none)', () => {
      expect(service.buildWhere(query({ status: 'INACTIVE' }), admin).status).toBe('INACTIVE');
      expect(service.buildWhere(query(), admin).status).toBeUndefined();
    });

    it('requires every search word to match the name, brand or model', () => {
      const where = service.buildWhere(query({ q: 'canon  r5' }));
      expect(where.AND).toEqual([
        {
          OR: [
            { name: { contains: 'canon', mode: 'insensitive' } },
            { brand: { contains: 'canon', mode: 'insensitive' } },
            { model: { contains: 'canon', mode: 'insensitive' } },
          ],
        },
        {
          OR: [
            { name: { contains: 'r5', mode: 'insensitive' } },
            { brand: { contains: 'r5', mode: 'insensitive' } },
            { model: { contains: 'r5', mode: 'insensitive' } },
          ],
        },
      ]);
    });

    it('filters by category and price range', () => {
      const where = service.buildWhere(
        query({ categoryId: 'cat-1', minPrice: '10', maxPrice: '99.50' }),
      );
      expect(where).toMatchObject({
        categoryId: 'cat-1',
        dailyRate: { gte: '10', lte: '99.50' },
      });
    });

    it('rejects a minimum price above the maximum', () => {
      expect(() => service.buildWhere(query({ minPrice: '100', maxPrice: '20' }))).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAll', () => {
    it('paginates, sorts and formats prices', async () => {
      const { service, prisma } = setup();
      prisma.product.count.mockResolvedValue(25);
      prisma.product.findMany.mockResolvedValue([productRow]);

      const result = await service.findAll(
        query({ page: 3, pageSize: 10, sort: 'price_asc' }),
      );

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
          orderBy: [{ dailyRate: 'asc' }, { id: 'asc' }],
        }),
      );
      expect(result.meta).toEqual({ page: 3, pageSize: 10, total: 25, totalPages: 3 });
      expect(result.items[0]).toMatchObject({ dailyRate: '89.90', depositAmount: '500.00' });
    });
  });

  describe('findOne', () => {
    it('hides inactive products from non-admins', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue({ ...productRow, status: 'INACTIVE' });

      await expect(service.findOne('prod-1', customer)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.findOne('prod-1', admin)).resolves.toMatchObject({ id: 'prod-1' });
    });
  });

  describe('create', () => {
    const dto = { name: 'Canon EOS R5', categoryId: 'cat-1', dailyRate: '89.90' };

    it('rejects a category that does not exist', async () => {
      const { service, prisma } = setup();
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.product.create).not.toHaveBeenCalled();
    });

    it('rejects a duplicate SKU with a field error', async () => {
      const { service, prisma } = setup();
      prisma.category.findUnique.mockResolvedValue({ id: 'cat-1' });
      prisma.product.findUnique.mockResolvedValue({ id: 'other' });

      await expect(service.create({ ...dto, sku: 'CAM-1' })).rejects.toThrow(SKU_TAKEN);
    });

    it('creates the product with exact decimal amounts and a generated slug', async () => {
      const { service, prisma } = setup();
      prisma.category.findUnique.mockResolvedValue({ id: 'cat-1' });
      prisma.product.findUnique.mockResolvedValue(null);
      prisma.product.create.mockResolvedValue(productRow);

      await service.create(dto);

      expect(prisma.product.create.mock.calls[0][0].data).toMatchObject({
        name: 'Canon EOS R5',
        slug: 'canon-eos-r5',
        dailyRate: '89.90',
        depositAmount: '0',
        status: 'ACTIVE',
        category: { connect: { id: 'cat-1' } },
      });
    });
  });

  describe('update', () => {
    it('returns 404 for an unknown product', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(null);
      await expect(service.update('nope', { name: 'X' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('refuses to delete a product with bookings', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue({ images: [], _count: { bookings: 2 } });

      await expect(service.remove('prod-1')).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.product.delete).not.toHaveBeenCalled();
    });

    it('deletes the product and its image files', async () => {
      const { service, prisma, storage } = setup();
      prisma.product.findUnique.mockResolvedValue({
        images: [{ url: '/uploads/products/a.jpg' }],
        _count: { bookings: 0 },
      });

      await service.remove('prod-1');

      expect(prisma.product.delete).toHaveBeenCalledWith({ where: { id: 'prod-1' } });
      expect(storage.deleteManyByUrl).toHaveBeenCalledWith(['/uploads/products/a.jpg']);
    });
  });

  describe('addImages', () => {
    const file = (buffer: Buffer, name = 'photo.jpg') => ({
      buffer,
      originalname: name,
      size: buffer.length,
    });

    function withProduct(imageCount = 0) {
      const ctx = setup();
      ctx.prisma.product.findUnique.mockResolvedValue({
        name: 'Canon EOS R5',
        _count: { images: imageCount },
      });
      ctx.prisma.productImage.aggregate.mockResolvedValue({
        _count: { _all: imageCount },
        _max: { sortOrder: imageCount ? imageCount - 1 : null },
      });
      return ctx;
    }

    it('stores verified images and appends them after existing ones', async () => {
      const { service, prisma, storage } = withProduct(2);
      storage.saveImage
        .mockResolvedValueOnce('/uploads/products/1.jpg')
        .mockResolvedValueOnce('/uploads/products/2.png');

      await service.addImages('prod-1', [file(JPEG_BYTES), file(PNG_BYTES, 'b.png')]);

      expect(storage.saveImage).toHaveBeenNthCalledWith(1, 'products', JPEG_BYTES, 'jpeg');
      expect(storage.saveImage).toHaveBeenNthCalledWith(2, 'products', PNG_BYTES, 'png');
      expect(prisma.productImage.createMany.mock.calls[0][0].data).toEqual([
        { productId: 'prod-1', url: '/uploads/products/1.jpg', altText: 'Canon EOS R5', sortOrder: 2 },
        { productId: 'prod-1', url: '/uploads/products/2.png', altText: 'Canon EOS R5', sortOrder: 3 },
      ]);
    });

    it('rejects files whose content is not an image, before writing anything', async () => {
      const { service, storage } = withProduct();

      await expect(
        service.addImages('prod-1', [file(JPEG_BYTES), file(Buffer.from('<script>'), 'evil.jpg')]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.saveImage).not.toHaveBeenCalled();
    });

    it('enforces the per-product image limit', async () => {
      const { service } = withProduct(MAX_IMAGES_PER_PRODUCT);
      const error = (await service
        .addImages('prod-1', [file(JPEG_BYTES)])
        .catch((e: unknown) => e)) as BadRequestException;
      expect(error).toBeInstanceOf(BadRequestException);
      expect(JSON.stringify(error.getResponse())).toContain('maximum of 10 images');
    });

    it('counts again under a lock, so simultaneous uploads cannot exceed the limit', async () => {
      const { service, prisma, storage } = withProduct();
      storage.saveImage.mockResolvedValue('/uploads/products/1.jpg');
      // Another upload filled the product after the first check.
      prisma.productImage.aggregate.mockResolvedValue({
        _count: { _all: MAX_IMAGES_PER_PRODUCT },
        _max: { sortOrder: MAX_IMAGES_PER_PRODUCT - 1 },
      });

      await expect(service.addImages('prod-1', [file(JPEG_BYTES)])).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$queryRaw).toHaveBeenCalled(); // product row locked
      expect(prisma.productImage.createMany).not.toHaveBeenCalled();
      expect(storage.deleteManyByUrl).toHaveBeenCalledWith(['/uploads/products/1.jpg']);
    });

    it('removes written files if saving to the database fails', async () => {
      const { service, prisma, storage } = withProduct();
      storage.saveImage.mockResolvedValue('/uploads/products/1.jpg');
      prisma.productImage.createMany.mockRejectedValue(new Error('db down'));

      await expect(service.addImages('prod-1', [file(JPEG_BYTES)])).rejects.toThrow('db down');
      expect(storage.deleteManyByUrl).toHaveBeenCalledWith(['/uploads/products/1.jpg']);
    });

    it('returns 404 for an unknown product', async () => {
      const { service, prisma } = setup();
      prisma.product.findUnique.mockResolvedValue(null);
      await expect(service.addImages('nope', [file(JPEG_BYTES)])).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('removeImage', () => {
    it('only deletes images that belong to the given product', async () => {
      const { service, prisma, storage } = setup();
      prisma.productImage.findFirst.mockResolvedValue(null);

      await expect(service.removeImage('prod-1', 'img-of-other-product')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.productImage.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'img-of-other-product', productId: 'prod-1' } }),
      );
      expect(storage.deleteByUrl).not.toHaveBeenCalled();
    });
  });

  describe('setPrimaryImage', () => {
    it('moves the chosen image to the front', async () => {
      const { service, prisma } = setup();
      prisma.productImage.findMany
        .mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }, { id: 'c' }])
        .mockResolvedValueOnce([]);

      await service.setPrimaryImage('prod-1', 'c');

      expect(prisma.productImage.update.mock.calls.map((c) => c[0])).toEqual([
        { where: { id: 'c' }, data: { sortOrder: 0 } },
        { where: { id: 'a' }, data: { sortOrder: 1 } },
        { where: { id: 'b' }, data: { sortOrder: 2 } },
      ]);
    });
  });
});
