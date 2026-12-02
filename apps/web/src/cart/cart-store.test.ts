import {
  addToCart,
  CART_STORAGE_KEY,
  cartCount,
  clearCart,
  getCart,
  MAX_CART_ITEMS,
  reloadCart,
  removeFromCart,
  setCartPeriod,
  setCartQuantity,
} from './cart-store'

const camera = { productId: 'p-camera', name: 'Canon EOS R5', slug: 'canon-eos-r5', image: null, stock: 3 }
const drone = { productId: 'p-drone', name: 'DJI Mini', slug: 'dji-mini', image: null, stock: 1 }

describe('delivery cart', () => {
  beforeEach(() => {
    localStorage.clear()
    clearCart()
  })

  it('adds products and merges repeated adds into one line', () => {
    expect(addToCart(camera, 1)).toBe('added')
    expect(addToCart(camera, 1)).toBe('updated')
    expect(addToCart(drone)).toBe('added')
    expect(getCart().items.map((i) => [i.productId, i.quantity])).toEqual([
      ['p-camera', 2],
      ['p-drone', 1],
    ])
    expect(cartCount(getCart())).toBe(3)
  })

  it('keeps quantities between 1 and the stock that exists', () => {
    addToCart(camera, 10)
    expect(getCart().items[0].quantity).toBe(3)
    setCartQuantity('p-camera', 0)
    expect(getCart().items[0].quantity).toBe(1)
    setCartQuantity('p-camera', -5)
    expect(getCart().items[0].quantity).toBe(1)
    setCartQuantity('p-camera', 2.7)
    expect(getCart().items[0].quantity).toBe(2)
  })

  it('removes products and stores the rental period', () => {
    addToCart(camera)
    addToCart(drone)
    removeFromCart('p-camera')
    setCartPeriod('2030-01-10', '2030-01-12')
    expect(getCart()).toMatchObject({ items: [{ productId: 'p-drone' }], startDate: '2030-01-10', endDate: '2030-01-12' })
  })

  it('persists across reloads and clears completely', () => {
    addToCart(camera, 2)
    setCartPeriod('2030-01-10', '2030-01-12')
    reloadCart()
    expect(getCart().items[0]).toMatchObject({ productId: 'p-camera', quantity: 2 })

    clearCart()
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull()
    expect(getCart().items).toEqual([])
  })

  it('stores no prices or personal details', () => {
    addToCart(camera, 1)
    const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}')
    expect(Object.keys(stored.items[0]).sort()).toEqual(['image', 'name', 'productId', 'quantity', 'slug', 'stock'])
  })

  it('ignores tampered or broken storage', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        items: [
          { productId: 'p-1', name: 'Ok', quantity: -4, stock: 2 },
          { productId: 'p-1', name: 'Duplicate', quantity: 1, stock: 2 },
          { productId: 42, name: 'Bad id', quantity: 1 },
          { name: 'No id' },
        ],
        startDate: 'tomorrow',
      }),
    )
    reloadCart()
    expect(getCart()).toEqual({
      items: [{ productId: 'p-1', name: 'Ok', slug: '', image: null, stock: 2, quantity: 1 }],
      startDate: '',
      endDate: '',
    })

    localStorage.setItem(CART_STORAGE_KEY, '{not json')
    reloadCart()
    expect(getCart().items).toEqual([])
  })

  it(`holds at most ${MAX_CART_ITEMS} different products`, () => {
    for (let i = 0; i < MAX_CART_ITEMS; i++) addToCart({ ...camera, productId: `p-${i}` })
    expect(addToCart({ ...camera, productId: 'one-too-many' })).toBe('full')
    expect(getCart().items).toHaveLength(MAX_CART_ITEMS)
  })
})
