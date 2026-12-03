'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export type AnalyticsPoint = {
  key: string
  label: string
  full?: string
  value: number
}

function formatShort(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(Math.round(n))
}

function formatUzs(n: number) {
  return `${Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')} UZS`
}

function ChartTooltip({
  active,
  payload,
  valueLabel,
  money,
}: {
  active?: boolean
  payload?: Array<{ value?: number; payload?: { full?: string; label?: string } }>
  valueLabel: string
  money?: boolean
}) {
  if (!active || !payload?.length) return null
  const row = payload[0]
  const amount = row?.value ?? 0
  const title = row?.payload?.full || row?.payload?.label || ''
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <p className="text-xs font-medium text-slate-900">{title}</p>
      <p className="mt-0.5 text-sm font-semibold text-blue-700">
        {money ? formatUzs(amount) : amount}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">{valueLabel}</p>
    </div>
  )
}

export default function AnalyticsAreaChart({
  data,
  valueLabel,
  money = false,
}: {
  data: AnalyticsPoint[]
  valueLabel: string
  money?: boolean
}) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#94A3B8' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatShort}
          tick={{ fontSize: 11, fill: '#94A3B8' }}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <Tooltip
          content={<ChartTooltip valueLabel={valueLabel} money={money} />}
          contentStyle={{
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
            fontSize: '12px',
          }}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#1D4ED8"
          strokeWidth={2}
          fill="url(#analyticsFill)"
          dot={false}
          activeDot={{ r: 4, fill: '#1D4ED8' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
