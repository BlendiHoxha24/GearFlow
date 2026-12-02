/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** Map tiles for delivery maps, e.g. https://tile.openstreetmap.org/{z}/{x}/{y}.png */
  readonly VITE_MAP_TILE_URL?: string
  /** HTML attribution shown on the map (required by most tile providers). */
  readonly VITE_MAP_ATTRIBUTION?: string
  /** "latitude,longitude" where the delivery map starts, e.g. 52.52,13.405 */
  readonly VITE_MAP_DEFAULT_CENTER?: string
  readonly VITE_MAP_DEFAULT_ZOOM?: string
  /** Optional shared demo customer shown on the sign-in page (public demos only, never an admin). */
  readonly VITE_DEMO_EMAIL?: string
  readonly VITE_DEMO_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
