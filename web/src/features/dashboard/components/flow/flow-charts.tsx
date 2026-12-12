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
import { VChart } from '@visactor/react-vchart'
import type { EventParamsDefinition, IVChart } from '@visactor/vchart'
import { CircleAlert, Route } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { getFlowQuotaDates } from '@/features/dashboard/api'
import {
  buildDashboardFlowData,
  buildFlowSankeySpec,
  flowNodeFilterFromSankeyDatum,
  flowSankeyDatumValue,
  getFlowStages,
} from '@/features/dashboard/lib'
import {
  flowDisplayState,
  requireSuccessfulFlowRows,
} from '@/features/dashboard/lib/flow-selection'
import type {
  DashboardFilters,
  FlowLinkSelection,
  FlowMetric,
  FlowNodeFilter,
  FlowNodeKind,
  FlowRole,
} from '@/features/dashboard/types'
import { useMediaQuery } from '@/hooks/use-media-query'
import { formatQuota } from '@/lib/format'
import { ROLE } from '@/lib/roles'
import { useChartTheme } from '@/lib/use-chart-theme'
import { VCHART_OPTION } from '@/lib/vchart'
import { useAuthStore } from '@/stores/auth-store'

import { UsageMetrics } from '../usage-metrics'
import { FlowNodeFilterControl } from './flow-node-filter'

interface FlowChartsProps {
  filters: DashboardFilters
  // When false, sensitive node labels are masked in the rendered Sankey.
  sensitiveVisible?: boolean
}

const FLOW_METRIC_LABEL_KEYS: Record<FlowMetric, string> = {
  quota: 'Quota',
  tokens: 'Tokens',
  requests: 'Requests',
}

const FLOW_STAGE_LABEL_KEYS: Record<FlowNodeKind, string> = {
  user: 'User',
  node: 'Node',
  token: 'Token',
  group: 'Group',
  model: 'Model',
  channel: 'Channel',
}

const FLOW_OTHER_NODE_LABEL_KEYS: Record<FlowNodeKind, string> = {
  user: 'Other users',
  node: 'Other nodes',
  token: 'Other tokens',
  group: 'Other groups',
  model: 'Other models',
  channel: 'Other channels',
}

type FlowChartPointerEvent = EventParamsDefinition['pointerdown']

function chartRecordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined
}

function looksLikeFlowDatum(value: unknown): boolean {
  const record = chartRecordValue(value)
  if (!record) return false
  return (
    (record.key !== undefined && record.kind !== undefined) ||
    (record.source !== undefined && record.target !== undefined)
  )
}

function chartGraphicDatum(value: unknown): unknown {
  const record = chartRecordValue(value)
  const context = chartRecordValue(record?.context)
  const data = context?.data
  if (Array.isArray(data)) return data[0]
  return data
}

function flowChartEventDatum(event: FlowChartPointerEvent): unknown {
  const record = chartRecordValue(event)
  if (!record) return undefined

  if (record.datum !== undefined && record.datum !== null) return record.datum

  const itemRecord = chartRecordValue(record.item)
  if (itemRecord?.datum !== undefined && itemRecord.datum !== null) {
    return itemRecord.datum
  }

  const graphicDatum = chartGraphicDatum(record.item)
  if (graphicDatum !== undefined && graphicDatum !== null) return graphicDatum

  const itemData = itemRecord?.data
  if (Array.isArray(itemData)) return itemData[0]
  if (itemData !== undefined && itemData !== null) return itemData

  return looksLikeFlowDatum(record) ? record : undefined
}

function flowNodeFilterKey(filter: FlowNodeFilter): string {
  return `${filter.kind}\u0000${filter.id}`
}

function isSameFlowNodeFilter(
  a: FlowNodeFilter | undefined,
  b: FlowNodeFilter
): boolean {
  return Boolean(a && a.kind === b.kind && a.id === b.id)
}

function toggleSelectedNodeFilter(
  filters: FlowNodeFilter[],
  filter: FlowNodeFilter
): FlowNodeFilter[] {
  const key = flowNodeFilterKey(filter)
  const hasFilter = filters.some((item) => flowNodeFilterKey(item) === key)
  return hasFilter
    ? filters.filter((item) => flowNodeFilterKey(item) !== key)
    : [...filters, filter]
}

function formatFlowMetricNumber(value: number): string {
  return Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(
    value
  )
}

