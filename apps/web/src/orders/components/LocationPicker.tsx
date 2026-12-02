import { lazy, Suspense, useState, type FormEvent } from 'react'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/States'
import { ApiError } from '../../lib/api'
import { reverseGeocode, searchAddress } from '../orders-api'
import type { GeocodeResult, LatLng } from '../types'

// Leaflet is only downloaded when the checkout is opened.
const DeliveryMap = lazy(() => import('./DeliveryMap'))

type Notice = { tone: 'error' | 'success'; message: string }

const describe = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/**
 * Optional map location for the delivery. Customers can search for an address
 * (explicit search only, never while typing), use their current location, or
 * click/drag the pin. The typed address always remains the source of truth, so
 * none of this is required.
 */
export function LocationPicker({
  pin,
  onPinChange,
  onAddressFound,
}: {
  pin: LatLng | null
  onPinChange: (pin: LatLng | null) => void
  /** Called with an address the customer chose, so the form can be filled in. */
  onAddressFound: (address: GeocodeResult['address']) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeocodeResult[]>()
  const [busy, setBusy] = useState<'search' | 'reverse' | 'locate'>()
  const [notice, setNotice] = useState<Notice>()
  const geolocationSupported = typeof navigator !== 'undefined' && 'geolocation' in navigator

  async function search(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    if (q.length < 3) {
      setNotice({ tone: 'error', message: 'Enter at least 3 characters to search.' })
      return
    }
    setBusy('search')
    setNotice(undefined)
    try {
      const { items } = await searchAddress(q)
      setResults(items)
      if (items.length === 0) setNotice({ tone: 'error', message: 'No matching address found. Try adding the city.' })
    } catch (error) {
      setResults(undefined)
      setNotice({ tone: 'error', message: describe(error, 'Address search failed. You can still place the pin by hand.') })
    } finally {
      setBusy(undefined)
    }
  }

  function choose(result: GeocodeResult) {
    onPinChange({ latitude: result.latitude, longitude: result.longitude })
    onAddressFound(result.address)
    setResults(undefined)
    setNotice({ tone: 'success', message: 'Pin placed and address filled in. Please check the details.' })
  }

  function locate() {
    if (!geolocationSupported) return
    setBusy('locate')
    setNotice(undefined)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setBusy(undefined)
        onPinChange({ latitude: position.coords.latitude, longitude: position.coords.longitude })
        setNotice({ tone: 'success', message: 'Pin placed at your current location. Drag it to adjust.' })
      },
      (error) => {
        setBusy(undefined)
        setNotice({
          tone: 'error',
          message:
            error.code === error.PERMISSION_DENIED
              ? 'Location access was not allowed. You can search for the address or place the pin by hand.'
              : 'Your location could not be determined. You can search for the address or place the pin by hand.',
        })
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    )
  }

  async function fillFromPin() {
    if (!pin) return
    setBusy('reverse')
    setNotice(undefined)
    try {
      const { result } = await reverseGeocode(pin.latitude, pin.longitude)
      if (!result) {
        setNotice({ tone: 'error', message: 'No address was found at the pin. Please type it in.' })
        return
      }
      onAddressFound(result.address)
      setNotice({ tone: 'success', message: 'Address filled in from the pin. Please check the details.' })
    } catch (error) {
      setNotice({ tone: 'error', message: describe(error, 'The address could not be looked up. Please type it in.') })
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={search} role="search" className="flex gap-2">
        <label htmlFor="address-search" className="sr-only">
          Search for an address
        </label>
        <input
          id="address-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={200}
          placeholder="Search an address, e.g. Unter den Linden 12, Berlin"
          className="h-11 min-w-0 flex-1 rounded-xl border border-navy-200 bg-white px-3.5 text-sm text-navy-900 outline-none placeholder:text-navy-300 hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100"
        />
        <Button type="submit" variant="secondary" loading={busy === 'search'} loadingText="Searching…">
          Search
        </Button>
      </form>

      {results && results.length > 0 && (
        <ul className="divide-y divide-navy-50 overflow-hidden rounded-xl border border-navy-100" aria-label="Address results">
          {results.map((result) => (
            <li key={`${result.latitude},${result.longitude}`}>
              <button
                type="button"
                onClick={() => choose(result)}
                className="w-full px-4 py-3 text-left text-sm text-navy-800 transition hover:bg-sand-50 focus-visible:bg-sand-50 focus-visible:outline-none"
              >
                {result.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {notice && <Alert tone={notice.tone}>{notice.message}</Alert>}

      <Suspense fallback={<Skeleton className="h-72 rounded-xl" />}>
        <DeliveryMap
          position={pin}
          onChange={(position) => {
            onPinChange(position)
            setNotice(undefined)
          }}
          label="Delivery location map. Click to place the pin, then drag it to adjust."
        />
      </Suspense>
      <p className="text-xs text-navy-500">Click the map to place the pin, then drag it to the exact spot.</p>

      <div className="flex flex-wrap gap-2">
        {geolocationSupported && (
          <Button type="button" variant="secondary" onClick={locate} loading={busy === 'locate'} loadingText="Locating…">
            Use my current location
          </Button>
        )}
        {pin && (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void fillFromPin()}
              loading={busy === 'reverse'}
              loadingText="Looking up…"
            >
              Fill address from pin
            </Button>
            <Button type="button" variant="ghost" onClick={() => onPinChange(null)}>
              Remove pin
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-navy-400">
        Address search by{' '}
        <a href="https://nominatim.org/" target="_blank" rel="noopener noreferrer" className="underline">
          Nominatim
        </a>{' '}
        using OpenStreetMap data. Your location is only used to place the pin and is stored only with your order.
      </p>
    </div>
  )
}
