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
import { CherryStudio } from '@lobehub/icons'
import { BookOpen, ArrowUpRight, KeyRound, Activity, Cable } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { useStatus } from '@/hooks/use-status'

import { HeroTerminalDemo } from '../hero-terminal-demo'

export function HowItWorks() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const docs =
    (status?.docs_link as string | undefined) || 'https://docs.newapi.pro'
  const steps = [
    [KeyRound, t('Create an API key in the console.')],
    [
      Cable,
      t('Enter the API address and key in your app, then choose a model.'),
    ],
    [Activity, t('Check each request and its cost in usage logs.')],
  ] as const

  return (
    <section className='gateway-guide'>
      <AnimateInView>
        <h2>{t('Three steps to get started')}</h2>
        <ol>
          {steps.map(([Icon, label]) => (
            <li key={label}>
              <Icon size={19} aria-hidden />
              {label}
            </li>
          ))}
        </ol>
        <div className='gateway-links'>
          <a href={docs} target='_blank' rel='noopener noreferrer'>
            <BookOpen size={17} />
            {t('Docs')}
            <ArrowUpRight size={14} />
          </a>
          <a
            href='https://cherry-ai.com'
            target='_blank'
            rel='noopener noreferrer'
          >
            <CherryStudio.Color size={18} /> Cherry Studio{' '}
            <ArrowUpRight size={14} />
          </a>
          <a
            href='https://ccswitch.io'
            target='_blank'
            rel='noopener noreferrer'
          >
            CC Switch <ArrowUpRight size={14} />
          </a>
        </div>
      </AnimateInView>
      <AnimateInView delay={90} className='min-w-0'>
        <HeroTerminalDemo />
      </AnimateInView>
    </section>
  )
}
