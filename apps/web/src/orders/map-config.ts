import type { DeliveryDetails, LatLng } from './types'

/**
 * Map settings. OpenStreetMap's standard tiles are fine for light use with
 * attribution; for heavier traffic set VITE_MAP_TILE_URL to a tile provider
 * whose terms fit your usage.
 */
export const MAP_TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

export const MAP_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

function parseCenter(value: string | undefined): LatLng {
  const [lat, lng] = (value ?? '').split(',').map((part) => Number(part.trim()))
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { latitude: lat, longitude: lng }
    : { latitude: 51.1657, longitude: 10.4515 } // Central Europe
}

/** Where the map starts before a location is chosen. */
export const MAP_DEFAULT_CENTER = parseCenter(import.meta.env.VITE_MAP_DEFAULT_CENTER)
export const MAP_DEFAULT_ZOOM = Number(import.meta.env.VITE_MAP_DEFAULT_ZOOM) || 5
/** Zoom used once a pin is set (street level). */
export const MAP_PIN_ZOOM = 17

/** Opens the pin in OpenStreetMap. */
export function openStreetMapUrl({ latitude, longitude }: LatLng): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`
}

/** Searches OpenStreetMap for an address (when no pin was set). */
export function openStreetMapSearchUrl(address: Pick<DeliveryDetails, 'street' | 'houseNumber' | 'city'>): string {
  const query = `${address.street} ${address.houseNumber}, ${address.city}`
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`
}
