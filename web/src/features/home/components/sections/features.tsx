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
import { Code2, Globe2, Gauge, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

export function Features() {
  const { t } = useTranslation()
  const features = [
    [
      Code2,
      t('API Compatibility'),
      t(
        'Connect through OpenAI, Claude, Gemini, and other compatible API routes'
      ),
    ],
    [
      ShieldCheck,
      t('Access Control'),
      t('Enterprise-grade security with comprehensive permission management'),
    ],
    [
      Globe2,
      t('Global Coverage'),
      t('Multi-region deployment for stable global access'),
    ],
    [
      Gauge,
      t('Usage Statistics'),
      t('Track usage, costs and performance with real-time analytics'),
    ],
  ] as const

  return (
    <section className='gateway-features' aria-label={t('Core Features')}>
      {features.map(([Icon, title, description], i) => (
        <AnimateInView key={title} delay={i * 50}>
          <Icon aria-hidden size={24} strokeWidth={1.6} />
          <h3>{title}</h3>
          <p>{description}</p>
        </AnimateInView>
      ))}
    </section>
  )
}
