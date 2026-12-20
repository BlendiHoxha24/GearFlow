import { useState } from 'react'
import { Link } from 'react-router'
import type { Product } from '../../catalog/types'
import { Button } from '../../components/ui/Button'
import { addToCart, MAX_CART_ITEMS, MAX_ITEM_QUANTITY, setCartPeriod, useCart } from '../cart-store'

/** "Deliver to my door": adds the product to the delivery cart. */
export function AddToCart({
  product,
  period,
}: {
  product: Product
  /** Dates chosen on the product page; used when the cart has no dates yet. */
  period?: { startDate: string; endDate: string } | null
}) {
  const cart = useCart()
  const [quantity, setQuantity] = useState(1)
  const [message, setMessage] = useState<string>()
  const inCart = cart.items.find((item) => item.productId === product.id)
  const max = Math.min(product.quantity, MAX_ITEM_QUANTITY)

  if (product.status !== 'ACTIVE') return null

  function add() {
    const result = addToCart(
      {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images[0] ? { url: product.images[0].url, altText: product.images[0].altText } : null,
        stock: product.quantity,
      },
      quantity,
    )
    if (period && result !== 'full' && !cart.startDate && !cart.endDate) {
      setCartPeriod(period.startDate, period.endDate)
    }
    setMessage(
      result === 'full'
        ? `Your cart already holds ${MAX_CART_ITEMS} products. Check out or remove one first.`
        : result === 'updated'
          ? 'Quantity updated in your delivery cart.'
          : 'Added to your delivery cart.',
    )
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold text-navy-900">Home delivery</p>
        <p className="mt-0.5 text-sm text-navy-500">
          Rent several items for one period and have them delivered to your door.
        </p>
      </div>
      <div className="flex gap-2">
        <label htmlFor="cart-quantity" className="sr-only">
          Quantity for delivery
        </label>
        <select
          id="cart-quantity"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="h-11 rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900 outline-none focus:border-forest-500 focus:ring-4 focus:ring-forest-100"
        >
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <Button type="button" variant="secondary" className="flex-1" onClick={add}>
          {inCart ? 'Add more to delivery cart' : 'Add to delivery cart'}
        </Button>
      </div>
      {message && (
        <p role="status" className="text-sm text-forest-700">
          {message}{' '}
          <Link to="/cart" className="font-semibold underline underline-offset-2 hover:text-forest-600">
            View cart
          </Link>
        </p>
      )}
    </div>
  )
}
