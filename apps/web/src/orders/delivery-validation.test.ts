import { EMPTY_DELIVERY_FORM, formatAddress, toDeliveryDetails, validateDelivery, type DeliveryForm } from './delivery-validation'

const valid: DeliveryForm = {
  ...EMPTY_DELIVERY_FORM,
  firstName: 'Ada',
  lastName: 'Lovelace',
  phone: '+49 30 1234567',
  city: 'Berlin',
  street: 'Unter den Linden',
  houseNumber: '12a',
}

describe('delivery address validation', () => {
  it('accepts a complete address; apartment and instructions are optional', () => {
    expect(validateDelivery(valid)).toEqual({})
  })

  it('requires the mandatory fields (whitespace does not count)', () => {
    expect(validateDelivery({ ...EMPTY_DELIVERY_FORM, city: '   ' })).toEqual({
      firstName: 'First name is required',
      lastName: 'Last name is required',
      phone: 'Phone number is required',
      city: 'City is required',
      street: 'Street is required',
      houseNumber: 'House number is required',
    })
  })

  it.each([
    ['call me maybe', 'Enter a valid phone number, e.g. +49 30 1234567'],
    ['12-34', 'Enter a valid phone number, e.g. +49 30 1234567'],
    ['+12 3456 7890 1234 56', 'Enter a phone number with 6 to 15 digits'],
  ])('rejects phone %s', (phone, message) => {
    expect(validateDelivery({ ...valid, phone }).phone).toBe(message)
  })

  it.each(['12', '12a', '12/3', '12-14'])('accepts house number %s', (houseNumber) => {
    expect(validateDelivery({ ...valid, houseNumber }).houseNumber).toBeUndefined()
  })

  it('rejects odd house numbers and over-long text', () => {
    expect(validateDelivery({ ...valid, houseNumber: '#5' }).houseNumber).toMatch(/valid house number/)
    expect(validateDelivery({ ...valid, instructions: 'x'.repeat(501) }).instructions).toBe(
      'Delivery instructions must be at most 500 characters',
    )
  })
})

describe('delivery payload', () => {
  it('trims text, sends empty optional fields as null and no pin as null coordinates', () => {
    expect(toDeliveryDetails({ ...valid, firstName: '  Ada ', apartment: '  ', instructions: '' }, null)).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '+49 30 1234567',
      city: 'Berlin',
      street: 'Unter den Linden',
      houseNumber: '12a',
      apartment: null,
      instructions: null,
      latitude: null,
      longitude: null,
    })
  })

  it('rounds the pin to six decimals', () => {
    const details = toDeliveryDetails(valid, { latitude: 52.51703651234, longitude: 13.3888599 })
    expect([details.latitude, details.longitude]).toEqual([52.517037, 13.38886])
  })

  it('formats an address on one line', () => {
    expect(formatAddress({ street: 'Unter den Linden', houseNumber: '12a', apartment: '4B', city: 'Berlin' })).toBe(
      'Unter den Linden 12a, Apt 4B, Berlin',
    )
  })
})
