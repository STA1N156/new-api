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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUpDown,
  ArrowUp,
  Check,
  ChevronRight,
  CircleDashed,
  GripVertical,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { Dialog } from '@/components/dialog'
import { SectionPageLayout } from '@/components/layout'
import { MultiSelect } from '@/components/multi-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { getEnabledModels } from '@/features/channels/api'
import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { compareModelNames } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

type Message = { role: 'user' | 'assistant'; content: string }
type Preset = {
  id: string
  name: string
  models: string[]
  system: string
  messages: Message[]
  published: boolean
}
type Catalog = {
  active: string
  items: (Preset & { character_count: number })[]
}
type Action =
  | { order: string[] }
  | { select: string }
  | { save: Preset }
  | { remove: string }

const endpoint = '/api/prompt-presets'
const empty: Preset = {
  id: '',
  name: '',
  models: [],
  system: '',
  messages: [],
  published: false,
}

export function PromptPresets() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const admin = (user?.role ?? 0) >= ROLE.ADMIN
  const [modelListId, setModelListId] = useState('')
  const [sorting, setSorting] = useState(false)
  const [editing, setEditing] = useState<Preset>()
  const [deleting, setDeleting] = useState<Preset>()
  const client = useQueryClient()
  const queryKey = ['prompt-presets', user?.id, admin]
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean
        message: string
        data: Catalog
      }>(endpoint)
      if (!data.success) throw new Error(data.message)
      return data.data
    },
    refetchOnWindowFocus: true,
    gcTime: 0,
    retry: false,
  })
  const change = useMutation({
    // Keep rapid selections in click order, even when the network is slow.
    scope: { id: `prompt-presets-${user?.id}` },
    mutationFn: async (action: Action) => {
      let response
      if ('select' in action) {
        response = await api.put(`${endpoint}/active`, { id: action.select })
      } else if ('order' in action) {
        response = await api.put(`${endpoint}/order`, { ids: action.order })
      } else if ('remove' in action) {
        response = await api.delete(`${endpoint}/${action.remove}`)
      } else {
        response = await api.post(endpoint, action.save)
      }
      if (!response.data.success) throw new Error(response.data.message)
    },
    onSuccess: async (_, action) => {
      if ('select' in action) {
        client.setQueryData<Catalog>(
          queryKey,
          (current) => current && { ...current, active: action.select }
        )
        return
      }
      setSorting(false)
      setEditing(undefined)
      setDeleting(undefined)
      await client.invalidateQueries({ queryKey })
    },
  })
  const items = query.data?.items ?? []
  const viewing = items.find((item) => item.id === modelListId)
  const pending = change.isPending ? change.variables : undefined
  const selecting = pending && 'select' in pending
  const active = selecting ? pending.select : query.data?.active
  const busy = change.isPending && !selecting

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Prompt presets')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        {admin && items.length > 1 && (
          <Button
            size='sm'
            variant='outline'
            disabled={busy}
            onClick={() => setSorting(true)}
          >
            <ArrowUpDown />
            {t('Sort')}
          </Button>
        )}
        {admin && (
          <Button
            size='sm'
            aria-label={t('New preset')}
            onClick={() => setEditing(empty)}
          >
            <Plus />
            <span className='max-sm:sr-only'>{t('New preset')}</span>
          </Button>
        )}
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        {query.isLoading && <Skeleton className='h-36 rounded-2xl' />}
        {query.isError && (
          <Button variant='outline' onClick={() => void query.refetch()}>
            {t('Retry')}
          </Button>
        )}
        <div className='grid [grid-template-columns:repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-3 pb-5'>
          {query.data &&
            [
              { ...empty, name: t('No preset'), character_count: 0 },
              ...items,
            ].map((item) => {
              const off = !item.id
              const Icon = off ? CircleDashed : SlidersHorizontal
              const selected = item.id === active
              return (
                <article
                  key={item.id}
                  data-selected={selected}
                  className='preset-card bg-card flex min-w-0 flex-col rounded-2xl border'
                >
                  <button
                    type='button'
                    aria-pressed={selected}
                    aria-label={item.name}
                    disabled={busy || (!off && !item.published)}
                    className='flex w-full flex-1 touch-manipulation items-center gap-3 rounded-2xl p-4 text-left enabled:cursor-pointer sm:p-5'
                    onClick={() => {
                      if (!selected) change.mutate({ select: item.id })
                    }}
                  >
                    <span className='preset-icon bg-muted text-primary grid size-10 shrink-0 place-items-center rounded-xl'>
                      <Icon size={19} />
                    </span>
                    <span className='grid min-w-0 flex-1 gap-1'>
                      <span className='font-semibold [overflow-wrap:anywhere]'>
                        {item.name}
                      </span>
                      {!off && (
                        <span className='text-muted-foreground text-sm tabular-nums'>
                          {t('{{count}} models', { count: item.models.length })}{' '}
                          ·{' '}
                          {t('{{count}} characters', {
                            count: item.character_count,
                          })}
                        </span>
                      )}
                    </span>
                    <span className='preset-check grid size-6 shrink-0 place-items-center rounded-full'>
                      <Check size={15} />
                    </span>
                  </button>
                  {!off && (
                    <div className='mx-3 flex flex-wrap items-center gap-0.5 border-t py-2'>
                      {admin && (
                        <>
                          <Button
                            size='sm'
                            variant='ghost'
                            disabled={busy || !item.models.length}
                            onClick={() =>
                              change.mutate({
                                save: { ...item, published: !item.published },
                              })
                            }
                          >
                            {item.published ? t('Unpublish') : t('Publish')}
                          </Button>
                          <Button
                            size='icon-sm'
                            variant='ghost'
                            disabled={busy}
                            aria-label={t('Edit')}
                            onClick={() => setEditing(item)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            size='icon-sm'
                            variant='ghost'
                            disabled={busy}
                            aria-label={t('Delete')}
                            onClick={() => setDeleting(item)}
                          >
                            <Trash2 />
                          </Button>
                        </>
                      )}
                      <Button
                        size='sm'
                        variant='ghost'
                        className='text-primary group ml-auto gap-1'
                        onClick={() => setModelListId(item.id)}
                      >
                        {t('Supported models')}
                        <ChevronRight className='motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5' />
                      </Button>
                    </div>
                  )}
                </article>
              )
            })}
        </div>
        {admin && sorting && (
          <PresetOrder
            items={items}
            busy={busy}
            close={() => setSorting(false)}
            save={(order) => change.mutate({ order })}
          />
        )}
        {viewing && (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) setModelListId('')
            }}
            title={viewing.name}
            titleClassName='pr-6 [overflow-wrap:anywhere]'
            contentClassName='rounded-2xl sm:max-w-md'
            initialFocus={false}
          >
            <ul className='divide-y text-sm'>
              {[...viewing.models].sort(compareModelNames).map((name) => (
                <li className='py-2.5 [overflow-wrap:anywhere]' key={name}>
                  {name}
                </li>
              ))}
            </ul>
          </Dialog>
        )}
        {admin && editing && (
          <Editor
            initial={editing}
            busy={busy}
            close={() => setEditing(undefined)}
            save={(save) => change.mutate({ save })}
          />
        )}
        {admin && deleting && (
          <ConfirmDialog
            open
            destructive
            isLoading={busy}
            onOpenChange={(open) => {
              if (!open) setDeleting(undefined)
            }}
            title={t('Delete preset?')}
            desc={deleting.name}
            confirmText={t('Delete')}
            handleConfirm={() => change.mutate({ remove: deleting.id })}
          />
        )}
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

