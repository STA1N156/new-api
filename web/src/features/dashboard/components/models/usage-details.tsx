/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { lazy, Suspense, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { calculateDashboardStats } from '@/features/dashboard/lib/stats'
import { formatNumber, formatPercent, formatQuota } from '@/lib/format'

const PerformanceOverview = lazy(() =>
  import('./performance-overview').then((m) => ({
    default: m.PerformanceOverview,
  }))
)

type Stats = ReturnType<typeof calculateDashboardStats>
type View = 'usage' | 'trend' | 'rank' | 'performance'

export function UsageDetails({
  stats,
  users,
  isAdmin,
  minutes,
}: {
  stats: Stats
  users: boolean
  isAdmin: boolean
  minutes: number
}) {
  const { t } = useTranslation()
  const [view, setView] = useState<View>(users ? 'rank' : 'usage')
  const { groups, points, totals } = stats
  const metric = users || view === 'usage' ? 'quota' : 'count'
  const format = metric === 'quota' ? formatQuota : formatNumber
  const ranked = useMemo(
    () => [...groups].sort((a, b) => b[1][metric] - a[1][metric]),
    [groups, metric]
  )
  const chart = useMemo(() => {
    if (view === 'performance' || view === 'rank') return null
    const names = ranked.slice(0, 5).map(([name]) => name)
    const series = names.map((key) => ({
      key: `group:${key}`,
      name: key || t('Unknown'),
    }))
    if (ranked.length > names.length) {
      series.push({ key: 'others', name: t('Other') })
    }
    const data = points.map((point) => {
      const values = names.map((name) => point.entries.get(name)?.[metric] ?? 0)
      if (series.length > names.length) {
        values.push(point[metric] - values.reduce((sum, n) => sum + n, 0))
      }
      return { time: point.time, values }
    })
    return { series, data }
  }, [view, ranked, points, metric, t])

  return (
    <section className='bg-card overflow-hidden rounded-2xl border'>
      <div className='flex flex-wrap items-center justify-between gap-3 border-b px-3 py-3 sm:px-5'>
        <Tabs
          value={view}
          onValueChange={(v) => setView(v as View)}
          className='min-w-0'
        >
          <TabsList className='max-w-full flex-wrap group-data-horizontal/tabs:h-auto'>
            {!users && (
              <TabsTrigger value='usage'>{t('Quota Distribution')}</TabsTrigger>
            )}
            <TabsTrigger value='trend'>
              {users ? t('User Consumption Trend') : t('Call Trend')}
            </TabsTrigger>
            <TabsTrigger value='rank'>
              {users ? t('User Consumption Ranking') : t('Call Count Ranking')}
            </TabsTrigger>
            {isAdmin && !users && (
              <TabsTrigger value='performance'>{t('Performance')}</TabsTrigger>
            )}
          </TabsList>
        </Tabs>
        <div className='text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm tabular-nums'>
          <span>
            {t('Average RPM')} {formatNumber(totals.count / minutes)}
          </span>
          <span>
            {t('Average TPM')} {formatNumber(totals.tokens / minutes)}
          </span>
        </div>
      </div>
      {view === 'rank' && (
        <ol className='max-h-96 divide-y overflow-auto px-4 sm:px-6'>
          {ranked.slice(0, 50).map(([name, values], index) => (
            <li
              key={name}
              className='flex items-center gap-3 py-3 text-sm tabular-nums'
            >
              <span className='text-muted-foreground w-5'>{index + 1}</span>
              <span className='flex-1 truncate' title={name}>
                {name || t('Unknown')}
              </span>
              <span>{format(values[metric])}</span>
              <span className='text-muted-foreground w-16 text-right'>
                {formatPercent(
                  (values[metric] * 100) / Math.max(1, totals[metric])
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {chart && (
        <div className='space-y-3 p-3 sm:p-5'>
          <div className='flex flex-wrap gap-x-4 gap-y-1.5'>
            {chart.series.map(({ key, name }, i) => (
              <span
                key={key}
                className='flex min-w-0 items-center gap-1.5 text-sm'
              >
                <span
                  className='size-2 shrink-0 rounded-full'
                  style={{ background: seriesColor(i) }}
                />
                <span className='truncate' title={name}>
                  {name}
                </span>
              </span>
            ))}
          </div>
          <div className='h-52 sm:h-64'>
            <ResponsiveContainer>
              <ComposedChart data={chart.data} margin={{ top: 8, right: 10 }}>
                <CartesianGrid
                  vertical={false}
                  stroke='var(--border)'
                  strokeDasharray='3 5'
                />
                <XAxis
                  dataKey='time'
                  axisLine={false}
                  tickLine={false}
                  tickMargin={9}
                  stroke='var(--muted-foreground)'
                  fontSize={11}
                  minTickGap={24}
                />
                <YAxis
                  width='auto'
                  allowDecimals={false}
                  tickFormatter={(v) => format(v)}
                  axisLine={false}
                  tickLine={false}
                  stroke='var(--muted-foreground)'
                  fontSize={11}
                  tickMargin={8}
                />
                <Tooltip
                  formatter={(value) => format(Number(value))}
                  cursor={{ fill: 'var(--muted)', opacity: 0.4 }}
                  contentStyle={{
                    background: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    fontSize: 13,
                    maxWidth: 'min(19rem,65vw)',
                    overflowWrap: 'anywhere',
                  }}
                />
                {chart.series.map(({ key, name }, i) => {
                  const common = {
                    dataKey: `values.${i}`,
                    name,
                    isAnimationActive: false,
                  }
                  return view === 'usage' ? (
                    <Bar
                      key={key}
                      {...common}
                      fill={seriesColor(i)}
                      stackId='usage'
                      maxBarSize={42}
                    />
                  ) : (
                    <Line
                      key={key}
                      {...common}
                      stroke={seriesColor(i)}
                      type='monotone'
                      strokeWidth={2}
                      dot={points.length === 1}
                    />
                  )
                })}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      {isAdmin && !users && view === 'performance' && (
        <Suspense fallback={<Skeleton className='m-4 h-16' />}>
          <PerformanceOverview />
        </Suspense>
      )}
    </section>
  )
}

function seriesColor(index: number) {
  return index < 5 ? `var(--chart-${index + 1})` : 'var(--muted-foreground)'
}
