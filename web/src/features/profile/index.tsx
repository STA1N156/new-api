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
import { CalendarDays, Settings2, ShieldCheck, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Main } from '@/components/layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStatus } from '@/hooks/use-status'
import { useAuthStore } from '@/stores/auth-store'

import { CheckinCalendarCard } from './components/checkin-calendar-card'
import { LanguagePreferencesCard } from './components/language-preferences-card'
import { LoginSessionsCard } from './components/login-sessions-card'
import { PasskeyCard } from './components/passkey-card'
import { ProfileHeader } from './components/profile-header'
import {
  DeleteProfile,
  ProfileSecurityCard,
} from './components/profile-security-card'
import { ProfileSettingsCard } from './components/profile-settings-card'
import { SidebarModulesCard } from './components/sidebar-modules-card'
import { TwoFACard } from './components/two-fa-card'
import { useProfile } from './hooks'

export function Profile() {
  const { t } = useTranslation()
  const { profile, loading, refreshProfile } = useProfile()
  const { status } = useStatus()
  const permissions = useAuthStore((s) => s.auth.user?.permissions)

  const checkinEnabled = status?.checkin_enabled === true
  const turnstileEnabled = !!(
    status?.turnstile_check && status?.turnstile_site_key
  )
  const turnstileSiteKey = status?.turnstile_site_key || ''
  const canConfigureSidebar = permissions?.sidebar_settings !== false

  return (
    <Main>
      <div className='account-scroll min-h-0 flex-1 overflow-auto'>
        <div className='account-center'>
          <ProfileHeader profile={profile} loading={loading} />
          <Tabs defaultValue='profile' className='account-sections'>
            <div className='overflow-x-auto'>
              <TabsList aria-label={t('Profile')}>
                <TabsTrigger value='profile'>
                  <UserRound />
                  {t('Account details')}
                </TabsTrigger>
                <TabsTrigger value='security'>
                  <ShieldCheck />
                  {t('Security and login')}
                </TabsTrigger>
                <TabsTrigger value='preferences'>
                  <Settings2 />
                  {t('Preferences')}
                </TabsTrigger>
                {checkinEnabled && (
                  <TabsTrigger value='checkin'>
                    <CalendarDays />
                    {t('Daily Check-in')}
                  </TabsTrigger>
                )}
              </TabsList>
            </div>
            <TabsContent value='profile' className='account-info'>
              <section className='identity-details prism-panel'>
                <h2>{t('Profile')}</h2>
                <dl>
                  <div>
                    <dt>{t('Username')}</dt>
                    <dd>{profile?.username ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('Group')}</dt>
                    <dd>{profile?.group ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('Email')}</dt>
                    <dd>{profile?.email || t('Not bound')}</dd>
                  </div>
                </dl>
              </section>
              <ProfileSettingsCard
                profile={profile}
                loading={loading}
                onProfileUpdate={refreshProfile}
              />
            </TabsContent>
            <TabsContent value='security' className='space-y-4'>
              <ProfileSecurityCard profile={profile} loading={loading} />
              <div className='grid gap-4 lg:grid-cols-2'>
                <PasskeyCard loading={loading} />
                <TwoFACard loading={loading} />
              </div>
              <LoginSessionsCard />
              {profile && <DeleteProfile username={profile.username} />}
            </TabsContent>
            <TabsContent value='preferences' keepMounted className='space-y-4'>
              <LanguagePreferencesCard
                profile={profile}
                onProfileUpdate={refreshProfile}
              />
              {canConfigureSidebar && <SidebarModulesCard />}
            </TabsContent>
            {checkinEnabled && (
              <TabsContent value='checkin' className='mx-auto w-full max-w-2xl'>
                <CheckinCalendarCard
                  checkinEnabled={checkinEnabled}
                  turnstileEnabled={turnstileEnabled}
                  turnstileSiteKey={turnstileSiteKey}
                />
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>
    </Main>
  )
}
