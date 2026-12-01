import { apiRequest, toQueryString } from '../lib/api'
import type { DashboardBookings, DashboardRevenue, DashboardSummary, DashboardTopProducts } from './types'

export interface RangeParams {
  from: string
  to: string
}

export function getDashboardSummary(range: RangeParams, signal?: AbortSignal) {
  return apiRequest<DashboardSummary>(`/dashboard/summary${toQueryString({ ...range })}`, { signal })
}

export function getDashboardRevenue(range: RangeParams, signal?: AbortSignal) {
  return apiRequest<DashboardRevenue>(`/dashboard/revenue${toQueryString({ ...range })}`, { signal })
}

export function getDashboardBookings(range: RangeParams & { page: number; pageSize: number }, signal?: AbortSignal) {
  return apiRequest<DashboardBookings>(`/dashboard/bookings${toQueryString({ ...range })}`, { signal })
}

export function getDashboardTopProducts(
  range: RangeParams & { page: number; pageSize: number },
  signal?: AbortSignal,
) {
  return apiRequest<DashboardTopProducts>(`/dashboard/top-products${toQueryString({ ...range })}`, { signal })
}
