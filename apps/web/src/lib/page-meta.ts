import { useEffect } from 'react'

const SITE = 'GearFlow'
const DEFAULT_TITLE = 'GearFlow — Equipment rental, in flow'
const DEFAULT_DESCRIPTION =
  'Rent cameras, tools and event equipment with clear daily rates, live availability and home delivery.'

export interface PageMeta {
  /** Page name without the site name. Omit for the home page. */
  title?: string
  description?: string
  /** Only public pages may appear in search engines. Everything else is noindex. */
  index?: boolean
}

/** Route `handle` read by RootLayout. Pages without one set their own meta with usePageMeta. */
export interface RouteHandle {
  meta?: PageMeta
}

function setMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = content
}

function setCanonical(url: string | null): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!url) {
    link?.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.append(link)
  }
  link.href = url
}

/** Updates the document title, description, robots, canonical and Open Graph tags. */
export function applyPageMeta({ title, description = DEFAULT_DESCRIPTION, index = false }: PageMeta): void {
  const fullTitle = title ? `${title} · ${SITE}` : DEFAULT_TITLE
  // Filters and paging are views of the same page, so the query string is left out.
  const url = `${window.location.origin}${window.location.pathname}`
  document.title = fullTitle
  setMeta('name', 'description', description)
  setMeta('name', 'robots', index ? 'index, follow' : 'noindex')
  setMeta('property', 'og:title', fullTitle)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setCanonical(index ? url : null)
}

/** For pages whose title depends on loaded data. Their route must not have a `meta` handle. */
export function usePageMeta({ title, description, index }: PageMeta): void {
  useEffect(() => {
    applyPageMeta({ title, description, index })
  }, [title, description, index])
}
