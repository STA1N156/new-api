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
import { useTranslation } from 'react-i18next'

import { metrics, type Metric } from '@/features/dashboard/constants'
import { displayValue } from '@/features/dashboard/lib/stats'
import { formatNumber, formatQuota } from '@/lib/format'

export function UsageMetrics({
  metric,
  totals,
  onChange,
}: {
  metric: Metric
  totals: Record<Metric, number>
  onChange: (metric: Metric) => void
}) {
  const { t } = useTranslation()
  return (
    <div className='grid grid-cols-3 gap-1 border-b p-1.5 sm:gap-2 sm:p-2'>
      {(Object.keys(metrics) as Metric[]).map((key) => {
        const { label, icon: Icon, color } = metrics[key]
        return (
          <button
            key={key}
            type='button'
            aria-pressed={key === metric}
            onClick={() => onChange(key)}
            className='usage-metric'
            style={{ '--metric-ink': color } as React.CSSProperties}
          >
            <span className='flex items-center gap-1.5'>
              <Icon size={16} />
              {t(label)}
            </span>
            <strong
              title={
                key === 'quota'
                  ? formatQuota(totals[key])
                  : formatNumber(totals[key])
              }
            >
              {displayValue(key, totals[key])}
            </strong>
          </button>
        )
      })}
    </div>
  )
}
