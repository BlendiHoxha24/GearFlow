import { useCallback, useEffect, useState } from 'react'
import { fetchHealth, type HealthReport } from '../lib/api'

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; report: HealthReport; checkedAt: Date }
  | { kind: 'error'; message: string; checkedAt: Date }

// Each check wakes the database, so poll gently and only while the page is visible.
const REFRESH_MS = 60_000

/** Live status of the GearFlow API, read from GET /api/v1/health. */
export function SystemStatus() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const report = await fetchHealth(signal)
      setState({ kind: 'ready', report, checkedAt: new Date() })
    } catch (error) {
      if (signal?.aborted) return
      setState({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Request failed',
        checkedAt: new Date(),
      })
    }
  }, [])

  // Poll the API: first check right away, then every REFRESH_MS.
  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    const run = async () => {
      if (!document.hidden) await load(controller.signal)
      if (!controller.signal.aborted) {
        timer = window.setTimeout(run, REFRESH_MS)
      }
    }
    timer = window.setTimeout(run, 0)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [load])

  const api =
    state.kind === 'ready'
      ? { tone: 'up' as const, label: 'Operational' }
      : state.kind === 'error'
        ? { tone: 'down' as const, label: 'Unreachable' }
        : { tone: 'pending' as const, label: 'Checking…' }

  const db =
    state.kind === 'ready'
      ? state.report.checks.database.status === 'up'
        ? {
            tone: 'up' as const,
            label: `Connected · ${state.report.checks.database.latencyMs ?? 0} ms`,
          }
        : { tone: 'down' as const, label: 'Not connected' }
      : state.kind === 'error'
        ? { tone: 'down' as const, label: 'Unknown' }
        : { tone: 'pending' as const, label: 'Checking…' }

  const detail =
    state.kind === 'ready'
      ? state.report.checks.database.error
      : state.kind === 'error'
        ? import.meta.env.DEV
          ? `${state.message} Start the API with "npm run dev".`
          : state.message
        : undefined

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04),0_8px_24px_-12px_rgba(11,26,44,0.12)]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-navy-900">System status</p>
          <p className="mt-0.5 font-mono text-xs text-navy-400">
            GET /api/v1/health
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-navy-100 px-3 py-1.5 text-xs font-medium text-navy-600 transition hover:border-navy-200 hover:bg-sand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
        >
          Refresh
        </button>
      </div>

      <dl className="mt-5 divide-y divide-navy-50 border-t border-navy-50">
        <StatusRow name="API" tone={api.tone} label={api.label} />
        <StatusRow name="Database" tone={db.tone} label={db.label} />
      </dl>

      <div className="mt-4 flex items-start justify-between gap-4 text-xs text-navy-400">
        <p className="min-w-0 break-words">{detail ?? 'All checks passed.'}</p>
        {state.kind !== 'loading' && (
          <p className="shrink-0 tabular-nums">
            {state.checkedAt.toLocaleTimeString()}
          </p>
        )}
      </div>
    </div>
  )
}

const toneStyles = {
  up: { dot: 'bg-forest-500', ring: 'bg-forest-400/40', text: 'text-forest-700' },
  down: { dot: 'bg-red-500', ring: 'bg-red-400/30', text: 'text-red-700' },
  pending: { dot: 'bg-navy-300', ring: 'bg-navy-200/50', text: 'text-navy-500' },
}

function StatusRow({
  name,
  tone,
  label,
}: {
  name: string
  tone: keyof typeof toneStyles
  label: string
}) {
  const s = toneStyles[tone]
  return (
    <div className="flex items-center justify-between py-3">
      <dt className="text-sm text-navy-600">{name}</dt>
      <dd className={`flex items-center gap-2 text-sm font-medium ${s.text}`}>
        <span className="relative flex size-2">
          {tone === 'up' && (
            <span className={`absolute inline-flex size-full animate-ping motion-reduce:hidden rounded-full ${s.ring}`} />
          )}
          <span className={`relative inline-flex size-2 rounded-full ${s.dot}`} />
        </span>
        {label}
      </dd>
    </div>
  )
}
