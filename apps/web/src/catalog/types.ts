export type ProductStatus = 'ACTIVE' | 'INACTIVE'

export const PRODUCT_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A–Z' },
  { value: 'name_desc', label: 'Name: Z–A' },
  { value: 'oldest', label: 'Oldest first' },
] as const

export type ProductSort = (typeof PRODUCT_SORTS)[number]['value']

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  sortOrder: number
  /** Active products for visitors; all products for admins. */
  productCount: number
  createdAt: string
  updatedAt: string
}

export interface ProductImage {
  id: string
  url: string
  altText: string | null
  sortOrder: number
}

export interface Product {
  id: string
  name: string
  slug: string
  sku: string | null
  brand: string | null
  model: string | null
  description: string | null
  /** Decimal string, e.g. "49.90" */
  dailyRate: string
  depositAmount: string
  currency: string
  quantity: number
  status: ProductStatus
  category: { id: string; name: string; slug: string }
  images: ProductImage[]
  createdAt: string
  updatedAt: string
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface Paginated<T> {
  items: T[]
  meta: PaginationMeta
}

export interface ProductQuery {
  q?: string
  categoryId?: string
  status?: ProductStatus
  minPrice?: string
  maxPrice?: string
  sort?: ProductSort
  page?: number
  pageSize?: number
}

export interface ProductInput {
  name: string
  slug?: string
  sku?: string | null
  brand?: string | null
  model?: string | null
  description?: string | null
  categoryId: string
  dailyRate: string
  depositAmount?: string
  quantity?: number
  status?: ProductStatus
}

export interface CategoryInput {
  name: string
  slug?: string
  description?: string | null
  sortOrder?: number
}
