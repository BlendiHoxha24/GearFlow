import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { createValidationPipe } from '../../../common/pipes/validation.pipe.js';
import { ListProductsQueryDto } from './list-products.query.js';
import { CreateProductDto, UpdateProductDto } from './product.dto.js';

const pipe = createValidationPipe();

async function validate(
  metatype: ArgumentMetadata['metatype'],
  value: unknown,
  type: ArgumentMetadata['type'] = 'body',
): Promise<{ value?: unknown; errors?: Record<string, string[]> }> {
  try {
    return { value: await pipe.transform(value, { type, metatype }) };
  } catch (error) {
    if (error instanceof BadRequestException) {
      return { errors: (error.getResponse() as { errors: Record<string, string[]> }).errors };
    }
    throw error;
  }
}

const valid = {
  name: '  Canon EOS R5 ',
  categoryId: '0193f6a0-1234-7abc-8def-0123456789ab',
  dailyRate: '89.90',
};

describe('CreateProductDto', () => {
  it('accepts a minimal valid product and trims text', async () => {
    const { value, errors } = await validate(CreateProductDto, valid);
    expect(errors).toBeUndefined();
    expect(value).toMatchObject({ name: 'Canon EOS R5', dailyRate: '89.90' });
  });

  it('accepts numeric prices and keeps them as exact decimal strings', async () => {
    const { value } = await validate(CreateProductDto, { ...valid, dailyRate: 49.5, depositAmount: 0 });
    expect(value).toMatchObject({ dailyRate: '49.5', depositAmount: '0' });
  });

  it.each([
    ['0', 'zero'],
    ['-5', 'negative'],
    ['10.999', 'three decimals'],
    ['1e3', 'exponent notation'],
    ['abc', 'text'],
    ['100000.01', 'above the maximum'],
  ])('rejects daily rate %j (%s)', async (dailyRate) => {
    const { errors } = await validate(CreateProductDto, { ...valid, dailyRate });
    expect(errors?.dailyRate?.[0]).toMatch(/Daily rate must be between/);
  });

  it('rejects an invalid category id and unknown fields such as currency', async () => {
    const { errors } = await validate(CreateProductDto, {
      ...valid,
      categoryId: '1; DROP TABLE products',
      currency: 'USD',
    });
    expect(errors).toMatchObject({
      categoryId: ['Select a valid category'],
      currency: ['property currency should not exist'],
    });
  });

  it('requires name, category and daily rate', async () => {
    const { errors } = await validate(CreateProductDto, {});
    expect(errors).toEqual({
      name: ['Name is required'],
      categoryId: ['Category is required'],
      dailyRate: ['Daily rate is required'],
    });
  });

  it('validates quantity, status, sku and slug', async () => {
    const { errors } = await validate(CreateProductDto, {
      ...valid,
      quantity: 0,
      status: 'ARCHIVED',
      sku: 'bad sku!',
      slug: 'Not A Slug',
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual(['quantity', 'sku', 'slug', 'status']);
  });

  it('turns empty optional text into null so fields can be cleared', async () => {
    const { value } = await validate(UpdateProductDto, { brand: '  ', model: '' });
    expect(value).toMatchObject({ brand: null, model: null });
  });
});

describe('null and unusable text', () => {
  it('rejects null for fields that must have a value, but allows clearing optional text', async () => {
    const required = ['name', 'slug', 'categoryId', 'dailyRate', 'depositAmount', 'quantity', 'status'];
    const { errors } = await validate(UpdateProductDto, {
      ...Object.fromEntries(required.map((field) => [field, null])),
      brand: null,
      description: null,
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual([...required].sort());
  });

  it('still accepts updates that leave fields out', async () => {
    expect((await validate(UpdateProductDto, { quantity: 4 })).errors).toBeUndefined();
  });

  it('rejects NUL characters, which PostgreSQL cannot store', async () => {
    const body = await validate(CreateProductDto, { ...valid, name: 'a\0b' });
    expect(body.errors).toEqual({ name: ['This text contains an invalid character'] });
    const query = await validate(ListProductsQueryDto, { q: '\0' }, 'query');
    expect(Object.keys(query.errors ?? {})).toEqual(['q']);
  });
});

describe('ListProductsQueryDto', () => {
  it('applies defaults and converts numbers', async () => {
    const { value } = await validate(ListProductsQueryDto, { page: '2' }, 'query');
    expect(value).toMatchObject({ page: 2, pageSize: 12, sort: 'newest' });
  });

  it('rejects invalid paging, sort and price filters', async () => {
    const { errors } = await validate(
      ListProductsQueryDto,
      { page: '0', pageSize: '1000', sort: 'random', minPrice: '-1', categoryId: 'x' },
      'query',
    );
    expect(Object.keys(errors ?? {}).sort()).toEqual([
      'categoryId',
      'minPrice',
      'page',
      'pageSize',
      'sort',
    ]);
  });
});
