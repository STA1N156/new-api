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
import { useQueryClient } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { RichContent } from '@/components/rich-content'
import { Button } from '@/components/ui/button'
import { useStatus } from '@/hooks/use-status'
import { DEFAULT_ANNOUNCEMENT_DELAY } from '@/lib/constants'
import { formatDateTimeObject } from '@/lib/time'
import { useAuthStore } from '@/stores/auth-store'
import { useNotificationStore } from '@/stores/notification-store'

type Announcement = {
  id?: number | string
  content: string
  publishDate: string
  confirmDelay?: number
  extra?: string
}

function AnnouncementDialog({
  item,
  onConfirm,
}: {
  item: Announcement
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const delay = item.confirmDelay ?? DEFAULT_ANNOUNCEMENT_DELAY
  const [seconds, setSeconds] = useState(delay)
  useEffect(() => {
    if (!delay) return
    let left = delay
    const timer = window.setInterval(() => {
      left -= 1
      setSeconds(left)
      if (!left) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [delay])

  return (
    <Dialog
      open
      disablePointerDismissal
      showCloseButton={false}
      title={
        <span className='flex items-center gap-2.5'>
          <Megaphone className='text-primary size-5' />
          {t('System Announcements')}
        </span>
      }
      description={formatDateTimeObject(new Date(item.publishDate))}
      contentClassName='rounded-2xl sm:max-w-lg'
      bodyClassName='space-y-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]'
      footer={
        <Button
          disabled={seconds > 0}
          onClick={onConfirm}
          className='min-w-32 tabular-nums'
        >
          {t('Got it')}
          {seconds > 0 && ` (${seconds}s)`}
        </Button>
      }
    >
      <RichContent breaks content={item.content} />
      {item.extra && (
        <RichContent
          breaks
          content={item.extra}
          className='text-muted-foreground border-t pt-3 text-sm'
        />
      )}
    </Dialog>
  )
}

export function AnnouncementPrompt() {
  const client = useQueryClient()
  const { status, isPlaceholderData } = useStatus({ refetchInterval: 60_000 })
  const viewer = useAuthStore((s) => String(s.auth.user?.id ?? 'guest'))
  const { acknowledged, acknowledge, legacyKeys } = useNotificationStore()
  const streamEnabled =
    status?.announcement_stream === true && !isPlaceholderData

  useEffect(() => {
    if (!streamEnabled || typeof EventSource === 'undefined') return
    const stream = new EventSource('/api/announcements/stream')
    const refresh = () => {
      void client.invalidateQueries({ queryKey: ['status'] })
    }
    const refreshPresets = () => {
      void client.invalidateQueries({ queryKey: ['prompt-presets'] })
    }
    stream.addEventListener('presets', refreshPresets)
    stream.addEventListener('message', refresh)
    stream.addEventListener('error', () => {
      stream.addEventListener('open', refresh, { once: true })
      stream.addEventListener('open', refreshPresets, { once: true })
    })
    return () => stream.close()
  }, [client, streamEnabled])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'notification-storage') {
        void useNotificationStore.persist.rehydrate()
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  if (
    isPlaceholderData ||
    !status?.announcements_enabled ||
    !Array.isArray(status.announcements)
  ) {
    return null
  }
  // The server sorts by publication time, newest first.
  const item = status.announcements[0] as Announcement | undefined
  if (!item || typeof item.content !== 'string' || !item.content.trim()) {
    return null
  }
  const time = Date.parse(item.publishDate)
  if (!Number.isFinite(time)) return null
  const key = String(item.id ?? item.content)
  const previous = acknowledged[viewer]
  if (
    previous &&
    (previous.time > time || (previous.time === time && previous.key === key))
  ) {
    return null
  }
  if (!previous && legacyKeys.includes(`id:${key}`)) return null

  return (
    <AnnouncementDialog
      key={[viewer, time, key, item.confirmDelay].join(':')}
      item={item}
      onConfirm={() => acknowledge(viewer, { key, time })}
    />
  )
}
