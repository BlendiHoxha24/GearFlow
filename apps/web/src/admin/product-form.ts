import type { Product, ProductInput, ProductStatus } from '../catalog/types'

/** Mirrors the API limits (CreateProductDto). */
export const MAX_PRICE = 100_000
export const MAX_QUANTITY = 10_000
const MONEY = /^\d{1,10}(\.\d{1,2})?$/
const SKU = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface ProductFormValues {
  name: string
  brand: string
  model: string
  sku: string
  slug: string
  categoryId: string
  dailyRate: string
  depositAmount: string
  quantity: string
  status: ProductStatus
  description: string
}

export type ProductFormField = keyof ProductFormValues
export type ProductFormErrors = Partial<Record<ProductFormField, string>>

export const emptyProductForm: ProductFormValues = {
  name: '',
  brand: '',
  model: '',
  sku: '',
  slug: '',
  categoryId: '',
  dailyRate: '',
  depositAmount: '0',
  quantity: '1',
  status: 'ACTIVE',
  description: '',
}

export function productToForm(product: Product): ProductFormValues {
  return {
    name: product.name,
    brand: product.brand ?? '',
    model: product.model ?? '',
    sku: product.sku ?? '',
    slug: product.slug,
    categoryId: product.category.id,
    dailyRate: product.dailyRate,
    depositAmount: product.depositAmount,
    quantity: String(product.quantity),
    status: product.status,
    description: product.description ?? '',
  }
}

/** Accepts "49,90" as well as "49.90". */
export const normalizeMoney = (value: string) => value.trim().replace(',', '.')

function validateMoney(value: string, label: string, allowZero: boolean): string | undefined {
  const amount = normalizeMoney(value)
  if (!amount) return allowZero ? undefined : `${label} is required`
  if (!MONEY.test(amount)) return `${label} must be a number with at most 2 decimals`
  const n = Number(amount)
  if (!allowZero && n <= 0) return `${label} must be greater than 0`
  if (n > MAX_PRICE) return `${label} must be at most ${MAX_PRICE.toLocaleString()}`
  return undefined
}

export function validateProductForm(values: ProductFormValues): ProductFormErrors {
  const errors: ProductFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Name is required'
  else if (name.length > 200) errors.name = 'Name must be at most 200 characters'

  if (values.brand.trim().length > 120) errors.brand = 'Brand must be at most 120 characters'
  if (values.model.trim().length > 120) errors.model = 'Model must be at most 120 characters'

  const sku = values.sku.trim()
  if (sku && (!SKU.test(sku) || sku.length > 64)) {
    errors.sku = 'Use up to 64 letters, numbers, dots, dashes or underscores'
  }

  const slug = values.slug.trim()
  if (slug && (!SLUG.test(slug) || slug.length > 140)) {
    errors.slug = 'Use lowercase letters, numbers and single hyphens'
  }

  if (!values.categoryId) errors.categoryId = 'Select a category'

  const rate = validateMoney(values.dailyRate, 'Daily rate', false)
  if (rate) errors.dailyRate = rate
  const deposit = validateMoney(values.depositAmount, 'Deposit', true)
  if (deposit) errors.depositAmount = deposit

  const quantity = Number(values.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    errors.quantity = `Quantity must be a whole number from 1 to ${MAX_QUANTITY.toLocaleString()}`
  }

  if (values.description.length > 10_000) {
    errors.description = 'Description must be at most 10,000 characters'
  }
  return errors
}

/** Builds the API payload. Empty optional fields become null so they are cleared. */
export function formToProductInput(values: ProductFormValues): ProductInput {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    name: values.name.trim(),
    brand: optional(values.brand),
    model: optional(values.model),
    sku: optional(values.sku),
    ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
    categoryId: values.categoryId,
    dailyRate: normalizeMoney(values.dailyRate),
    depositAmount: normalizeMoney(values.depositAmount) || '0',
    quantity: Number(values.quantity),
    status: values.status,
    description: optional(values.description),
  }
}
