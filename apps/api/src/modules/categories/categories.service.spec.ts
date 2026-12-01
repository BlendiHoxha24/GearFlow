import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { CategoriesService, SLUG_TAKEN } from './categories.service.js';

const row = {
  id: 'cat-1',
  name: 'Cameras',
  slug: 'cameras',
  description: null,
  sortOrder: 0,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  _count: { products: 3 },
};

function setup() {
  const category = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const service = new CategoriesService({ category } as unknown as PrismaService);
  return { service, category };
}

describe('CategoriesService', () => {
  it('lists categories with product counts (active only for visitors)', async () => {
    const { service, category } = setup();
    category.findMany.mockResolvedValue([row]);

    const result = await service.findAll(false);

    expect(result).toEqual([
      expect.objectContaining({ id: 'cat-1', productCount: 3 }),
    ]);
    expect(category.findMany.mock.calls[0][0].include._count.select.products).toEqual({
      where: { status: 'ACTIVE' },
    });
  });

  it('counts all products for admins', async () => {
    const { service, category } = setup();
    category.findMany.mockResolvedValue([]);
    await service.findAll(true);
    expect(category.findMany.mock.calls[0][0].include._count.select.products).toBe(true);
  });

  it('throws 404 for an unknown category', async () => {
    const { service, category } = setup();
    category.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing', false)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('generates a unique slug from the name', async () => {
    const { service, category } = setup();
    category.findUnique
      .mockResolvedValueOnce({ id: 'other' }) // "power-tools" taken
      .mockResolvedValueOnce(null); // "power-tools-2" free
    category.create.mockResolvedValue({ ...row, _count: { products: 0 } });

    await service.create({ name: 'Power Tools' });

    expect(category.create.mock.calls[0][0].data.slug).toBe('power-tools-2');
  });

  it('rejects an explicit slug that is already taken', async () => {
    const { service, category } = setup();
    category.findUnique.mockResolvedValue({ id: 'other' });

    await expect(service.create({ name: 'X', slug: 'cameras' })).rejects.toThrow(SLUG_TAKEN);
    expect(category.create).not.toHaveBeenCalled();
  });

  it('allows keeping the same slug when updating', async () => {
    const { service, category } = setup();
    category.findUnique.mockResolvedValue({ id: 'cat-1' });
    category.update.mockResolvedValue(row);

    await expect(service.update('cat-1', { slug: 'cameras' })).resolves.toMatchObject({
      slug: 'cameras',
    });
  });

  it('maps a missing record on update to 404', async () => {
    const { service, category } = setup();
    category.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('not found', { code: 'P2025', clientVersion: 't' }),
    );
    await expect(service.update('missing', { name: 'X' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses to delete a category that still has products', async () => {
    const { service, category } = setup();
    category.findUnique.mockResolvedValue({ _count: { products: 2 } });

    await expect(service.remove('cat-1')).rejects.toThrow(
      new ConflictException(
        'This category still contains 2 products. Move or delete them before deleting the category.',
      ),
    );
    expect(category.delete).not.toHaveBeenCalled();
  });

  it('deletes an empty category', async () => {
    const { service, category } = setup();
    category.findUnique.mockResolvedValue({ _count: { products: 0 } });
    category.delete.mockResolvedValue(row);

    await service.remove('cat-1');
    expect(category.delete).toHaveBeenCalledWith({ where: { id: 'cat-1' } });
  });
});
