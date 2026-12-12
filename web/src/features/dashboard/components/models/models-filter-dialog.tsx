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
import { Filter } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TIME_RANGE_PRESETS } from '@/features/dashboard/constants'
import { getDashboardRange } from '@/features/dashboard/lib/filters'
import type { DashboardFilters } from '@/features/dashboard/types'
import dayjs from '@/lib/dayjs'

function asDraft(filters: DashboardFilters) {
  return {
    start: dayjs.unix(filters.start_timestamp).format('YYYY-MM-DDTHH:mm'),
    end: dayjs.unix(filters.end_timestamp).format('YYYY-MM-DDTHH:mm'),
    username: filters.username ?? '',
  }
}

function preset(start: number, end: number) {
  return TIME_RANGE_PRESETS.find((item) => item.days * 86400 === end - start)
}

export function ModelsFilter({
  filters,
  onApply,
  title,
  byUsername,
}: {
  filters: DashboardFilters
  onApply: (filters: DashboardFilters) => void
  title: string
  byUsername: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(() => asDraft(filters))
  const start = dayjs(draft.start).unix()
  const end = dayjs(draft.end).unix()
  const applied = preset(filters.start_timestamp, filters.end_timestamp)
  const selected = preset(start, end)

  function apply(range: DashboardFilters) {
    onApply(range)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(asDraft(filters))
        setOpen(next)
      }}
      trigger={
        <Button variant='outline' size='sm' title={t('Filter')}>
          <Filter className='size-4' />
          {applied ? t(applied.label) : t('Custom Time Range')}
        </Button>
      }
      title={title}
      initialFocus={false}
      contentClassName='dashboard-filter max-h-[calc(100dvh-1.5rem)] rounded-2xl sm:max-w-md'
      bodyClassName='grid gap-4'
      footerClassName='grid grid-cols-2 gap-2 bg-transparent sm:flex sm:py-4'
      footer={
        <>
          <Button
            type='button'
            variant='outline'
            onClick={() => apply(getDashboardRange())}
          >
            {t('Reset')}
          </Button>
          <Button
            type='button'
            disabled={!(end > start)}
            onClick={() =>
              apply({
                start_timestamp: start,
                end_timestamp: end,
                username: byUsername
                  ? draft.username.trim() || undefined
                  : filters.username,
              })
            }
          >
            {t('Apply Filters')}
          </Button>
        </>
      }
    >
      <div className='col-span-full grid grid-cols-2 gap-2 sm:flex'>
        {TIME_RANGE_PRESETS.map((range) => (
          <Button
            key={range.days}
            type='button'
            variant={selected === range ? 'default' : 'outline'}
            aria-pressed={selected === range}
            className='h-9 flex-1'
            onClick={() =>
              setDraft({
                ...asDraft(getDashboardRange(range.days)),
                username: draft.username,
              })
            }
          >
            {t(range.label)}
          </Button>
        ))}
      </div>
      {(['start', 'end'] as const).map((key) => (
        <div key={key} className='grid min-w-0 gap-2'>
          <Label htmlFor={`range-${key}`}>
            {key === 'start' ? t('Start Time') : t('End Time')}
          </Label>
          <Input
            id={`range-${key}`}
            className='h-10 max-w-full dark:scheme-dark'
            type='datetime-local'
            value={draft[key]}
            aria-invalid={key === 'end' && !(end > start)}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        </div>
      ))}
      {byUsername && (
        <div className='col-span-full grid min-w-0 gap-2'>
          <Label htmlFor='dashboard-username'>{t('Username')}</Label>
          <Input
            id='dashboard-username'
            className='h-10'
            placeholder={t('All users')}
            value={draft.username}
            onChange={(e) => setDraft({ ...draft, username: e.target.value })}
          />
        </div>
      )}
    </Dialog>
  )
}
