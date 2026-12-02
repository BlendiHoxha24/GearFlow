import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { createValidationPipe } from '../../../common/pipes/validation.pipe.js';
import { CreateOrderDto, ListOrdersQueryDto, OrderCartDto, UpdateOrderStatusDto } from './order.dto.js';

const pipe = createValidationPipe();

async function check(
  metatype: ArgumentMetadata['metatype'],
  value: unknown,
  type: ArgumentMetadata['type'] = 'body',
): Promise<{ errors?: Record<string, string[]>; value?: unknown }> {
  try {
    return { value: await pipe.transform(value, { type, metatype }) };
  } catch (error) {
    if (error instanceof BadRequestException) {
      return { errors: (error.getResponse() as { errors: Record<string, string[]> }).errors };
    }
    throw error;
  }
}

const P1 = '0193f6a0-1234-7abc-8def-0123456789ab';
const P2 = '0193f6a0-1234-7abc-8def-0123456789ac';
const delivery = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  phone: '+49 30 1234567',
  city: 'Berlin',
  street: 'Unter den Linden',
  houseNumber: '12a',
}
const order = {
  idempotencyKey: '0193f6a0-aaaa-7abc-8def-0123456789ab',
  items: [{ productId: P1, quantity: 2 }],
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  delivery,
}

