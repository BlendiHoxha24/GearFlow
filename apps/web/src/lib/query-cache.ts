/**
 * Small in-memory cache for API responses that are the same for every visitor
 * (catalogue data). Used for stale-while-revalidate: a cached response is shown
 * at once while the same request runs again, and the fresh response replaces it.
 * Nothing here is ever shown without being re-fetched.
 */
const MAX_ENTRIES = 50
const entries = new Map<string, { data: unknown; storedAt: number }>()

export function readCache<T>(key: string, maxAgeMs: number): T | undefined {
  const entry = entries.get(key)
  if (!entry) return undefined
  if (Date.now() - entry.storedAt > maxAgeMs) {
    entries.delete(key)
    return undefined
  }
  return entry.data as T
}

export function writeCache(key: string, data: unknown): void {
  entries.delete(key)
  entries.set(key, { data, storedAt: Date.now() })
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value as string)
}

/** Forget everything, e.g. when the signed-in user changes (admins see more products). */
export function clearCache(): void {
  entries.clear()
}

/** How long catalogue responses may be shown while they are re-fetched. */
export const CATALOGUE_MAX_AGE_MS = 5 * 60_000
