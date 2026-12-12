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
import { Activity, Flame, Layers } from 'lucide-react'

export const metrics = {
  quota: { label: 'Consumption', icon: Flame, color: 'var(--chart-1)' },
  count: { label: 'Requests', icon: Activity, color: 'var(--chart-2)' },
  tokens: { label: 'Tokens', icon: Layers, color: 'var(--chart-3)' },
} as const
export type Metric = keyof typeof metrics

export const TIME_RANGE_PRESETS = [
  { label: 'Last 6 hours', days: 0.25 },
  { label: '1 Day', days: 1 },
  { label: '3 Days', days: 3 },
  { label: '7 Days', days: 7 },
] as const
