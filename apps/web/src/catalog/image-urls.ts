/** Wikimedia's standard thumbnail widths (cached on their CDN). */
const WIKIMEDIA_WIDTHS = [250, 330, 500, 960, 1280]
const WIKIMEDIA_THUMB = /^(https:\/\/[a-z.]*wikimedia\.org\/.+\/thumb\/.+\/)(\d+)px-([^/]+)$/

/**
 * Responsive candidates for Wikimedia thumbnail URLs (used by the demo catalogue),
 * so a 350 px card doesn't download a 960 px photo. Other URLs are left as they are.
 */
export function responsiveSrcSet(url: string): string | undefined {
  const match = WIKIMEDIA_THUMB.exec(url)
  if (!match) return undefined
  const [, base, width, file] = match
  const widths = WIKIMEDIA_WIDTHS.filter((w) => w <= Number(width))
  if (widths.length < 2) return undefined
  return widths.map((w) => `${base}${w}px-${file} ${w}w`).join(', ')
}
