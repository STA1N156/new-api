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
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { useDashboardContentVisibility } from '../../hooks/use-status-data'
import { AnnouncementsPanel } from './announcements-panel'
import { ApiInfoPanel } from './api-info-panel'
import { FAQPanel } from './faq-panel'
import { PerformanceHealthPanel } from './performance-health-panel'
import { SummaryCards } from './summary-cards'
import { UptimePanel } from './uptime-panel'

export function OverviewDashboard() {
  const user = useAuthStore((state) => state.auth.user)
  const {
    apiInfo: showApiInfoPanel,
    announcements: showAnnouncementsPanel,
    faq: showFAQPanel,
    uptimeKuma: showUptimePanel,
  } = useDashboardContentVisibility()
  const isAdmin = Boolean(user?.role && user.role >= ROLE.ADMIN)
  const panels = [
    showApiInfoPanel && <ApiInfoPanel key='api' />,
    showAnnouncementsPanel && <AnnouncementsPanel key='news' />,
    showFAQPanel && <FAQPanel key='faq' />,
    showUptimePanel && <UptimePanel key='uptime' />,
  ]

  return (
    <div className='overview-page flex flex-col gap-4'>
      <SummaryCards />
      {isAdmin && <PerformanceHealthPanel />}
      <CardStaggerContainer className='overview-panels'>
        {panels.map(
          (panel) =>
            panel && (
              <CardStaggerItem key={panel.key} className='min-w-0'>
                {panel}
              </CardStaggerItem>
            )
        )}
      </CardStaggerContainer>
    </div>
  )
}
