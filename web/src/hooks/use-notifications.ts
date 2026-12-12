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
import { useState } from 'react'

import { useStatus } from '@/hooks/use-status'
import { getNotice } from '@/lib/api'

export function useNotifications() {
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'notice' | 'announcements'>(
    'notice'
  )
  const { data, isLoading } = useQuery({
    queryKey: ['notice'],
    queryFn: getNotice,
    staleTime: 5 * 60_000,
  })
  const { status, loading } = useStatus()
  const announcements = status?.announcements
  return {
    notice:
      data?.success && typeof data.data === 'string' ? data.data.trim() : '',
    announcements:
      status?.announcements_enabled && Array.isArray(announcements)
        ? announcements.slice(0, 20)
        : [],
    loading: isLoading || loading,
    popoverOpen,
    setPopoverOpen,
    activeTab,
    setActiveTab,
  }
}
