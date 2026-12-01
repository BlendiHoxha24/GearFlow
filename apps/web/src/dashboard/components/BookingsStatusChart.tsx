import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { formatCount } from '../../lib/format'
import { toStatusRows, type StatusRow as Row } from '../chart-data'
import { chartTheme } from '../chart-theme'
import type { DashboardBookings } from '../types'
import { DataTable } from './ChartCard'

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 })

function StatusTooltip({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload as Row
  return (
    <div className="rounded-xl border border-navy-100 bg-white px-3 py-2 shadow-lg">
      <p className="text-sm font-semibold text-navy-900 tabular-nums">
        {formatCount(row.count)} <span className="font-normal text-navy-500">({percent.format(row.share)})</span>
      </p>
      <p className="text-xs text-navy-500">{row.label}</p>
    </div>
  )
}

/**
 * Bookings by status as horizontal bars in lifecycle order (one hue: the status
 * names carry identity, so no categorical or "status" colors are needed).
 */
export function BookingsStatusChart({ data }: { data: DashboardBookings }) {
  const rows = toStatusRows(data)
  return (
    <div className="h-64 w-full" role="img" aria-label={`Bookings by status, ${formatCount(data.total)} in total`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap="28%">
          <XAxis type="number" hide domain={[0, 'dataMax']} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={92}
            tickLine={false}
            axisLine={{ stroke: chartTheme.axis }}
            tick={{ fill: chartTheme.textPrimary, fontSize: 13 }}
          />
          <Tooltip cursor={{ fill: chartTheme.cursor }} content={(props) => <StatusTooltip {...(props as TooltipContentProps<number, string>)} />} />
          <Bar
            dataKey="count"
            name="Bookings"
            fill={chartTheme.data}
            radius={[0, 4, 4, 0]}
            maxBarSize={24}
            minPointSize={0}
            activeBar={{ fill: chartTheme.dataHover }}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="count"
              position="right"
              offset={8}
              fill={chartTheme.textPrimary}
              fontSize={13}
              formatter={(value) => formatCount(Number(value))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function BookingsStatusTable({ data }: { data: DashboardBookings }) {
  return (
    <DataTable
      head={['Status', 'Bookings', 'Share']}
      rows={toStatusRows(data).map((r) => [r.label, formatCount(r.count), percent.format(r.share)])}
    />
  )
}
