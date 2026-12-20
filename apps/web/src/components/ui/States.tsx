import type { ReactNode } from 'react'
import { Button } from './Button'

export function EmptyState({
  title,
  description,
  action,
  icon,
  pageTitle,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  /** Set when this is all the page shows, so the title becomes its main heading. */
  pageTitle?: boolean
}) {
  const Heading = pageTitle ? 'h1' : 'h2'
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-navy-200 bg-white/60 px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-sand-100 text-navy-400">
        {icon ?? (
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5m0 0 8-4.5M12 12v9" />
          </svg>
        )}
      </span>
      <Heading className="mt-4 font-semibold text-navy-900">{title}</Heading>
      {description && <p className="mt-1 max-w-sm text-sm text-navy-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  pageTitle,
}: {
  title?: string
  message: string
  onRetry?: () => void
  /** Set when this is all the page shows, so the title becomes its main heading. */
  pageTitle?: boolean
}) {
  const Heading = pageTitle ? 'h1' : 'h2'
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50/60 px-6 py-14 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-xl bg-red-100 text-red-600">
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-6" aria-hidden="true">
          <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
        </svg>
      </span>
      <Heading className="mt-4 font-semibold text-navy-900">{title}</Heading>
      <p className="mt-1 max-w-md text-sm text-navy-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-navy-900/[0.06] ${className}`} />
}
