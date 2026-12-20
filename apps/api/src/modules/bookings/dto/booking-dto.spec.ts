import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { createValidationPipe } from '../../../common/pipes/validation.pipe.js';
import { CreateBookingDto, ListBookingsQueryDto, UpdateBookingDto } from './booking.dto.js';

const pipe = createValidationPipe();

async function errorsFor(
  metatype: ArgumentMetadata['metatype'],
  value: unknown,
  type: ArgumentMetadata['type'] = 'body',
): Promise<Record<string, string[]> | undefined> {
  try {
    await pipe.transform(value, { type, metatype });
    return undefined;
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { errors: Record<string, string[]> }).errors;
    }
    throw error;
  }
}

const valid = {
  productId: '0193f6a0-1234-7abc-8def-0123456789ab',
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  quantity: 2,
}

describe('CreateBookingDto', () => {
  it('accepts a valid booking request', async () => {
    expect(await errorsFor(CreateBookingDto, valid)).toBeUndefined();
  });

  it('requires product and dates', async () => {
    expect(await errorsFor(CreateBookingDto, {})).toEqual({
      productId: ['Product is required'],
      startDate: ['Start date is required'],
      endDate: ['End date is required'],
    });
  });

  it('rejects malformed dates and quantities', async () => {
    expect(
      await errorsFor(CreateBookingDto, {
        ...valid,
        startDate: '2026-02-30',
        endDate: '12/12/2026',
        quantity: 0,
      }),
    ).toEqual({
      startDate: ['Enter a valid start date (YYYY-MM-DD)'],
      endDate: ['Enter a valid end date (YYYY-MM-DD)'],
      quantity: ['Quantity must be at least 1'],
    });
    expect((await errorsFor(CreateBookingDto, { ...valid, quantity: 1.5 }))?.quantity).toEqual([
      'Quantity must be a whole number',
    ]);
  });

  it('never accepts client-supplied prices, status or user', async () => {
    const errors = await errorsFor(CreateBookingDto, {
      ...valid,
      totalAmount: '1.00',
      dailyRate: '0.01',
      status: 'CONFIRMED',
      userId: 'someone-else',
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual(['dailyRate', 'status', 'totalAmount', 'userId']);
  });
});

describe('UpdateBookingDto', () => {
  it('validates status values', async () => {
    expect(await errorsFor(UpdateBookingDto, { status: 'SHIPPED' })).toEqual({
      status: ['Invalid booking status'],
    });
    expect(await errorsFor(UpdateBookingDto, { status: 'CONFIRMED' })).toBeUndefined();
    expect(Object.keys((await errorsFor(UpdateBookingDto, { status: null })) ?? {})).toEqual(['status']);
  });
});

describe('ListBookingsQueryDto', () => {
  it('validates filters', async () => {
    expect(
      Object.keys((await errorsFor(ListBookingsQueryDto, { status: 'x', page: '0' }, 'query')) ?? {}).sort(),
    ).toEqual(['page', 'status']);
  });
});
