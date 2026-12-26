import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/game/sessions/[sessionId]/complete/route'

const db = vi.hoisted(() => ({ status: 'active', mastery: null as any, masteryWrites: 0, fail: false }))
vi.mock('@/lib/game-mode/server', () => ({
  requireGameUser: async () => ({ id: 'u1' }),
  optionalGameAdmin: () => ({
    from: (table: string) => {
      let patch: any = null
      const query: any = {
        select: () => query, eq: () => query, neq: () => query,
        update: (value: any) => { patch = value; return query },
        maybeSingle: async () => ({ data: table === 'game_sessions' ? { status: db.status } : db.mastery, error: null }),
        upsert: async (value: any) => {
          if (table !== 'user_concept_mastery') return { error: null }
          if (db.fail) return { error: new Error('baza nije dostupna') }
          db.mastery = value; db.masteryWrites += 1
          return { error: null }
        },
        then: (resolve: any) => {
          const changed = patch && patch.status !== db.status
          if (changed) db.status = patch.status
          return resolve({ data: changed ? [{ id: 's1' }] : [], error: null })
        },
      }
      return query
    },
  }),
}))
vi.mock('@/lib/game-mode/signing', () => ({ verifyGameManifest: () => ({ id: 's1', questions: [{ id: 'q1' }], postCheck: [] }) }))
vi.mock('@/lib/game-mode/hrv-registry', () => ({ getCroatianQuestion: () => ({ id: 'q1', correctAnswerId: 'a', conceptIds: ['hrv.c'] }) }))

const send = () => POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ token: 't', attempts: [{ questionId: 'q1', answerId: 'a' }] }) }), { params: Promise.resolve({ sessionId: 's1' }) })

beforeEach(() => Object.assign(db, { status: 'active', mastery: null, masteryWrites: 0, fail: false }))

it('ponovljeno slanje ne upisuje savladanost drugi put', async () => {
  const first = await (await send()).json()
  const second = await send()
  expect(second.status).toBe(200)
  expect((await second.json()).masteryChanges).toEqual(first.masteryChanges)
  expect(db.masteryWrites).toBe(1)
})

it('kvar pohrane je 500 i pokušaj se može ponoviti', async () => {
  db.fail = true
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await send()).status).toBe(500)
  db.fail = false
  expect((await send()).status).toBe(200)
  expect(db.masteryWrites).toBe(1)
})
