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
import { flexRender, type Cell, type Table } from '@tanstack/react-table'
import { Database } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  dotColorMap,
  textColorMap,
  type StatusVariant,
} from '@/components/status-badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { getUserAvatarFallback, getUserAvatarStyle } from '@/lib/avatar'
import { formatTimestampToDate } from '@/lib/format'
import { cn } from '@/lib/utils'

import { LOG_TYPE_ENUM } from '../constants'
import type { UsageLog } from '../data/schema'
import { parseLogOther } from '../lib/format'
import {
  getLogTypeConfig,
  isDisplayableLogType,
  isTimingLogType,
} from '../lib/utils'
import type { LogCategory } from '../types'
import { LogTokensCell } from './log-tokens-cell'
import { TimingMetricsCell } from './timing-metrics-cell'
import { useUsageLogsContext } from './usage-logs-provider'

const logTypeRowTint: Record<number, string> = {
  [LOG_TYPE_ENUM.ERROR]:
    'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200/50 dark:border-rose-900/30',
  [LOG_TYPE_ENUM.REFUND]:
    'bg-blue-50/30 dark:bg-blue-950/15 border-blue-200/50 dark:border-blue-900/30',
}

interface UsageLogsMobileListProps<TData> {
  table: Table<TData>
  isLoading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  logCategory: LogCategory
}

function UsageLogsMobileSkeleton() {
  return (
    <div className='border-border/50 bg-card overflow-hidden rounded-lg border'>
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className='border-border/40 space-y-2.5 border-b p-3 last:border-b-0'
        >
          <div className='flex items-center justify-between gap-3'>
            <Skeleton className='h-5 w-40 rounded-md' />
            <Skeleton className='h-5 w-16 rounded-md' />
          </div>
          <div className='grid grid-cols-2 gap-x-4 gap-y-2'>
            {[1, 2, 3, 4, 5, 6].map((j) => (
              <div key={j} className='min-w-0 space-y-1'>
                <Skeleton className='h-3 w-10 rounded' />
                <Skeleton className='h-4 w-full rounded' />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function CompactCell<TData>({
  cell,
  fallback = '-',
  className,
  primaryOnly = false,
}: {
  cell?: Cell<TData, unknown>
  fallback?: string
  className?: string
  primaryOnly?: boolean
}) {
  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden leading-tight [&_button]:max-w-full [&_span]:max-w-full',
        primaryOnly &&
          '[&_.flex-col]:min-w-0 [&_.flex-col>*:not(:first-child)]:hidden',
        className
      )}
    >
      {cell ? (
        flexRender(cell.column.columnDef.cell, cell.getContext())
      ) : (
        <span className='text-muted-foreground/50'>{fallback}</span>
      )}
    </div>
  )
}

function SummaryField<TData>({
  label,
  cell,
  className,
  valueClassName,
  primaryOnly = false,
}: {
  label?: string
  cell?: Cell<TData, unknown>
  className?: string
  valueClassName?: string
  primaryOnly?: boolean
}) {
  if (!cell) return null

  return (
    <div
      className={cn('bg-muted/20 min-w-0 rounded-md px-2 py-1.5', className)}
    >
      {label != null && label !== '' && (
        <div className='text-muted-foreground mb-1 text-[11px] leading-none font-medium select-none'>
          {label}
        </div>
      )}
      <CompactCell
        cell={cell}
        primaryOnly={primaryOnly}
        className={valueClassName}
      />
    </div>
  )
}

function MobileLogTimeStatus({
  createdAt,
  type,
  action,
}: {
  createdAt: unknown
  type: unknown
  action?: ReactNode
}) {
  const { t } = useTranslation()
  const timestamp = typeof createdAt === 'number' ? createdAt : undefined
  const logType = typeof type === 'number' ? type : undefined
  const config = getLogTypeConfig(logType ?? LOG_TYPE_ENUM.UNKNOWN)
  const variant = config.color as StatusVariant

  return (
    <div className='flex items-center gap-2'>
      <div className='grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-start gap-3'>
        <div
          className={cn(
            'inline-flex items-center gap-1 text-xs leading-tight font-medium',
            textColorMap[variant]
          )}
        >
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              dotColorMap[variant]
            )}
            aria-hidden='true'
          />
          <span>{t(config.label)}</span>
        </div>
        <time className='text-muted-foreground text-right text-xs leading-tight tabular-nums'>
          {formatTimestampToDate(timestamp)}
        </time>
      </div>
      {action}
    </div>
  )
}

