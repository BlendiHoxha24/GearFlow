import { useState } from 'react'
import { assetUrl } from '../../lib/api'
import { responsiveSrcSet } from '../image-urls'
import type { ProductImage as ProductImageData } from '../types'

/** Product photo with a neutral placeholder when there is no image (or it fails to load). */
export function ProductImage({
  image,
  alt,
  className = '',
  sizes = '160px',
  priority = false,
}: {
  image?: ProductImageData
  alt: string
  className?: string
  /** Rendered width, so the browser picks the right candidate. Small thumbnail by default. */
  sizes?: string
  /** For images visible without scrolling: load at once, with high priority. */
  priority?: boolean
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  const url = image?.url

  if (!url || failedUrl === url) {
    return (
      <div
        role="img"
        aria-label={`${alt} (no photo)`}
        className={`flex items-center justify-center bg-gradient-to-br from-sand-100 to-sand-200 text-navy-300 ${className}`}
      >
        <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5m0 0 8-4.5M12 12v9" />
        </svg>
      </div>
    )
  }

  const src = assetUrl(url)
  const srcSet = responsiveSrcSet(src)
  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={image?.altText || alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      onError={() => setFailedUrl(url)}
      className={`bg-sand-100 object-cover ${className}`}
    />
  )
}
