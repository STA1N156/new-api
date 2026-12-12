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
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getUserQuotaDataByUsers,
  getUserQuotaDates,
} from '@/features/dashboard/api'
import { metrics, type Metric } from '@/features/dashboard/constants'
import {
  calculateDashboardStats,
  displayValue,
} from '@/features/dashboard/lib/stats'
import type { DashboardFilters } from '@/features/dashboard/types'
import { useAuthStore } from '@/stores/auth-store'

import { UsageArea } from '../overview/usage-trend'
import { UsageMetrics } from '../usage-metrics'
import { UsageDetails } from './usage-details'

export default function UsageDashboard({
  filters,
  users,
  isAdmin,
}: {
  filters: DashboardFilters
  users: boolean
  isAdmin: boolean
}) {
  const { t } = useTranslation()
  const userId = useAuthStore((state) => state.auth.user?.id)
  const [metric, setMetric] = useState<Metric>('quota')
  const { start_timestamp: start, end_timestamp: end } = filters
  const params = users
    ? { start_timestamp: start, end_timestamp: end }
    : filters
  const query = useQuery({
    queryKey: [
      'dashboard',
      users ? 'user-quota' : 'model-usage',
      userId,
      isAdmin,
      params,
    ],
    queryFn: () =>
      users
        ? getUserQuotaDataByUsers(params)
        : getUserQuotaDates(params, isAdmin),
    enabled: !!userId,
    staleTime: 60_000,
    retry: false,
  })
  const rows = query.data?.data
  const dimension = users ? 'username' : 'model_name'
  const granularity = end - start <= 86400 ? 'hour' : 'day'
  const stats = useMemo(
    () =>
      calculateDashboardStats(rows ?? [], start, end, granularity, dimension),
    [rows, start, end, granularity, dimension]
  )
  const { totals, points, groups } = stats
  const leaders = useMemo(
    () => [...groups].sort((a, b) => b[1][metric] - a[1][metric]).slice(0, 5),
    [groups, metric]
  )
  const { color, label } = metrics[metric]

  if (query.isLoading) return <Skeleton className='h-96 rounded-2xl' />
  if (!rows?.length) {
    return (
      <div className='bg-card text-muted-foreground flex h-60 items-center justify-center gap-3 rounded-2xl border text-sm'>
        {query.isError ? (
          <>
            {t('Failed to load')}
            <Button
              variant='outline'
              size='sm'
              onClick={() => void query.refetch()}
            >
              {t('Retry')}
            </Button>
          </>
        ) : (
          t('No data')
        )}
      </div>
    )
  }
  return (
    <div className='space-y-3 sm:space-y-4'>
      <section className='bg-card overflow-hidden rounded-2xl border'>
        <UsageMetrics metric={metric} totals={totals} onChange={setMetric} />
        <div className='grid min-w-0 lg:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]'>
          <div className='min-w-0 p-3 pt-5 sm:p-6'>
            <div className='h-48 sm:h-64'>
              <UsageArea
                data={points}
                metric={metric}
                name={t(label)}
                color={color}
              />
            </div>
          </div>
          <div className='min-w-0 space-y-4 border-t p-4 sm:p-6 lg:border-t-0 lg:border-l'>
            <h3 className='text-sm font-semibold'>
              {users ? t('Top Users') : t('Top Models')}
            </h3>
            <ol className='space-y-3.5'>
              {leaders.map(([name, stats]) => (
                <li key={name}>
                  <div className='mb-1.5 flex justify-between gap-3 text-sm'>
                    <span className='truncate' title={name}>
                      {name || t('Unknown')}
                    </span>
                    <span className='shrink-0 font-medium tabular-nums'>
                      {displayValue(metric, stats[metric])}
                    </span>
                  </div>
                  <div className='bg-muted h-1.5 overflow-hidden rounded-full'>
                    <div
                      className='h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none'
                      style={{
                        backgroundColor: color,
                        width: `${(stats[metric] / Math.max(1, totals[metric])) * 100}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
      <UsageDetails
        stats={stats}
        users={users}
        isAdmin={isAdmin}
        minutes={Math.max(1, (end - start) / 60)}
      />
    </div>
  )
}
