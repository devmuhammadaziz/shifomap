'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type Point = { key: string; label: string; full: string; daromad: number }

function formatShortUzs(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}

function formatUzs(n: number) {
  return `${Math.round(n).toLocaleString('uz-UZ')} UZS`
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ value?: number; payload?: { full?: string } }>
}) {
  if (!active || !payload?.length) return null
  const row = payload[0]
  const amount = row?.value ?? 0
  const monthName = row?.payload?.full ?? ''
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-sm">
      <p className="text-xs font-medium text-zinc-900">{monthName}</p>
      <p className="mt-0.5 text-sm font-semibold text-[#1D4ED8]">{formatUzs(amount)}</p>
      <p className="mt-0.5 text-[11px] text-zinc-500">Shu davrda klinikaga tushgan pul</p>
    </div>
  )
}

export default function RevenueChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#F4F4F5" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#71717A' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatShortUzs}
          tick={{ fontSize: 10, fill: '#A1A1AA' }}
          axisLine={false}
          tickLine={false}
          width={48}
        />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(29,78,216,0.06)' }} />
        <Bar
          dataKey="daromad"
          name="Tushgan daromad"
          fill="#1D4ED8"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