describe('CreateOrderDto', () => {
  it('accepts a complete order without a map pin (manual address only)', async () => {
    expect((await check(CreateOrderDto, order)).errors).toBeUndefined();
  });

  it('accepts optional apartment, instructions and coordinates, trimming text', async () => {
    const { errors, value } = await check(CreateOrderDto, {
      ...order,
      delivery: {
        ...delivery,
        firstName: '  Ada ',
        apartment: ' 4B ',
        instructions: ' Ring twice ',
        latitude: 52.517037,
        longitude: 13.38886,
      },
    });
    expect(errors).toBeUndefined();
    expect((value as CreateOrderDto).delivery).toMatchObject({ firstName: 'Ada', apartment: '4B', instructions: 'Ring twice' });
  });

  it('turns empty optional fields into null', async () => {
    const { value } = await check(CreateOrderDto, { ...order, delivery: { ...delivery, apartment: '  ', instructions: '' } });
    expect((value as CreateOrderDto).delivery).toMatchObject({ apartment: null, instructions: null });
  });

  it('requires every mandatory delivery field', async () => {
    const { errors } = await check(CreateOrderDto, { ...order, delivery: {} });
    expect(errors).toEqual({
      'delivery.firstName': ['First name is required'],
      'delivery.lastName': ['Last name is required'],
      'delivery.phone': ['Phone number is required'],
      'delivery.city': ['City is required'],
      'delivery.street': ['Street is required'],
      'delivery.houseNumber': ['House number is required'],
    });
  });

  it('rejects whitespace-only names and addresses', async () => {
    const { errors } = await check(CreateOrderDto, { ...order, delivery: { ...delivery, city: '   ', street: ' ' } });
    expect(errors).toEqual({ 'delivery.city': ['City is required'], 'delivery.street': ['Street is required'] });
  });

  it.each(['+49 30 1234567', '030/123 4567', '(030) 123-4567', '+1.555.123.4567'])('accepts phone %s', async (phone) => {
    expect((await check(CreateOrderDto, { ...order, delivery: { ...delivery, phone } })).errors).toBeUndefined();
  });

  it.each([
    ['letters', 'call me', 'Enter a valid phone number, e.g. +49 30 1234567'],
    ['too few digits', '12-34', 'Enter a valid phone number, e.g. +49 30 1234567'],
    ['too many digits', '+12 3456 7890 1234 56', 'Enter a phone number with 6 to 15 digits'],
  ])('rejects a phone number with %s', async (_label, phone, message) => {
    expect((await check(CreateOrderDto, { ...order, delivery: { ...delivery, phone } })).errors).toEqual({
      'delivery.phone': [message],
    });
  });

  it.each(['12', '12a', '12/3', '12-14', '7 B'])('accepts house number %s', async (houseNumber) => {
    expect((await check(CreateOrderDto, { ...order, delivery: { ...delivery, houseNumber } })).errors).toBeUndefined();
  });

  it.each(['#12', '12;DROP', '-12'])('rejects house number %s', async (houseNumber) => {
    expect((await check(CreateOrderDto, { ...order, delivery: { ...delivery, houseNumber } })).errors).toHaveProperty(
      'delivery.houseNumber',
    );
  });

  it('enforces length limits', async () => {
    const { errors } = await check(CreateOrderDto, {
      ...order,
      delivery: { ...delivery, street: 'x'.repeat(201), instructions: 'x'.repeat(501), apartment: 'x'.repeat(21) },
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual(['delivery.apartment', 'delivery.instructions', 'delivery.street']);
  });

  it('requires both coordinates or neither, within range and as numbers', async () => {
    const only = await check(CreateOrderDto, { ...order, delivery: { ...delivery, latitude: 52.5 } });
    expect(only.errors).toEqual({ 'delivery.latitude': ['Set both latitude and longitude, or neither'] });

    const range = await check(CreateOrderDto, { ...order, delivery: { ...delivery, latitude: 91, longitude: 181 } });
    expect(range.errors).toEqual({
      'delivery.latitude': ['Latitude must be between -90 and 90'],
      'delivery.longitude': ['Longitude must be between -180 and 180'],
    });

    const strings = await check(CreateOrderDto, { ...order, delivery: { ...delivery, latitude: '52.5', longitude: '13.4' } });
    expect(strings.errors).toEqual({
      'delivery.latitude': ['Latitude must be a number'],
      'delivery.longitude': ['Longitude must be a number'],
    });
  });

  it('requires an idempotency key (UUID)', async () => {
    expect((await check(CreateOrderDto, { ...order, idempotencyKey: 'abc' })).errors).toEqual({
      idempotencyKey: ['idempotencyKey must be a UUID'],
    });
  });

  it('never accepts prices, totals or fees from the client', async () => {
    const { errors } = await check(CreateOrderDto, { ...order, total: '1.00', deliveryFee: '0' });
    expect(errors).toEqual({ total: ['property total should not exist'], deliveryFee: ['property deliveryFee should not exist'] });

    const itemPrice = await check(CreateOrderDto, { ...order, items: [{ productId: P1, quantity: 1, dailyRate: '1' }] });
    expect(itemPrice.errors).toEqual({ 'items.0.dailyRate': ['property dailyRate should not exist'] });
  });
});

describe('OrderCartDto', () => {
  const cart = { items: order.items, startDate: order.startDate, endDate: order.endDate };

  it('requires at least one item and limits the cart size', async () => {
    expect((await check(OrderCartDto, { ...cart, items: [] })).errors).toEqual({ items: ['Add at least one product'] });
    const many = Array.from({ length: 21 }, (_, i) => ({
      productId: `0193f6a0-1234-7abc-8def-${String(i).padStart(12, '0')}`,
      quantity: 1,
    }));
    expect((await check(OrderCartDto, { ...cart, items: many })).errors).toEqual({
      items: ['An order can contain at most 20 products'],
    });
  });

  it.each([
    [0, 'Quantity must be at least 1'],
    [-3, 'Quantity must be at least 1'],
    [1.5, 'Quantity must be a whole number'],
    [101, 'Quantity must be at most 100'],
  ])('rejects quantity %s', async (quantity, message) => {
    expect((await check(OrderCartDto, { ...cart, items: [{ productId: P1, quantity }] })).errors).toEqual({
      'items.0.quantity': [message],
    });
  });

  it('rejects the same product twice', async () => {
    const items = [
      { productId: P1, quantity: 1 },
      { productId: P1, quantity: 2 },
    ];
    expect((await check(OrderCartDto, { ...cart, items })).errors).toEqual({
      items: ['Each product can only appear once. Change its quantity instead.'],
    });
    const distinct = [
      { productId: P1, quantity: 1 },
      { productId: P2, quantity: 2 },
    ];
    expect((await check(OrderCartDto, { ...cart, items: distinct })).errors).toBeUndefined();
  });

  it('validates the dates', async () => {
    expect((await check(OrderCartDto, { ...cart, startDate: '2026-02-30' })).errors).toEqual({
      startDate: ['Enter a valid delivery date (YYYY-MM-DD)'],
    });
  });
});

describe('order status and list queries', () => {
  it('accepts only known statuses', async () => {
    expect((await check(UpdateOrderStatusDto, { status: 'SHIPPED' })).errors).toBeUndefined();
    expect((await check(UpdateOrderStatusDto, { status: 'LOST' })).errors).toEqual({ status: ['Invalid order status'] });
  });

  it('validates list filters', async () => {
    expect((await check(ListOrdersQueryDto, { status: 'PREPARING', sort: 'delivery_asc' }, 'query')).errors).toBeUndefined();
    expect((await check(ListOrdersQueryDto, { sort: 'price' }, 'query')).errors).toHaveProperty('sort');
  });
});
