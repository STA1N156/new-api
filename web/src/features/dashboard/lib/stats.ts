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
import type { Metric } from '@/features/dashboard/constants'
import type { QuotaDataItem } from '@/features/dashboard/types'
import dayjs from '@/lib/dayjs'
import { formatCompactNumber, formatNumber, formatQuota } from '@/lib/format'
import { formatChartTime, type TimeGranularity } from '@/lib/time'

const emptyTotals = () => ({ quota: 0, count: 0, tokens: 0 })

export function calculateDashboardStats(
  data: QuotaDataItem[],
  start: number,
  end: number,
  granularity: TimeGranularity,
  dimension?: 'username' | 'model_name'
) {
  const totals = emptyTotals()
  const groups = new Map<string, typeof totals>()
  const createPoint = () => ({
    ...emptyTotals(),
    entries: new Map<string, typeof totals>(),
  })
  const buckets = new Map<number, ReturnType<typeof createPoint>>()
  const hourly = granularity === 'hour'
  const bucket = (ts: number) =>
    hourly
      ? Math.floor(ts / 3600) * 3600
      : dayjs.unix(ts).startOf(granularity).unix()

  // Fill gaps in normal ranges without expanding arbitrary custom date spans.
  const first = bucket(start)
  if (data.length && end - start <= 31 * 86400) {
    for (
      let time = first;
      time <= end;
      time = dayjs.unix(time).add(1, granularity).unix()
    ) {
      buckets.set(time, createPoint())
    }
  }
  for (const row of data) {
    const time = bucket(row.created_at)
    const point = buckets.get(time) ?? createPoint()
    const targets = [totals, point]
    if (dimension) {
      const name = row[dimension] || ''
      const group = groups.get(name) ?? emptyTotals()
      const entry = point.entries.get(name) ?? emptyTotals()
      groups.set(name, group)
      point.entries.set(name, entry)
      targets.push(group, entry)
    }
    for (const target of targets) {
      target.quota += Number(row.quota) || 0
      target.count += Number(row.count) || 0
      target.tokens += Number(row.token_used) || 0
    }
    buckets.set(time, point)
  }
  const points = [...buckets]
    .sort(([a], [b]) => a - b)
    .map(([ts, value]) => ({
      time:
        hourly && end - start < 86400
          ? dayjs.unix(ts).format('HH:mm')
          : formatChartTime(ts, granularity),
      ...value,
    }))
  return { totals, groups: [...groups], points }
}

export function displayValue(metric: Metric, value: number) {
  if (metric === 'quota') return formatQuota(value)
  return value >= 1000000 ? formatCompactNumber(value) : formatNumber(value)
}
