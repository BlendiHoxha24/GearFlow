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
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
