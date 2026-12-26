import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/game/sessions/[sessionId]/complete/route'
import { signGameManifest, verifyGameManifest } from '@/lib/game-mode/signing'

const db = vi.hoisted(() => ({ user: 'u1', status: 'active', writes: 0 }))
vi.mock('@/lib/game-mode/server', () => ({
  requireGameUser: async () => ({ id: db.user }),
  optionalGameAdmin: () => ({
    from: (table: string) => {
      const filters: Record<string, string> = {}
      let patch: any = null
      const query: any = {
        select: () => query, neq: () => query,
        eq: (column: string, value: string) => { filters[column] = value; return query },
        update: (value: any) => { patch = value; return query },
        maybeSingle: async () => ({ data: table === 'game_sessions' && filters.user_id === 'u1' ? { status: db.status } : null, error: null }),
        upsert: async () => { db.writes += 1; return { error: null } },
        then: (resolve: any) => { if (patch) db.status = patch.status; return resolve({ data: [{ id: 's1' }], error: null }) },
      }
      return query
    },
  }),
}))
vi.mock('@/lib/game-mode/hrv-registry', () => ({ getCroatianQuestion: () => ({ id: 'q1', correctAnswerId: 'a', conceptIds: ['hrv.c'] }) }))

const DAY = 86400000
const token = (daysAgo: number) => signGameManifest({
  id: 's1', questions: [{ id: 'q1' }], postCheck: [],
  createdAt: new Date(Date.now() - daysAgo * DAY).toISOString(),
  expiresAt: new Date(Date.now() - (daysAgo - 1) * DAY).toISOString(),
} as any)
const send = (value: string) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ token: value, attempts: [{ questionId: 'q1', answerId: 'a' }] }) }), { params: Promise.resolve({ sessionId: 's1' }) })

beforeEach(() => { Object.assign(db, { user: 'u1', status: 'active', writes: 0 }); vi.spyOn(console, 'error').mockImplementation(() => {}) })

it('istekao token zatvara vlasnikovu nezavršenu sesiju, a drugdje i dalje ne vrijedi', async () => {
  const expired = token(2)
  expect(() => verifyGameManifest(expired)).toThrow('istekla')
  expect((await send(expired)).status).toBe(200)
  expect(db.status).toBe('completed')
  const written = db.writes
  expect((await send(expired)).status).toBe(400)
  expect(db.writes).toBe(written)
})

it.each([
  ['tuđem korisniku', () => { db.user = 'u2'; return token(2) }, 404],
  ['s pokvarenim potpisom', () => `${token(2)}x`, 400],
  ['nakon 7 dana', () => token(8), 410],
])('odbija istekli token %s', async (_, make, status) => {
  expect((await send(make())).status).toBe(status)
  expect(db.writes).toBe(0)
  expect(db.status).toBe('active')
})
