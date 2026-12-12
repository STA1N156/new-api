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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { AnnouncementPrompt } from '@/components/announcement-prompt'
import { useNotificationStore } from '@/stores/notification-store'

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity } },
})
const first = {
  id: 1,
  content: 'First notice',
  publishDate: '2026-09-06T00:00:00Z',
}
const second = {
  id: 2,
  content: 'Latest notice',
  publishDate: '2026-09-07T00:00:00Z',
}
const update = (
  announcements: (typeof first & { confirmDelay?: number })[],
  enabled = true
) =>
  client.setQueryData(['status'], {
    announcements,
    announcements_enabled: enabled,
  })

function show() {
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementPrompt />
    </QueryClientProvider>
  )
}

afterEach(() => {
  vi.useRealTimers()
  client.clear()
  useNotificationStore.setState({ acknowledged: {}, legacyKeys: [] })
  localStorage.clear()
})

it('requires three seconds and explicit confirmation of only the latest announcement', () => {
  vi.useFakeTimers()
  update([second, first])
  const page = show()
  expect(screen.queryByText(first.content)).not.toBeInTheDocument()
  const button = screen.getByRole('button', { name: /Got it/ })
  expect(button).toBeDisabled()
  fireEvent.keyDown(document, { key: 'Escape' })
  act(() => vi.advanceTimersByTime(2999))
  expect(button).toBeDisabled()
  act(() => vi.advanceTimersByTime(1))
  expect(button).toBeEnabled()
  fireEvent.click(button)
  expect(screen.queryByText(second.content)).not.toBeInTheDocument()
  page.unmount()
  update([first])
  show()
  expect(screen.queryByText(first.content)).not.toBeInTheDocument()
})

it('restarts the countdown when a newer announcement arrives and honors the visibility setting', async () => {
  vi.useFakeTimers()
  update([{ ...first, confirmDelay: 0 }])
  show()
  expect(screen.getByRole('button', { name: /Got it/ })).toBeEnabled()
  await act(async () => {
    update([{ ...second, confirmDelay: 5 }, first])
    await vi.advanceTimersByTimeAsync(1)
  })
  expect(screen.getByRole('button', { name: /Got it/ })).toBeDisabled()
  expect(screen.getByText(second.content)).toBeVisible()
  act(() => vi.advanceTimersByTime(3000))
  expect(screen.getByRole('button', { name: /Got it/ })).toBeDisabled()
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.getByRole('button', { name: /Got it/ })).toBeEnabled()
  await act(async () => {
    update([second], false)
    await vi.advanceTimersByTimeAsync(1)
  })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
