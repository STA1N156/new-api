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
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { ModelsFilter } from './components/models/models-filter-dialog'
import { OverviewDashboard } from './components/overview/overview-dashboard'
import { getDashboardRange } from './lib/filters'
import {
  DASHBOARD_SECTION_IDS,
  type DashboardSectionId,
} from './section-registry'
import type { DashboardFilters } from './types'

const route = getRouteApi('/_authenticated/dashboard/$section')
const UsageDashboard = lazy(() => import('./components/models/model-dashboard'))
const FlowCharts = lazy(() =>
  import('./components/flow/flow-charts').then((m) => ({
    default: m.FlowCharts,
  }))
)

export function Dashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const section = route.useParams().section as DashboardSectionId
  const isAdmin = useAuthStore(
    (state) => (state.auth.user?.role ?? 0) >= ROLE.ADMIN
  )
  const [filters, setFilters] = useState<DashboardFilters>(() =>
    getDashboardRange()
  )
  const [sensitive, setSensitive] = useState(true)
  const overview = section === 'overview'
  const users = section === 'users' && isAdmin
  const flow = section === 'flow'
  const labels = {
    models: t('Models'),
    flow: t('Flow'),
    users: t('User Analytics'),
  }
  const filterTitles = {
    overview: '',
    models: t('Model Analytics Filters'),
    users: t('Filter'),
    flow: t('Flow Filters'),
  }
  const privacyLabel = sensitive
    ? t('Hide sensitive data')
    : t('Show sensitive data')

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>
        {overview ? t('Overview') : t('Dashboard')}
      </SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        {!overview && (
          <>
            {flow && (
              <Button
                size='icon'
                variant='ghost'
                className='size-8'
                title={privacyLabel}
                aria-label={privacyLabel}
                onClick={() => setSensitive(!sensitive)}
              >
                {sensitive ? <Eye /> : <EyeOff />}
              </Button>
            )}
            <ModelsFilter
              filters={filters}
              onApply={setFilters}
              byUsername={isAdmin && !users}
              title={filterTitles[section]}
            />
          </>
        )}
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        {overview ? (
          <OverviewDashboard />
        ) : (
          <div className='space-y-3 sm:space-y-4'>
            <Tabs
              value={section}
              onValueChange={(value) =>
                void navigate({
                  to: '/dashboard/$section',
                  params: { section: value as DashboardSectionId },
                })
              }
            >
              <TabsList>
                {DASHBOARD_SECTION_IDS.map(
                  (id) =>
                    id !== 'overview' &&
                    (isAdmin || id !== 'users') && (
                      <TabsTrigger key={id} value={id}>
                        {labels[id]}
                      </TabsTrigger>
                    )
                )}
              </TabsList>
            </Tabs>
            <Suspense fallback={<Skeleton className='h-96 rounded-2xl' />}>
              {flow ? (
                <FlowCharts filters={filters} sensitiveVisible={sensitive} />
              ) : (
                <UsageDashboard
                  key={section}
                  filters={filters}
                  users={users}
                  isAdmin={isAdmin}
                />
              )}
            </Suspense>
          </div>
        )}
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
