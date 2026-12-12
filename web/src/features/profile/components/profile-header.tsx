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
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, WalletCards } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { getUserAvatarFallback } from '@/lib/avatar'
import { formatCompactNumber, formatQuota } from '@/lib/format'
import { getRoleLabel } from '@/lib/roles'

import { getDisplayName } from '../lib'
import type { UserProfile } from '../types'

export function ProfileHeader({
  profile,
  loading,
}: {
  profile: UserProfile | null
  loading: boolean
}) {
  const { t } = useTranslation()
  if (loading) return <Skeleton className='h-44 w-full rounded-3xl' />
  if (!profile) return null
  const displayName = getDisplayName(profile)
  return (
    <section className='account-hero'>
      <div className='flex min-w-0 items-center gap-4'>
        <Avatar className='account-avatar'>
          <AvatarFallback>
            {getUserAvatarFallback(profile.username || displayName)}
          </AvatarFallback>
        </Avatar>
        <div className='min-w-0 space-y-2'>
          <h1 title={displayName}>{displayName}</h1>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-sm'>{getRoleLabel(profile.role)}</span>
            <StatusBadge
              label={`ID ${profile.id}`}
              variant='neutral'
              copyText={String(profile.id)}
            />
          </div>
        </div>
      </div>
      <dl>
        <div>
          <dt>
            <Link to='/wallet'>
              <WalletCards size={15} aria-hidden /> {t('Current Balance')}{' '}
              <ArrowUpRight size={15} />
            </Link>
          </dt>
          <dd>{formatQuota(profile.quota)}</dd>
        </div>
        <div>
          <dt>{t('Total Usage')}</dt>
          <dd>{formatQuota(profile.used_quota)}</dd>
        </div>
        <div>
          <dt>{t('API Requests')}</dt>
          <dd>{formatCompactNumber(profile.request_count)}</dd>
        </div>
      </dl>
    </section>
  )
}
