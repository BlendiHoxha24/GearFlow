import { useSyncExternalStore } from 'react'

/**
 * The delivery cart lives in localStorage so it survives reloads and is shared
 * between tabs. It holds product IDs, quantities and display snapshots only:
 * prices shown at checkout always come from the server, and no personal
 * details are stored here.
 */
export const CART_STORAGE_KEY = 'gearflow.cart.v1'
/** Same limits as the API. */
export const MAX_CART_ITEMS = 20
export const MAX_ITEM_QUANTITY = 100

export interface CartItem {
  productId: string
  quantity: number
  /** Snapshot for display while the server quote loads. */
  name: string
  slug: string
  image: { url: string; altText: string | null } | null
  /** Units of the product that exist (upper bound for the quantity picker). */
  stock: number
}

export interface Cart {
  items: CartItem[]
  /** Rental period (YYYY-MM-DD); delivery happens on the start date. */
  startDate: string
  endDate: string
}

const EMPTY: Cart = { items: [], startDate: '', endDate: '' }
const DATE = /^\d{4}-\d{2}-\d{2}$/

const listeners = new Set<() => void>()
let current: Cart = read()

function clampQuantity(quantity: number, stock: number): number {
  const max = Math.max(1, Math.min(stock || MAX_ITEM_QUANTITY, MAX_ITEM_QUANTITY))
  return Math.min(Math.max(1, Math.floor(quantity) || 1), max)
}

/** Parses stored data defensively: anything unexpected is dropped. */
function sanitize(value: unknown): Cart {
  if (!value || typeof value !== 'object') return EMPTY
  const raw = value as Partial<Cart>
  const seen = new Set<string>()
  const items: CartItem[] = []
  for (const item of Array.isArray(raw.items) ? raw.items : []) {
    if (!item || typeof item.productId !== 'string' || typeof item.name !== 'string' || seen.has(item.productId)) continue
    seen.add(item.productId)
    const stock = Number.isInteger(item.stock) && item.stock > 0 ? item.stock : MAX_ITEM_QUANTITY
    items.push({
      productId: item.productId,
      name: item.name,
      slug: typeof item.slug === 'string' ? item.slug : '',
      image:
        item.image && typeof item.image.url === 'string'
          ? { url: item.image.url, altText: typeof item.image.altText === 'string' ? item.image.altText : null }
          : null,
      stock,
      quantity: clampQuantity(Number(item.quantity), stock),
    })
    if (items.length >= MAX_CART_ITEMS) break
  }
  return {
    items,
    startDate: typeof raw.startDate === 'string' && DATE.test(raw.startDate) ? raw.startDate : '',
    endDate: typeof raw.endDate === 'string' && DATE.test(raw.endDate) ? raw.endDate : '',
  }
}

function read(): Cart {
  try {
    const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(CART_STORAGE_KEY)
    return stored ? sanitize(JSON.parse(stored)) : EMPTY
  } catch {
    return EMPTY
  }
}

function write(next: Cart): void {
  current = next
  try {
    if (next.items.length === 0 && !next.startDate && !next.endDate) localStorage.removeItem(CART_STORAGE_KEY)
    else localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked (private mode): the cart still works for this page.
  }
  listeners.forEach((listener) => listener())
}

// Keep tabs in sync.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== CART_STORAGE_KEY && event.key !== null) return
    current = read()
    listeners.forEach((listener) => listener())
  })
}

export function getCart(): Cart {
  return current
}

export function subscribeToCart(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export type AddResult = 'added' | 'updated' | 'full'

/** Adds a product, or increases its quantity if it's already in the cart. */
export function addToCart(item: Omit<CartItem, 'quantity'>, quantity = 1): AddResult {
  const existing = current.items.find((i) => i.productId === item.productId)
  if (existing) {
    write({
      ...current,
      items: current.items.map((i) =>
        i.productId === item.productId
          ? { ...i, ...item, quantity: clampQuantity(i.quantity + quantity, item.stock) }
          : i,
      ),
    })
    return 'updated'
  }
  if (current.items.length >= MAX_CART_ITEMS) return 'full'
  write({ ...current, items: [...current.items, { ...item, quantity: clampQuantity(quantity, item.stock) }] })
  return 'added'
}

export function setCartQuantity(productId: string, quantity: number): void {
  write({
    ...current,
    items: current.items.map((i) =>
      i.productId === productId ? { ...i, quantity: clampQuantity(quantity, i.stock) } : i,
    ),
  })
}

export function removeFromCart(productId: string): void {
  write({ ...current, items: current.items.filter((i) => i.productId !== productId) })
}

export function setCartPeriod(startDate: string, endDate: string): void {
  write({ ...current, startDate, endDate })
}

export function clearCart(): void {
  write(EMPTY)
}

/** Re-reads storage (tests, or after another tab changed it). */
export function reloadCart(): void {
  current = read()
  listeners.forEach((listener) => listener())
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribeToCart, getCart, () => EMPTY)
}

export function cartCount(cart: Cart): number {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0)
}
