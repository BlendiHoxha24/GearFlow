import { STATUS_LABELS } from '../bookings/status'
import { monthLabel } from './range'
import type { DashboardBookings, DashboardRevenue } from './types'

export interface RevenuePoint {
  month: string
  label: string
  revenue: number
  /** Exact decimal string from the API (used for display). */
  revenueText: string
  payments: number
}

/** API months → chart points; labels gain a year suffix when the series spans years. */
export function toRevenuePoints(data: DashboardRevenue): RevenuePoint[] {
  const years = new Set(data.months.map((m) => m.month.slice(0, 4)))
  return data.months.map((m) => ({
    month: m.month,
    label: monthLabel(m.month, years.size > 1),
    revenue: Number(m.revenue),
    revenueText: m.revenue,
    payments: m.payments,
  }))
}

export interface StatusRow {
  status: string
  label: string
  count: number
  share: number
}

export function toStatusRows(data: DashboardBookings): StatusRow[] {
  return data.byStatus.map((s) => ({
    status: s.status,
    label: STATUS_LABELS[s.status],
    count: s.count,
    share: data.total > 0 ? s.count / data.total : 0,
  }))
}