function OrderRow({
  item,
  index,
  total,
  move,
}: {
  item: Pick<Preset, 'id' | 'name'>
  index: number
  total: number
  move: (offset: number) => void
}) {
  const { t } = useTranslation()
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={item.id}
      dragListener={false}
      dragControls={controls}
      className='bg-card relative flex items-center gap-2 rounded-xl border p-2'
      whileDrag={{ zIndex: 1, boxShadow: 'var(--glass-shadow)' }}
    >
      <Button
        variant='ghost'
        size='icon-sm'
        className='text-muted-foreground cursor-grab touch-none active:cursor-grabbing'
        aria-label={t('Drag {{group}} to reorder', { group: item.name })}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          move(event.key === 'ArrowUp' ? -1 : 1)
        }}
      >
        <GripVertical />
      </Button>
      <span className='min-w-0 flex-1 truncate font-medium'>{item.name}</span>
      <Button
        variant='ghost'
        size='icon-sm'
        disabled={index === 0}
        aria-label={t('Move {{group}} up', { group: item.name })}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </Button>
      <Button
        variant='ghost'
        size='icon-sm'
        disabled={index === total - 1}
        aria-label={t('Move {{group}} down', { group: item.name })}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </Button>
    </Reorder.Item>
  )
}

function PresetOrder({
  items,
  busy,
  save,
  close,
}: {
  items: Catalog['items']
  busy: boolean
  save: (order: string[]) => void
  close: () => void
}) {
  const { t } = useTranslation()
  const [order, setOrder] = useState(() => items.map((item) => item.id))
  const byId = new Map(items.map((item) => [item.id, item]))
  const changed =
    order.length !== items.length || order.some((id) => !byId.has(id))
  function move(index: number, offset: number) {
    const target = index + offset
    if (target < 0 || target >= order.length) return
    const next = [...order]
    next.splice(target, 0, ...next.splice(index, 1))
    setOrder(next)
  }
  return (
    <Dialog
      open
      initialFocus={false}
      title={t('Sort')}
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
      contentClassName='rounded-2xl sm:max-w-md'
      footerClassName='flex-row justify-end sm:py-4'
      footer={
        <>
          <Button variant='outline' disabled={busy} onClick={close}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={
              busy ||
              changed ||
              order.every((id, index) => id === items[index]?.id)
            }
            onClick={() => save(order)}
          >
            {t('Save')}
          </Button>
        </>
      }
    >
      {changed ? (
        <p>{t('Preset list changed. Reopen to sort again.')}</p>
      ) : (
        <Reorder.Group
          axis='y'
          values={order}
          onReorder={setOrder}
          className='space-y-2'
        >
          {order.map((id, index) => {
            const item = byId.get(id)
            if (!item) return null
            return (
              <OrderRow
                key={id}
                item={item}
                index={index}
                total={order.length}
                move={(offset) => move(index, offset)}
              />
            )
          })}
        </Reorder.Group>
      )}
    </Dialog>
  )
}

