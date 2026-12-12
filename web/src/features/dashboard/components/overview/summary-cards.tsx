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
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, WalletCards } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { StaggerContainer, StaggerItem } from '@/components/page-transition'
import { IconBadge } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { getUserQuotaDates } from '@/features/dashboard/api'
import { useSummaryCardsConfig } from '@/features/dashboard/hooks/use-dashboard-config'
import { useStatus } from '@/hooks/use-status'
import { formatNumber, formatQuota } from '@/lib/format'
import { computeTimeRange } from '@/lib/time'
import { useAuthStore } from '@/stores/auth-store'

import { UsageTrend } from './usage-trend'

export function SummaryCards() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.auth.user)
  const { loading } = useStatus()

  const summaryTimeRange = useMemo(() => computeTimeRange(1), [])
  const remainQuota = Number(user?.quota ?? 0)
  const usedQuota = Number(user?.used_quota ?? 0)
  const requestCount = Number(user?.request_count ?? 0)

  const usageTrendQuery = useQuery({
    queryKey: [
      'dashboard',
      'overview',
      'summary-sparklines',
      summaryTimeRange.start_timestamp,
      summaryTimeRange.end_timestamp,
    ],
    queryFn: async () =>
      getUserQuotaDates({
        start_timestamp: summaryTimeRange.start_timestamp,
        end_timestamp: summaryTimeRange.end_timestamp,
        default_time: 'hour',
      }),
    staleTime: 60 * 1000,
  })

  const data = usageTrendQuery.data?.data
  const recentUsage =
    data?.reduce((sum, item) => sum + (Number(item.quota) || 0), 0) ?? 0
  const items = useSummaryCardsConfig({
    usedDisplay: formatQuota(usedQuota),
    requestCountDisplay: formatNumber(requestCount),
    todayUsageDisplay: usageTrendQuery.isError ? '—' : formatQuota(recentUsage),
  })
  const tones = ['chart-1', 'chart-2', 'chart-3'] as const

  return (
    <>
      <StaggerContainer className='overview-metrics'>
        <StaggerItem className='balance-panel'>
          <div className='flex items-center justify-between gap-1 text-sm font-medium'>
            <span className='flex items-center gap-2'>
              <IconBadge tone='neutral' size='stat' className='balance-symbol'>
                <WalletCards />
              </IconBadge>
              {t('Credit remaining')}
            </span>
            <Link
              to='/wallet'
              aria-label={t('Wallet')}
              title={t('Wallet')}
              className='balance-link'
            >
              <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
          <div key={remainQuota} className='metric-value'>
            {formatQuota(remainQuota)}
          </div>
        </StaggerItem>
        {items.map((item, index) => (
          <StaggerItem key={item.key} className='overview-stat prism-panel'>
            <div className='flex items-center gap-2 text-sm font-medium'>
              <IconBadge tone={tones[index]} size='stat'>
                <item.icon />
              </IconBadge>
              {item.title}
            </div>
            {loading ||
            (item.key === 'todayUsage' && usageTrendQuery.isPending) ? (
              <Skeleton className='h-7 w-2/3' />
            ) : (
              <div key={item.value} className='metric-value'>
                {item.value}
              </div>
            )}
          </StaggerItem>
        ))}
      </StaggerContainer>
      {data && data.length > 0 && (
        <UsageTrend data={data} end={summaryTimeRange.end_timestamp} />
      )}
    </>
  )
}
