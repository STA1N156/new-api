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
import { useReducedMotion } from 'motion/react'
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { calculateDashboardStats } from '@/features/dashboard/lib/stats'
import type { QuotaDataItem } from '@/features/dashboard/types'
import { formatNumber, formatQuota } from '@/lib/format'

export function UsageTrend(props: { data: QuotaDataItem[]; end: number }) {
  const { t } = useTranslation()
  const [metric, setMetric] = useState('quota')
  const { points } = useMemo(
    () =>
      calculateDashboardStats(props.data, props.end - 86400, props.end, 'hour'),
    [props.data, props.end]
  )
  const isQuota = metric === 'quota'
  const title = isQuota ? t('Last 24h usage') : t('Requests (24h)')
  const color = isQuota ? 'var(--chart-1)' : 'var(--chart-2)'

  return (
    <section
      className='prism-panel bg-card min-w-0 rounded-2xl border p-4 sm:p-5'
      aria-label={title}
    >
      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-sm font-semibold sm:text-base'>{title}</h3>
        <Tabs value={metric} onValueChange={setMetric}>
          <TabsList aria-label={t('Usage at a glance')}>
            <TabsTrigger value='quota'>{t('Consumption')}</TabsTrigger>
            <TabsTrigger value='count'>{t('Requests')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className='h-44 sm:h-52'>
        <UsageArea
          data={points}
          metric={isQuota ? 'quota' : 'count'}
          name={isQuota ? t('Consumption') : t('Requests')}
          color={color}
        />
      </div>
    </section>
  )
}

export function UsageArea({
  data,
  metric,
  name,
  color,
}: {
  data: ReturnType<typeof calculateDashboardStats>['points']
  metric: 'quota' | 'count' | 'tokens'
  name: string
  color: string
}) {
  const reduced = useReducedMotion()
  const gradient = useId()
  const format = metric === 'quota' ? formatQuota : formatNumber
  return (
    <ResponsiveContainer>
      <AreaChart data={data} margin={{ left: 0, top: 8, bottom: 0, right: 12 }}>
        <defs>
          <linearGradient id={gradient} x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0%' stopColor={color} stopOpacity={0.3} />
            <stop offset='100%' stopColor={color} stopOpacity={0.015} />
          </linearGradient>
        </defs>
        <CartesianGrid
          vertical={false}
          stroke='var(--border)'
          strokeDasharray='3 5'
        />
        <XAxis
          dataKey='time'
          tickLine={false}
          axisLine={false}
          fontSize={11}
          stroke='var(--muted-foreground)'
          minTickGap={28}
          tickMargin={9}
        />
        <YAxis
          width='auto'
          tickFormatter={(v) => format(v)}
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          fontSize={11}
          stroke='var(--muted-foreground)'
          tickMargin={8}
        />
        <Tooltip
          formatter={(value) => format(Number(value))}
          contentStyle={{
            background: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            fontSize: 13,
          }}
        />
        <Area
          dataKey={metric}
          name={name}
          type='monotone'
          stroke={color}
          dot={data.length === 1}
          strokeWidth={2.5}
          fill={`url(#${gradient})`}
          isAnimationActive={!reduced}
          animationDuration={580}
          animationEasing='ease-out'
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
