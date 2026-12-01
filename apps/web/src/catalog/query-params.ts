import { PRODUCT_SORTS, type ProductQuery, type ProductSort, type ProductStatus } from './types'

const MONEY = /^\d{1,10}(\.\d{1,2})?$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SORT_VALUES = PRODUCT_SORTS.map((s) => s.value) as readonly string[]

/**
 * Reads product filters from the URL. Invalid values (e.g. from a hand-edited
 * link) are dropped instead of being sent to the API.
 */
export function parseProductQuery(
  params: URLSearchParams,
  options: { allowStatus?: boolean } = {},
): ProductQuery {
  const query: ProductQuery = {}

  const q = params.get('q')?.trim()
  if (q) query.q = q.slice(0, 100)

  const categoryId = params.get('categoryId')
  if (categoryId && UUID.test(categoryId)) query.categoryId = categoryId

  const minPrice = params.get('minPrice')
  if (minPrice && MONEY.test(minPrice)) query.minPrice = minPrice
  const maxPrice = params.get('maxPrice')
  if (maxPrice && MONEY.test(maxPrice)) query.maxPrice = maxPrice
  if (query.minPrice && query.maxPrice && Number(query.minPrice) > Number(query.maxPrice)) {
    delete query.maxPrice
  }

  const sort = params.get('sort')
  if (sort && SORT_VALUES.includes(sort)) query.sort = sort as ProductSort

  const page = Number(params.get('page'))
  if (Number.isInteger(page) && page > 1 && page <= 10_000) query.page = page

  if (options.allowStatus) {
    const status = params.get('status')
    if (status === 'ACTIVE' || status === 'INACTIVE') query.status = status as ProductStatus
  }

  return query
}

/** Returns new URL params with `changes` applied. Any filter change resets to page 1. */
export function updateQueryParams(
  current: URLSearchParams,
  changes: Record<string, string | number | undefined>,
): URLSearchParams {
  const next = new URLSearchParams(current)
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === '') next.delete(key)
    else next.set(key, String(value))
  }
  if (!('page' in changes)) next.delete('page')
  if (next.get('page') === '1') next.delete('page')
  return next
}

export function isValidMoneyInput(value: string): boolean {
  return value === '' || MONEY.test(value)
}
