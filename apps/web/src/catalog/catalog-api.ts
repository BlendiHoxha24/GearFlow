import { apiRequest, toQueryString } from '../lib/api'
import type {
  Category,
  CategoryInput,
  Paginated,
  Product,
  ProductImage,
  ProductInput,
  ProductQuery,
} from './types'

const id = (value: string) => encodeURIComponent(value)

// ─── Products ───────────────────────────────────────────────

export function listProducts(query: ProductQuery, signal?: AbortSignal) {
  return apiRequest<Paginated<Product>>(`/products${toQueryString({ ...query })}`, { signal })
}

export function getProduct(productId: string, signal?: AbortSignal) {
  return apiRequest<Product>(`/products/${id(productId)}`, { signal })
}

export function createProduct(input: ProductInput) {
  return apiRequest<Product>('/products', { method: 'POST', body: { ...input } })
}

export function updateProduct(productId: string, input: Partial<ProductInput>) {
  return apiRequest<Product>(`/products/${id(productId)}`, { method: 'PATCH', body: { ...input } })
}

export function deleteProduct(productId: string) {
  return apiRequest<void>(`/products/${id(productId)}`, { method: 'DELETE' })
}

export function uploadProductImages(productId: string, files: File[]) {
  const form = new FormData()
  for (const file of files) form.append('images', file)
  return apiRequest<ProductImage[]>(`/products/${id(productId)}/images`, {
    method: 'POST',
    body: form,
  })
}

export function deleteProductImage(productId: string, imageId: string) {
  return apiRequest<ProductImage[]>(`/products/${id(productId)}/images/${id(imageId)}`, {
    method: 'DELETE',
  })
}

export function setPrimaryProductImage(productId: string, imageId: string) {
  return apiRequest<ProductImage[]>(
    `/products/${id(productId)}/images/${id(imageId)}/primary`,
    { method: 'POST' },
  )
}

// ─── Categories ─────────────────────────────────────────────

export function listCategories(signal?: AbortSignal) {
  return apiRequest<Category[]>('/categories', { signal })
}

export function createCategory(input: CategoryInput) {
  return apiRequest<Category>('/categories', { method: 'POST', body: { ...input } })
}

export function updateCategory(categoryId: string, input: Partial<CategoryInput>) {
  return apiRequest<Category>(`/categories/${id(categoryId)}`, {
    method: 'PATCH',
    body: { ...input },
  })
}

export function deleteCategory(categoryId: string) {
  return apiRequest<void>(`/categories/${id(categoryId)}`, { method: 'DELETE' })
}