export function FlowCharts(props: FlowChartsProps) {
  const { t } = useTranslation()
  const { resolvedTheme, themeReady } = useChartTheme()
  const chartInstanceRef = useRef<IVChart | null>(null)
  const user = useAuthStore((state) => state.auth.user)
  const isRoot = Boolean(user?.role && user.role >= ROLE.SUPER_ADMIN)
  const isAdmin = Boolean(user?.role && user.role >= ROLE.ADMIN)
  let flowRole: FlowRole = 'user'
  if (isRoot) {
    flowRole = 'root'
  } else if (isAdmin) {
    flowRole = 'admin'
  }
  const [metric, setMetric] = useState<FlowMetric>('quota')
  const [selectedNodes, setSelectedNodes] = useState<FlowNodeFilter[]>([])
  const [activeFlowNode, setActiveFlowNode] = useState<
    FlowNodeFilter | undefined
  >()
  const [activeFlowLink, setActiveFlowLink] = useState<
    FlowLinkSelection | undefined
  >()
  const compact = useMediaQuery('(max-width: 640px)')
  const [hiddenStages, setHiddenStages] = useState<FlowNodeKind[]>()

  const stages = useMemo(() => getFlowStages(flowRole), [flowRole])
  const visibleStages = useMemo(() => {
    if (hiddenStages) {
      return stages.filter((stage) => !hiddenStages.includes(stage))
    }
    if (compact && isAdmin) {
      return stages.filter(
        (stage) => stage === 'user' || stage === 'group' || stage === 'model'
      )
    }
    return stages
  }, [stages, hiddenStages, compact, isAdmin])
  function toggleStage(stage: FlowNodeKind) {
    const next = new Set(visibleStages)
    if (next.has(stage)) next.delete(stage)
    else next.add(stage)
    setHiddenStages(stages.filter((item) => !next.has(item)))
    setSelectedNodes((prev) => prev.filter((item) => item.kind !== stage))
    setActiveFlowNode(undefined)
    setActiveFlowLink(undefined)
  }

  const {
    data: flowRows,
    error: flowError,
    isError,
    isLoading,
  } = useQuery({
    queryKey: ['dashboard', 'flow', user?.id, props.filters, flowRole],
    queryFn: () => getFlowQuotaDates(props.filters, isAdmin),
    select: (res) =>
      requireSuccessfulFlowRows(res, t('Please try again later.')),
    staleTime: 60_000,
    enabled: !!user?.id,
    retry: false,
  })

  const maskSensitive = props.sensitiveVisible === false
  const flowData = useMemo(
    () =>
      buildDashboardFlowData(isLoading ? [] : (flowRows ?? []), metric, {
        role: flowRole,
        selectedNodes,
        activeNode: activeFlowNode,
        activeLink: activeFlowLink,
        visibleStages,
        topNodeLimit: 10,
        overflowMode: 'aggregate',
        maskSensitive,
        deletedTokenLabel: (tokenId) => t('Deleted ({{id}})', { id: tokenId }),
        otherNodeLabel: (kind) => t(FLOW_OTHER_NODE_LABEL_KEYS[kind]),
      }),
    [
      flowRole,
      flowRows,
      isLoading,
      metric,
      activeFlowNode,
      activeFlowLink,
      selectedNodes,
      visibleStages,
      maskSensitive,
      t,
    ]
  )
  const metricLabel = t(FLOW_METRIC_LABEL_KEYS[metric])
  const formatNodeMetricValue = useCallback(
    (value: number) =>
      metric === 'quota' ? formatQuota(value) : formatFlowMetricNumber(value),
    [metric]
  )
  // Clicking a node only drives the highlight: keep every node/link on screen
  // but emphasize the full paths through the clicked node and dim the rest.
  // Clicking the active node again, or clicking empty space, clears it.
  const handleChartPointerDown = useCallback((event: FlowChartPointerEvent) => {
    const datum = flowChartEventDatum(event)
    const filter = flowNodeFilterFromSankeyDatum(datum)
    if (filter) {
      setActiveFlowLink(undefined)
      setActiveFlowNode((prev) =>
        isSameFlowNodeFilter(prev, filter) ? undefined : filter
      )
      return
    }

    const source = flowSankeyDatumValue(datum, 'source')
    const target = flowSankeyDatumValue(datum, 'target')
    if (typeof source === 'string' && typeof target === 'string') {
      setActiveFlowNode(undefined)
      setActiveFlowLink((prev) =>
        prev && prev.source === source && prev.target === target
          ? undefined
          : { source, target }
      )
      return
    }

    setActiveFlowNode(undefined)
    setActiveFlowLink(undefined)
    chartInstanceRef.current?.clearState('selected')
    chartInstanceRef.current?.clearState('blur')
  }, [])
  const chartTitle = t('Flow')
  const flowSpec = useMemo(
    () =>
      buildFlowSankeySpec(
        flowData.flow,
        chartTitle,
        formatQuota,
        {
          quota: t('Quota'),
          tokens: t('Tokens'),
          requests: t('Requests'),
          share: t('Share'),
        },
        resolvedTheme === 'dark',
        compact
      ),
    [chartTitle, flowData.flow, t, resolvedTheme, compact]
  )
  const chartTheme = resolvedTheme === 'dark' ? 'dark' : 'light'
  const chartKey = [
    metric,
    flowRole,
    activeFlowNode ? flowNodeFilterKey(activeFlowNode) : '',
    activeFlowLink
      ? `${activeFlowLink.source}\u0000${activeFlowLink.target}`
      : '',
    selectedNodes.map(flowNodeFilterKey).join(','),
    visibleStages.join(','),
    maskSensitive ? 'masked' : 'plain',
    flowRows?.length ?? 0,
    resolvedTheme,
  ].join('-')
  const displayState = flowDisplayState({
    isLoading,
    isError,
    linkCount: flowData.flow.links.length,
    themeReady,
  })
  const flowErrorMessage =
    flowError instanceof Error
      ? flowError.message
      : t('Please try again later.')
  let chartContent = (
    <VChart
      key={`flow-${chartKey}`}
      spec={{
        ...flowSpec,
        theme: chartTheme,
        background: 'transparent',
      }}
      option={VCHART_OPTION}
      onReady={(instance: IVChart) => {
        chartInstanceRef.current = instance
      }}
      onPointerDown={handleChartPointerDown}
    />
  )
  if (displayState === 'loading') {
    chartContent = <Skeleton className='h-full w-full' />
  } else if (displayState === 'error') {
    chartContent = (
      <div className='flex h-full items-center justify-center p-4'>
        <Alert variant='destructive' className='max-w-md'>
          <CircleAlert />
          <AlertTitle>{t('Failed to load')}</AlertTitle>
          <AlertDescription>{flowErrorMessage}</AlertDescription>
        </Alert>
      </div>
    )
  } else if (displayState === 'empty') {
    chartContent = (
      <Empty className='h-full border-0 py-12'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <Route />
          </EmptyMedia>
          <EmptyTitle>{t('No flow data available')}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    )
  }

  const { quota, requests, tokens } = flowData.summary
  return (
    <section className='bg-card overflow-hidden rounded-2xl border'>
      <UsageMetrics
        metric={metric === 'requests' ? 'count' : metric}
        totals={{ quota, count: requests, tokens }}
        onChange={(next) => setMetric(next === 'count' ? 'requests' : next)}
      />
      <div className='flex flex-wrap items-center justify-between gap-2 border-b p-3 sm:px-5'>
        <div
          className='flex max-w-full flex-wrap items-center gap-1'
          role='group'
          aria-label={t('Show or hide flow columns')}
        >
          {stages.map((stage) => {
            const visible = visibleStages.includes(stage)
            return (
              <Button
                key={stage}
                type='button'
                variant='ghost'
                size='sm'
                className='text-muted-foreground h-8 px-2 aria-pressed:bg-primary/10 aria-pressed:text-foreground'
                aria-pressed={visible}
                disabled={visible && visibleStages.length <= 2}
                onClick={() => toggleStage(stage)}
              >
                {t(FLOW_STAGE_LABEL_KEYS[stage])}
              </Button>
            )
          })}
        </div>
        {maskSensitive ? (
          selectedNodes.length > 0 && (
            <Button
              variant='outline'
              size='sm'
              onClick={() => setSelectedNodes([])}
            >
              {t('Clear node filters')}
            </Button>
          )
        ) : (
          <FlowNodeFilterControl
            stages={visibleStages}
            stageLabels={FLOW_STAGE_LABEL_KEYS}
            metricLabel={metricLabel}
            formatMetricValue={formatNodeMetricValue}
            options={flowData.filterOptions.nodes}
            selectedNodes={selectedNodes}
            onToggleNode={(filter) =>
              setSelectedNodes((prev) => toggleSelectedNodeFilter(prev, filter))
            }
            onRemoveNode={(filter) =>
              setSelectedNodes((prev) =>
                prev.filter((item) => !isSameFlowNodeFilter(item, filter))
              )
            }
            onClearNodes={() => setSelectedNodes([])}
          />
        )}
      </div>
      <div className='overflow-x-auto'>
        <div
          className='h-[clamp(22rem,56dvh,36rem)] p-3 sm:p-5'
          style={
            displayState === 'chart' && visibleStages.length > 3
              ? { minWidth: visibleStages.length * 120 }
              : undefined
          }
        >
          {chartContent}
        </div>
      </div>
    </section>
  )
}
