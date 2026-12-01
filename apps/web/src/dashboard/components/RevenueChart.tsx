import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { formatCompactPrice, formatCount, formatPrice } from '../../lib/format'
import { chartTheme } from '../chart-theme'
import { toRevenuePoints, type RevenuePoint as Point } from '../chart-data'
import { monthLabel } from '../range'
import type { DashboardRevenue } from '../types'
import { DataTable } from './ChartCard'

function RevenueTooltip({ active, payload, currency }: TooltipContentProps<number, string> & { currency: string }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload as Point
  return (
    <div className="rounded-xl border border-navy-100 bg-white px-3 py-2 shadow-lg">
      <p className="text-sm font-semibold text-navy-900 tabular-nums">{formatPrice(point.revenueText, currency)}</p>
      <p className="text-xs text-navy-500">
        {point.label} · {formatCount(point.payments)} {point.payments === 1 ? 'payment' : 'payments'}
      </p>
    </div>
  )
}

/** Monthly revenue: one series, columns from a zero baseline, hover tooltip per month. */
export function RevenueChart({ data }: { data: DashboardRevenue }) {
  const points = toRevenuePoints(data)
  return (
    <div className="h-72 w-full" role="img" aria-label={`Monthly revenue, total ${formatPrice(data.total, data.currency)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={chartTheme.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: chartTheme.axis }}
            tick={{ fill: chartTheme.textSecondary, fontSize: 12 }}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: chartTheme.textSecondary, fontSize: 12 }}
            tickFormatter={(v: number) => formatCompactPrice(v, data.currency)}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: chartTheme.cursor }}
            content={(props) => <RevenueTooltip {...(props as TooltipContentProps<number, string>)} currency={data.currency} />}
          />
          <Bar
            dataKey="revenue"
            name="Revenue"
            fill={chartTheme.data}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            activeBar={{ fill: chartTheme.dataHover }}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function RevenueTable({ data }: { data: DashboardRevenue }) {
  return (
    <DataTable
      head={['Month', 'Revenue', 'Payments']}
      rows={toRevenuePoints(data).map((p) => [
        monthLabel(p.month, true),
        formatPrice(p.revenueText, data.currency),
        formatCount(p.payments),
      ])}
    />
  )
}
