const currencyFormatters = new Map<string, Intl.NumberFormat>()

/** "89.90", "EUR" → "€89.90" (locale-aware). Amounts arrive as decimal strings. */
export function formatPrice(amount: string, currency = 'EUR'): string {
  let formatter = currencyFormatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    currencyFormatters.set(currency, formatter)
  }
  const value = Number(amount)
  return Number.isFinite(value) ? formatter.format(value) : amount
}

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

const compactFormatters = new Map<string, Intl.NumberFormat>()

/** Axis-friendly money: €0, €950, €1.2K, €12K, €1.5M */
export function formatCompactPrice(amount: number, currency = 'EUR'): string {
  let formatter = compactFormatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    })
    compactFormatters.set(currency, formatter)
  }
  return formatter.format(amount)
}

const integerFormatter = new Intl.NumberFormat()

export function formatCount(value: number): string {
  return integerFormatter.format(value)
}
