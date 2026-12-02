import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  MAP_ATTRIBUTION,
  MAP_DEFAULT_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_PIN_ZOOM,
  MAP_TILE_URL,
} from '../map-config'
import type { LatLng } from '../types'

// A self-contained SVG pin, so no image files have to be bundled for Leaflet's default icon.
const pinIcon = L.divIcon({
  className: '',
  html: `<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true" style="filter: drop-shadow(0 2px 3px rgba(11,26,44,.35))">
      <path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1Z" fill="#0b1a2c" stroke="#fff" stroke-width="2"/>
      <circle cx="16" cy="16" r="5.5" fill="#4ade80"/>
    </svg>`,
  iconSize: [32, 42],
  iconAnchor: [16, 41],
})

const toLeaflet = (p: LatLng): L.LatLngExpression => [p.latitude, p.longitude]

/**
 * Leaflet map with one delivery pin.
 * - Editable: click the map to place the pin, drag it to adjust.
 * - Read-only: shows the pin (previews and the admin order view).
 * Scroll-wheel zoom is off so the page keeps scrolling normally.
 */
export function DeliveryMap({
  position,
  onChange,
  readOnly = false,
  label,
  className = 'h-72',
}: {
  position: LatLng | null
  onChange?: (position: LatLng) => void
  readOnly?: boolean
  /** Accessible name of the map region. */
  label: string
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  /** Where the map opens; later position changes move the pin instead. */
  const initialPosition = useRef(position)
  useLayoutEffect(() => {
    onChangeRef.current = onChange
  })

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return
    const map = L.map(containerRef.current, {
      center: toLeaflet(initialPosition.current ?? MAP_DEFAULT_CENTER),
      zoom: initialPosition.current ? MAP_PIN_ZOOM : MAP_DEFAULT_ZOOM,
      scrollWheelZoom: false,
      dragging: true,
    })
    L.tileLayer(MAP_TILE_URL, { attribution: MAP_ATTRIBUTION, maxZoom: 19 }).addTo(map)
    if (!readOnly) {
      map.on('click', (event: L.LeafletMouseEvent) =>
        onChangeRef.current?.({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
      )
    }
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
    // The map is created once; position changes are applied by the effect below.
  }, [readOnly])

  // Keep the pin in sync with `position`.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!position) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const latLng = toLeaflet(position)
    if (!markerRef.current) {
      const marker = L.marker(latLng, {
        icon: pinIcon,
        draggable: !readOnly,
        keyboard: false,
        title: 'Delivery location',
      }).addTo(map)
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng()
        onChangeRef.current?.({ latitude: lat, longitude: lng })
      })
      markerRef.current = marker
      map.setView(latLng, Math.max(map.getZoom(), MAP_PIN_ZOOM))
    } else {
      markerRef.current.setLatLng(latLng)
      if (!map.getBounds().pad(-0.1).contains(latLng)) map.panTo(latLng)
    }
  }, [position, readOnly])

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={label}
      className={`z-0 w-full overflow-hidden rounded-xl border border-navy-100 bg-sand-100 ${className}`}
    />
  )
}

export default DeliveryMap