/** Mobile-only User block: own layout so avatar/name always line up on the same baseline. */
function MobileUserField({ log }: { log: UsageLog }) {
  const { sensitiveVisible, setSelectedUserId, setUserInfoDialogOpen } =
    useUsageLogsContext()

  if (!log.username) return null

  return (
    <button
      type='button'
      className='flex max-w-full min-w-0 items-center gap-1.5 rounded-md text-left'
      onClick={(e) => {
        e.stopPropagation()
        setSelectedUserId(log.user_id)
        setUserInfoDialogOpen(true)
      }}
    >
      <Avatar className='ring-border/60 size-6 shrink-0 ring-1'>
        <AvatarFallback
          className={cn(
            'text-[11px] font-semibold',
            !sensitiveVisible && 'bg-muted text-muted-foreground'
          )}
          style={
            sensitiveVisible ? getUserAvatarStyle(log.username) : undefined
          }
        >
          {sensitiveVisible ? getUserAvatarFallback(log.username) : '•'}
        </AvatarFallback>
      </Avatar>
      <span className='text-foreground min-w-0 truncate text-sm'>
        {sensitiveVisible ? log.username : '••••'}
      </span>
    </button>
  )
}

function MobileTimingField({ log }: { log: UsageLog }) {
  if (!isTimingLogType(log.type)) return null

  const other = parseLogOther(log.other)
  const useTime = log.use_time || 0
  return (
    <TimingMetricsCell
      modelName={log.model_name}
      useTimeSec={useTime}
      completionTokens={log.completion_tokens}
      frtMs={other?.frt}
      isStream={log.is_stream}
      indicator='dot'
      inline
      className='col-span-2 min-w-0'
    />
  )
}

function CommonLogsCard<TData>({
  cells,
}: {
  cells: Map<string, Cell<TData, unknown>>
}) {
  const { t } = useTranslation()

  const modelCell = cells.get('model_name')
  const quotaCell = cells.get('quota')
  const rowData = cells.get('created_at')?.row.original as UsageLog | undefined
  const hasUsage = rowData && isDisplayableLogType(rowData.type)
  const showUser = !!rowData?.username && cells.has('user')
  const showChannel = hasUsage && cells.has('channel')
  const showToken = hasUsage && !!rowData.token_name && cells.has('token_name')
  const showTiming =
    rowData &&
    isTimingLogType(rowData.type) &&
    (cells.has('use_time') || cells.has('is_stream'))
  const details = cells.has('content') ? (
    <CompactCell
      cell={cells.get('content')}
      className={cn(
        'ml-auto overflow-visible',
        hasUsage ? 'shrink-0' : 'w-full'
      )}
    />
  ) : null

  return (
    <div className='space-y-2.5 [--text-xs:0.8125rem]'>
      <MobileLogTimeStatus
        createdAt={rowData?.created_at}
        type={rowData?.type}
        action={
          hasUsage && !showUser && !showChannel && !showToken ? details : null
        }
      />
      {hasUsage && (modelCell || quotaCell) && (
        <div className='flex items-center justify-between gap-3'>
          {modelCell && <CompactCell cell={modelCell} className='flex-1' />}
          {quotaCell && (
            <CompactCell
              cell={quotaCell}
              className='ml-auto shrink-0 text-right'
            />
          )}
        </div>
      )}
      {hasUsage && (cells.has('prompt_tokens') || showTiming) && (
        <div className='border-border/60 space-y-3 border-y py-2.5'>
          {cells.has('prompt_tokens') && (
            <LogTokensCell log={rowData} showCosts />
          )}
          {showTiming && (
            <div className='grid auto-cols-fr grid-flow-col items-center gap-2'>
              {cells.has('use_time') && <MobileTimingField log={rowData} />}
              {cells.has('is_stream') && (
                <CompactCell
                  cell={cells.get('is_stream')}
                  className='text-right [&_.whitespace-nowrap]:whitespace-normal [&_span]:wrap-anywhere [&>div]:flex-row [&>div]:flex-wrap [&>div]:items-center [&>div]:justify-end [&>div]:gap-1.5'
                />
              )}
            </div>
          )}
        </div>
      )}
      {(showUser || showChannel) && (
        <div className='flex min-w-0 items-center gap-3'>
          <div
            className={cn(
              'grid min-w-0 flex-1 items-start gap-x-4 gap-y-2.5',
              showUser && showChannel ? 'grid-cols-2' : 'grid-cols-1'
            )}
          >
            {showUser && rowData && (
              <div className='flex min-w-0 items-center gap-2'>
                <span className='text-muted-foreground shrink-0 text-xs'>
                  {t('User')}
                </span>
                <MobileUserField log={rowData} />
              </div>
            )}
            {showChannel && (
              <SummaryField
                label={t('Channel')}
                cell={cells.get('channel')}
                className='flex items-center gap-2 bg-transparent p-0 [&>div:first-child]:mb-0 [&>div:first-child]:shrink-0'
                valueClassName='[&_.flex-col]:max-w-none'
              />
            )}
          </div>
          {hasUsage && !showToken && details}
        </div>
      )}
      {(showToken || (!hasUsage && details)) && (
        <div className='flex min-w-0 items-start justify-between gap-3'>
          {showToken && (
            <div className='flex min-w-0 flex-1 items-start gap-2 pt-1'>
              <span className='text-muted-foreground shrink-0 pt-1 text-xs'>
                {t('Token')}
              </span>
              <CompactCell cell={cells.get('token_name')} className='flex-1' />
            </div>
          )}
          {details}
        </div>
      )}
    </div>
  )
}

