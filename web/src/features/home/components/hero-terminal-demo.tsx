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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

const message = { role: 'user', content: 'Hello' }
const endpoints = [
  {
    label: 'Chat',
    path: '/v1/chat/completions',
    headers: ['Authorization: Bearer $API_KEY'],
    body: { model: 'your-model', messages: [message] },
    response: {
      choices: [{ message: { role: 'assistant', content: 'Hello!' } }],
    },
  },
  {
    label: 'Responses',
    path: '/v1/responses',
    headers: ['Authorization: Bearer $API_KEY'],
    body: { model: 'your-model', input: 'Hello' },
    response: {
      output: [
        { type: 'message', content: [{ type: 'output_text', text: 'Hello!' }] },
      ],
    },
  },
  {
    label: 'Claude',
    path: '/v1/messages',
    headers: ['x-api-key: $API_KEY', 'anthropic-version: 2023-06-01'],
    body: { model: 'your-model', max_tokens: 1024, messages: [message] },
    response: { content: [{ type: 'text', text: 'Hello!' }] },
  },
  {
    label: 'Gemini',
    path: '/v1beta/models/your-model:generateContent',
    headers: ['x-goog-api-key: $API_KEY'],
    body: { contents: [{ role: 'user', parts: [{ text: 'Hello' }] }] },
    response: { candidates: [{ content: { parts: [{ text: 'Hello!' }] } }] },
  },
]

export function HeroTerminalDemo() {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [response, setResponse] = useState(false)
  const endpoint = endpoints[index]
  const command = [
    `curl -X POST "${window.location.origin}${endpoint.path}"`,
    ...endpoint.headers.map((header) => `-H "${header}"`),
    '-H "Content-Type: application/json"',
    `-d '${JSON.stringify(endpoint.body, null, 2)}'`,
  ].join(' \\\n  ')
  const code = response ? JSON.stringify(endpoint.response, null, 2) : command

  return (
    <div className='api-sample'>
      <Tabs value={index} onValueChange={setIndex}>
        <TabsList aria-label={t('Example')} variant='line'>
          {endpoints.map((api, i) => (
            <TabsTrigger key={api.path} value={i}>
              {api.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className='flex items-center justify-between gap-2 px-4 py-2'>
        <Tabs
          value={response ? 'response' : 'request'}
          onValueChange={(value) => setResponse(value === 'response')}
        >
          <TabsList aria-label={t('API Compatibility')}>
            <TabsTrigger value='request'>{t('Request')}</TabsTrigger>
            <TabsTrigger value='response'>{t('Response')}</TabsTrigger>
          </TabsList>
        </Tabs>
        <CopyButton value={code} tooltip={t('Copy')} />
      </div>
      <pre key={endpoint.path + response} tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  )
}
