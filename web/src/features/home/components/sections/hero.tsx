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
import { Claude, DeepSeek, Gemini, Grok, OpenAI, Qwen } from '@lobehub/icons'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Blocks } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PrismArtwork } from '@/components/prism-artwork'
import { Button } from '@/components/ui/button'
import { useStatus } from '@/hooks/use-status'

import '../../home.css'

const families = [
  { icon: OpenAI, name: 'OpenAI', search: 'gpt' },
  { icon: Claude, name: 'Claude', search: 'claude' },
  { icon: Gemini, name: 'Gemini', search: 'gemini' },
  { icon: DeepSeek, name: 'DeepSeek', search: 'deepseek' },
  { icon: Grok, name: 'Grok', search: 'grok' },
  { icon: Qwen, name: 'Qwen', search: 'qwen' },
]

export function Hero(props: { isAuthenticated?: boolean }) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const canRegister =
    status?.register_enabled !== false && !status?.self_use_mode_enabled
  const guestEntry = canRegister ? '/sign-up' : '/sign-in'
  const entry = props.isAuthenticated ? '/dashboard' : guestEntry

  return (
    <section className='gateway'>
      <div className='gateway-intro'>
        <div className='gateway-copy'>
          <h1>
            <span>{t('One API,')}</span>
            <span>{t('many AI models')}</span>
          </h1>
          <p>
            {t(
              'Switch between GPT, Claude and Gemini with one API key. Track usage and costs in your dashboard.'
            )}
          </p>
          <div className='gateway-actions'>
            <Button render={<Link to={entry} />}>
              {props.isAuthenticated ? t('Console') : t('Get Started')}
              <ArrowRight aria-hidden />
            </Button>
            <Button variant='outline' render={<Link to='/pricing' />}>
              <Blocks aria-hidden />
              {t('Explore models')}
            </Button>
          </div>
        </div>
        <PrismArtwork />
      </div>
      <nav aria-label={t('Model Square')} className='model-families'>
        {families.map(({ icon: Icon, name, search }) => (
          <Link key={name} to='/pricing' search={{ search }}>
            <Icon size={28} aria-hidden />
            <span>{name}</span>
          </Link>
        ))}
      </nav>
    </section>
  )
}
