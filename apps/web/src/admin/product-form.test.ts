import { emptyProductForm, formToProductInput, validateProductForm } from './product-form'

const valid = {
  ...emptyProductForm,
  name: 'Canon EOS R5',
  categoryId: '0193f6a0-1234-7abc-8def-0123456789ab',
  dailyRate: '89.90',
}

describe('validateProductForm', () => {
  it('accepts a valid product', () => {
    expect(validateProductForm(valid)).toEqual({})
  })

  it('requires name, category and daily rate', () => {
    expect(validateProductForm(emptyProductForm)).toEqual({
      name: 'Name is required',
      categoryId: 'Select a category',
      dailyRate: 'Daily rate is required',
    })
  })

  it.each([
    ['0', 'Daily rate must be greater than 0'],
    ['12.345', 'Daily rate must be a number with at most 2 decimals'],
    ['-4', 'Daily rate must be a number with at most 2 decimals'],
    ['100001', 'Daily rate must be at most 100,000'],
  ])('rejects daily rate %j', (dailyRate, message) => {
    expect(validateProductForm({ ...valid, dailyRate }).dailyRate).toBe(message.replace('100,000', (100_000).toLocaleString()))
  })

  it('accepts a comma as the decimal separator', () => {
    expect(validateProductForm({ ...valid, dailyRate: '49,90' })).toEqual({})
  })

  it('validates quantity, SKU and slug', () => {
    const errors = validateProductForm({ ...valid, quantity: '1.5', sku: 'has space', slug: 'Bad Slug' })
    expect(Object.keys(errors).sort()).toEqual(['quantity', 'sku', 'slug'])
  })
})

describe('formToProductInput', () => {
  it('trims values, normalises money and clears empty optional fields', () => {
    expect(
      formToProductInput({ ...valid, name: ' Canon EOS R5 ', dailyRate: '49,9', brand: '  ', depositAmount: '' }),
    ).toEqual({
      name: 'Canon EOS R5',
      brand: null,
      model: null,
      sku: null,
      categoryId: valid.categoryId,
      dailyRate: '49.9',
      depositAmount: '0',
      quantity: 1,
      status: 'ACTIVE',
      description: null,
    })
  })

  it('only sends a slug when one was entered', () => {
    expect(formToProductInput({ ...valid, slug: 'canon-r5' }).slug).toBe('canon-r5')
    expect('slug' in formToProductInput(valid)).toBe(false)
  })
})
