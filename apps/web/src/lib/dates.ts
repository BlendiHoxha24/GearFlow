const longDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** "2026-12-10" → "Thu, 10 Dec 2026" (calendar date, no time zone shift). */
export function formatDay(date: string): string {
  return longDate.format(new Date(`${date}T00:00:00Z`))
}

/** "2026-12-10", "2026-12-12" → "10 Dec – 12 Dec 2026" */
export function formatDayRange(start: string, end: string): string {
  const year = end.slice(0, 4)
  const startLabel = shortDate.format(new Date(`${start}T00:00:00Z`))
  const endLabel = shortDate.format(new Date(`${end}T00:00:00Z`))
  return start === end ? `${startLabel} ${year}` : `${startLabel} – ${endLabel} ${year}`
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}
