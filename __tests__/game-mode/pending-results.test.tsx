// @vitest-environment happy-dom
import React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import GameLauncher from '@/app/game/GameLauncher'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, loading: false }) }))
vi.mock('@/lib/analytics/tracker', () => ({ trackEvent: vi.fn() }))

const pending = (id: string) => `maturiraj:game-pending:${id}`
const save = (id: string, userId = 'u1') => localStorage.setItem(pending(id), JSON.stringify({ token: id, attempts: [], userId }))

beforeEach(() => localStorage.clear())
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('pri otvaranju igre šalje sačuvane rezultate i briše poslane i trajno odbijene', async () => {
  const statusi: Record<string, number> = { ok: 200, bad: 400, gone: 404, auth: 401, slow: 408, busy: 429, down: 500 }
  const fetch = vi.fn(async (url: string) => {
    const id = url.split('/')[4]
    if (id === 'offline') throw new Error('offline')
    return new Response('{}', { status: statusi[id] })
  })
  vi.stubGlobal('fetch', fetch)
  for (const id of [...Object.keys(statusi), 'offline']) save(id)
  save('tudji', 'u2')
  localStorage.setItem('maturiraj:game-checkpoint:ok', '{}')
  render(<GameLauncher />)
  await vi.waitFor(() => {
    expect(fetch).toHaveBeenCalledTimes(8)
    expect(['ok', 'bad', 'gone'].map((id) => localStorage.getItem(pending(id)))).toEqual([null, null, null])
  })
  for (const id of ['auth', 'slow', 'busy', 'down', 'offline', 'tudji']) expect(localStorage.getItem(pending(id))).not.toBeNull()
  expect(localStorage.getItem('maturiraj:game-checkpoint:ok')).toBeNull()
})