function TaskLogsCard<TData>({
  cells,
}: {
  cells: Map<string, Cell<TData, unknown>>
}) {
  const { t } = useTranslation()

  const taskIdCell = cells.get('task_id')
  const statusCell = cells.get('status')
  const submitTimeCell = cells.get('submit_time')

  return (
    <div className='space-y-2.5'>
      <div className='flex min-w-0 items-start justify-between gap-3'>
        <CompactCell cell={taskIdCell} className='flex-1' />
        <CompactCell cell={statusCell} className='shrink-0 text-right' />
      </div>

      <div className='grid grid-cols-2 gap-1.5'>
        <SummaryField label={t('Submit Time')} cell={submitTimeCell} />
        <SummaryField label={t('User')} cell={cells.get('user')} primaryOnly />
        <SummaryField
          label={t('Result')}
          cell={cells.get('fail_reason')}
          className='col-span-2 bg-transparent px-0 py-0'
        />
      </div>
    </div>
  )
}

function DrawingLogsCard<TData>({
  cells,
}: {
  cells: Map<string, Cell<TData, unknown>>
}) {
  const { t } = useTranslation()

  const actionCell = cells.get('action')
  const codeCell = cells.get('code')
  const submitTimeCell = cells.get('submit_time')

  return (
    <div className='space-y-2.5'>
      <div className='flex min-w-0 items-start justify-between gap-3'>
        <CompactCell cell={actionCell} className='flex-1' />
        <CompactCell cell={codeCell} className='shrink-0 text-right' />
      </div>

      <div className='grid grid-cols-2 gap-1.5'>
        <SummaryField label={t('Submit Time')} cell={submitTimeCell} />
        <SummaryField
          label={t('Channel')}
          cell={cells.get('channel')}
          primaryOnly
        />
        <SummaryField label={t('Task ID')} cell={cells.get('mj_id')} />
        <SummaryField
          label={t('Duration')}
          cell={cells.get('duration')}
          primaryOnly
        />
        <SummaryField label={t('Image')} cell={cells.get('image_url')} />
        <SummaryField
          label={t('Prompt')}
          cell={cells.get('prompt')}
          primaryOnly
        />
        <SummaryField
          label={t('Fail Reason')}
          cell={cells.get('fail_reason')}
          className='col-span-2 bg-transparent px-0 py-0'
        />
      </div>
    </div>
  )
}

export function UsageLogsMobileList<TData>({
  table,
  isLoading = false,
  emptyTitle,
  emptyDescription,
  logCategory,
}: UsageLogsMobileListProps<TData>) {
  const { t } = useTranslation()

  const resolvedEmptyTitle = emptyTitle ?? t('No Logs Found')
  const resolvedEmptyDescription =
    emptyDescription ??
    t('No usage logs available. Logs will appear here once API calls are made.')

  if (isLoading) {
    return <UsageLogsMobileSkeleton />
  }

  const rows = table.getRowModel().rows

  if (!rows || rows.length === 0) {
    return (
      <div className='rounded-lg border p-6'>
        <Empty className='border-none p-0'>
          <EmptyHeader>
            <EmptyMedia variant='icon'>
              <Database className='size-6' />
            </EmptyMedia>
            <EmptyTitle>{resolvedEmptyTitle}</EmptyTitle>
            <EmptyDescription>{resolvedEmptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div
      className={
        logCategory === 'common'
          ? 'usage-cards space-y-2.5'
          : 'border-border/50 bg-card overflow-hidden rounded-lg border'
      }
    >
      {rows.map((row) => {
        const cells = new Map(
          row.getVisibleCells().map((cell) => [cell.column.id, cell])
        )

        const logType = (row.original as Record<string, unknown>).type as
          | number
          | undefined
        const tintClass = logType != null ? (logTypeRowTint[logType] ?? '') : ''

        return (
          <div
            key={row.id}
            className={cn(
              logCategory === 'common'
                ? 'prism-panel border-border/70 bg-card rounded-xl border p-3.5 transition-colors'
                : 'border-border/40 border-b border-l-2 border-l-transparent p-3 transition-colors last:border-b-0',
              tintClass
            )}
          >
            {logCategory === 'common' && <CommonLogsCard cells={cells} />}
            {logCategory === 'task' && <TaskLogsCard cells={cells} />}
            {logCategory === 'drawing' && <DrawingLogsCard cells={cells} />}
          </div>
        )
      })}
    </div>
  )
}
