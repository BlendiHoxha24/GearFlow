import { useEffect, useEffectEvent } from 'react'
import type { PaginationMeta } from '../catalog/types'

/**
 * Goes to the last page when the URL points past it, e.g. after deleting the only
 * item on the last page. Otherwise the list would claim to be empty.
 */
export function useClampedPage(meta: PaginationMeta | undefined, goToPage: (page: number) => void): void {
  const go = useEffectEvent(goToPage)
  const target = meta && meta.total > 0 && meta.page > meta.totalPages ? meta.totalPages : undefined
  useEffect(() => {
    if (target) go(target)
  }, [target])
}
