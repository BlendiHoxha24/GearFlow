import type { DeliveryDetails } from './types'

/** Text fields of the delivery form (coordinates are set through the map). */
export type DeliveryField =
  | 'firstName'
  | 'lastName'
  | 'phone'
  | 'city'
  | 'street'
  | 'houseNumber'
  | 'apartment'
  | 'instructions'

export type DeliveryForm = Record<DeliveryField, string>

export type DeliveryErrors = Partial<Record<DeliveryField, string>>

export const EMPTY_DELIVERY_FORM: DeliveryForm = {
  firstName: '',
  lastName: '',
  phone: '',
  city: '',
  street: '',
  houseNumber: '',
  apartment: '',
  instructions: '',
}

// Same rules as the API (apps/api/src/modules/orders/dto/order.dto.ts).
const PHONE_PATTERN = /^\+?[0-9 ()./-]{6,32}$/
const HOUSE_NUMBER_PATTERN = /^[0-9A-Za-z][0-9A-Za-z /-]{0,19}$/

const LIMITS: Record<DeliveryField, number> = {
  firstName: 100,
  lastName: 100,
  phone: 32,
  city: 100,
  street: 200,
  houseNumber: 20,
  apartment: 20,
  instructions: 500,
}

const REQUIRED: Partial<Record<DeliveryField, string>> = {
  firstName: 'First name is required',
  lastName: 'Last name is required',
  phone: 'Phone number is required',
  city: 'City is required',
  street: 'Street is required',
  houseNumber: 'House number is required',
}

const LABELS: Record<DeliveryField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  phone: 'Phone number',
  city: 'City',
  street: 'Street',
  houseNumber: 'House number',
  apartment: 'Apartment',
  instructions: 'Delivery instructions',
}

/** Instant feedback for the checkout form. The server validates everything again. */
export function validateDelivery(form: DeliveryForm): DeliveryErrors {
  const errors: DeliveryErrors = {}
  for (const field of Object.keys(LIMITS) as DeliveryField[]) {
    const value = form[field].trim()
    const required = REQUIRED[field]
    if (!value) {
      if (required) errors[field] = required
      continue
    }
    if (value.length > LIMITS[field]) {
      errors[field] = `${LABELS[field]} must be at most ${LIMITS[field]} characters`
    }
  }

  const phone = form.phone.trim()
  if (phone && !errors.phone) {
    const digits = phone.replace(/\D/g, '').length
    if (!PHONE_PATTERN.test(phone)) errors.phone = 'Enter a valid phone number, e.g. +49 30 1234567'
    else if (digits < 6 || digits > 15) errors.phone = 'Enter a phone number with 6 to 15 digits'
  }
  const houseNumber = form.houseNumber.trim()
  if (houseNumber && !errors.houseNumber && !HOUSE_NUMBER_PATTERN.test(houseNumber)) {
    errors.houseNumber = 'Enter a valid house number, e.g. 12, 12a or 12/3'
  }
  return errors
}

/** Request payload: trimmed values, empty optional fields as null. */
export function toDeliveryDetails(
  form: DeliveryForm,
  pin: { latitude: number; longitude: number } | null,
): DeliveryDetails {
  const optional = (value: string) => value.trim() || null
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    phone: form.phone.trim(),
    city: form.city.trim(),
    street: form.street.trim(),
    houseNumber: form.houseNumber.trim(),
    apartment: optional(form.apartment),
    instructions: optional(form.instructions),
    // Six decimals is ~10 cm, the precision the server stores.
    latitude: pin ? Number(pin.latitude.toFixed(6)) : null,
    longitude: pin ? Number(pin.longitude.toFixed(6)) : null,
  }
}

/** "Unter den Linden 12, Apt 4B, Berlin" */
export function formatAddress(address: Pick<DeliveryDetails, 'street' | 'houseNumber' | 'apartment' | 'city'>): string {
  const line = `${address.street} ${address.houseNumber}`.trim()
  return [line, address.apartment ? `Apt ${address.apartment}` : null, address.city].filter(Boolean).join(', ')
}