function Editor({
  initial,
  busy,
  save,
  close,
}: {
  initial: Preset
  busy: boolean
  save: (preset: Preset) => void
  close: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial.name)
  const [models, setModels] = useState(initial.models)
  const options = useQuery({
    queryKey: ['enabled-models'],
    queryFn: getEnabledModels,
    staleTime: 60000,
    retry: false,
  })
  const choices = useMemo(
    () => (options.data?.data ?? []).map((value) => ({ value, label: value })),
    [options.data]
  )
  const [system, setSystem] = useState(initial.system ?? '')
  const [messages, setMessages] = useState(() =>
    (initial.messages ?? []).map((m, id) => ({ ...m, id }))
  )
  const nextId = useRef(messages.length)
  const characterCount = useMemo(
    () =>
      messages.reduce(
        (total, m) => total + [...m.content].length,
        [...system].length
      ),
    [messages, system]
  )
  const valid =
    name.trim() &&
    models.length > 0 &&
    (system.trim() || messages.length) &&
    messages.every((m) => m.content.trim())
  function submit() {
    save({
      id: initial.id,
      name: name.trim(),
      system,
      messages: messages.map(({ role, content }) => ({ role, content })),
      published: !initial.id || initial.published,
      models,
    })
  }
  function move(index: number, offset: number) {
    const next = [...messages]
    next.splice(index + offset, 0, ...next.splice(index, 1))
    setMessages(next)
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
      title={initial.id ? t('Edit preset') : t('New preset')}
      initialFocus={false}
      contentClassName='rounded-2xl sm:max-w-xl'
      bodyClassName='grid gap-4'
      footerClassName='flex-row justify-end sm:py-4'
      footer={
        <>
          <span className='text-muted-foreground mr-auto self-center text-sm tabular-nums'>
            {t('{{count}} characters', { count: characterCount })}
          </span>
          <Button disabled={busy || !valid} onClick={submit}>
            {initial.id ? t('Save changes') : t('Publish')}
          </Button>
        </>
      }
    >
      <div className='grid gap-2'>
        <Label htmlFor='preset-name'>{t('Preset name')}</Label>
        <Input
          id='preset-name'
          value={name}
          maxLength={64}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className='grid min-w-0 gap-2'>
        <Label htmlFor='preset-models'>{t('Supported models')}</Label>
        <MultiSelect
          id='preset-models'
          options={choices}
          selected={models}
          onChange={setModels}
          maxVisibleChips={5}
          placeholder={options.isLoading ? t('Loading...') : t('Select models')}
        />
        {options.isError && (
          <Button
            size='sm'
            variant='outline'
            onClick={() => void options.refetch()}
          >
            {t('Retry')}
          </Button>
        )}
      </div>
      <div className='grid gap-2'>
        <Label htmlFor='preset-system'>{t('System prompt')}</Label>
        <Textarea
          id='preset-system'
          value={system}
          rows={4}
          className='min-h-24'
          onChange={(e) => setSystem(e.target.value)}
        />
      </div>
      {messages.map((message, index) => (
        <div key={message.id} className='grid gap-2'>
          <div className='flex items-center gap-1'>
            <Label className='mr-auto' htmlFor={`preset-message-${message.id}`}>
              {message.role === 'user' ? t('User message') : t('AI message')}
            </Label>
            <Button
              size='icon-sm'
              variant='ghost'
              aria-label={t('Move up')}
              disabled={!index}
              onClick={() => move(index, -1)}
            >
              <ArrowUp />
            </Button>
            <Button
              size='icon-sm'
              variant='ghost'
              aria-label={t('Move down')}
              disabled={index === messages.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDown />
            </Button>
            <Button
              size='icon-sm'
              variant='ghost'
              aria-label={t('Remove')}
              onClick={() =>
                setMessages(messages.filter((m) => m.id !== message.id))
              }
            >
              <X />
            </Button>
          </div>
          <Textarea
            id={`preset-message-${message.id}`}
            value={message.content}
            onChange={(e) =>
              setMessages(
                messages.map((m) =>
                  m.id === message.id ? { ...m, content: e.target.value } : m
                )
              )
            }
          />
        </div>
      ))}
      <div className='flex flex-wrap gap-2'>
        {(['user', 'assistant'] as const).map((role) => (
          <Button
            key={role}
            size='sm'
            variant='outline'
            onClick={() =>
              setMessages([
                ...messages,
                { role, id: nextId.current++, content: '' },
              ])
            }
          >
            <Plus />
            {role === 'user' ? t('User message') : t('AI message')}
          </Button>
        ))}
      </div>
    </Dialog>
  )
}
