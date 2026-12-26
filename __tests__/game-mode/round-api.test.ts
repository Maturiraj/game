import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ admin: vi.fn(), user: vi.fn(), tier: vi.fn() }))
vi.mock('@/lib/billing/subscriptions', () => ({ loadUserTier: mocks.tier }))
vi.mock('@/lib/game-mode/server', () => ({ optionalGameAdmin: mocks.admin, requireGameUser: mocks.user }))
vi.mock('@/lib/game-mode/migrate-legacy', () => ({ migrateLegacyCroatianProgress: async () => ({ migrated: false }) }))

import { POST as complete } from '@/app/api/game/sessions/[sessionId]/complete/route'
import { POST as answer } from '@/app/api/game/sessions/[sessionId]/answer/route'
import { POST as create } from '@/app/api/game/sessions/route'
import { getGameQuestion } from '@/lib/game-mode/registry'
import type { GameManifest } from '@/lib/game-mode/types'

const post = (url: string, body: unknown) => new Request(url, { method: 'POST', body: JSON.stringify(body) })

/** Najmanja zamjena baze: pamti zapise i ne vraća ranije stanje. */
function fakeAdmin(status: string | null = null) {
  const writes: Array<{ table: string; rows: any }> = []
  const chain = (): any => ({ eq: chain, select: chain, maybeSingle: async () => ({ data: status ? { status } : null }), then: (done: any) => done({ error: null }) })
  return {
    writes,
    from: (table: string) => ({
      select: chain,
      update: chain,
      insert: async (rows: any) => { writes.push({ table, rows }); return { error: null } },
      upsert: async (rows: any) => { writes.push({ table, rows }); return { error: null } },
    }),
  }
}

async function start(body: Record<string, unknown>) {
  const response = await create(post('http://localhost/api/game/sessions', body))
  return { status: response.status, payload: await response.json() as { manifest: GameManifest; token: string } }
}

describe('API runde', () => {
  let admin: ReturnType<typeof fakeAdmin>
  beforeEach(() => {
    vi.stubEnv('GAME_MODE_ENABLED', 'true')
    vi.stubEnv('GAME_SESSION_SECRET', 'test')
    admin = fakeAdmin()
    mocks.admin.mockReturnValue(admin)
    mocks.user.mockResolvedValue({ id: 'korisnik' })
    mocks.tier.mockResolvedValue('pro')
  })

  it('stvara sesiju povijesti bez hrvatskog pokusa', async () => {
    const { status, payload } = await start({ subjectId: 'pov', recipe: 'quick_review' })
    expect(status).toBe(201)
    expect(payload.manifest.experimentVariant).toBe('runner')
    expect(admin.writes.map((write) => write.table)).toEqual(['game_sessions'])
    expect(admin.writes[0].rows.subject_id).toBe('pov')
  })

  it.each(['pov', 'hrv', 'kem'])('runda predmeta %s ne nosi rješenja ni objašnjenja', async (subjectId) => {
    const { payload } = await start({ subjectId, recipe: 'quick_review' })
    const opened = Buffer.from(payload.token.split('.')[0], 'base64url').toString('utf8')
    for (const text of [JSON.stringify(payload.manifest), opened]) {
      expect(text).not.toMatch(/correctAnswerId|explanation|reviewStatus/)
    }
  })

  it('rješenje otkriva samo za pitanje iz runde i valjan odgovor', async () => {
    const { payload } = await start({ subjectId: 'pov', recipe: 'quick_review' })
    const ask = (body: Record<string, unknown>, sessionId = payload.manifest.id) =>
      answer(post('http://localhost', { token: payload.token, ...body }), { params: Promise.resolve({ sessionId }) })
    const [question] = payload.manifest.questions
    const truth = getGameQuestion(question.id)!
    const response = await ask({ questionId: question.id, answerId: truth.correctAnswerId })
    expect(await response.json()).toEqual({ correct: true, correctAnswerId: truth.correctAnswerId, explanationAccess: 'full', explanation: truth.explanation })
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect((await ask({ questionId: question.id, answerId: 'Z' })).status).toBe(400)
    expect((await ask({ questionId: 'pov:ncvvo:1999-I:1', answerId: 'A' })).status).toBe(400)
    expect((await ask({ questionId: question.id, answerId: 'A' }, 'druga')).status).toBe(400)
    mocks.user.mockResolvedValue(null)
    expect((await ask({ questionId: question.id, answerId: 'A' })).status).toBe(401)
  })

  it('odbija nepoznat predmet i vrstu runde koju svijet nema', async () => {
    expect((await start({ subjectId: 'nepoznat', recipe: 'quick_review' })).status).toBe(400)
    expect((await start({ subjectId: 'pov', recipe: 'chapter_boost' })).status).toBe(400)
  })

  it('ponovno slanje dovršene runde ne zapisuje ništa', async () => {
    const { payload } = await start({ subjectId: 'pov', recipe: 'quick_review' })
    admin = fakeAdmin('completed')
    mocks.admin.mockReturnValue(admin)
    const question = payload.manifest.questions[0]
    const response = await complete(post('http://localhost', { token: payload.token, attempts: [{ questionId: question.id, answerId: 'A', mode: 'runner' }] }), { params: Promise.resolve({ sessionId: payload.manifest.id }) })
    expect(response.status).toBe(200)
    expect((await response.json()).verifiedAttempts).toHaveLength(1)
    expect(admin.writes).toEqual([])
  })

  it('ponovljeni odgovor bilježi s težinom 0 i ne mijenja procjenu znanja', async () => {
    const { payload } = await start({ subjectId: 'pov', recipe: 'quick_review' })
    const question = payload.manifest.questions[0]
    const wrong = question.answers.find((item) => item.id !== getGameQuestion(question.id)!.correctAnswerId)!.id
    const attempts = [wrong, getGameQuestion(question.id)!.correctAnswerId].map((answerId) => ({ questionId: question.id, answerId, mode: 'runner' }))
    const response = await complete(post('http://localhost', { token: payload.token, attempts }), { params: Promise.resolve({ sessionId: payload.manifest.id }) })
    const result = await response.json()
    expect(result.verifiedAttempts.map((attempt: any) => [attempt.correct, attempt.repeat])).toEqual([[false, false], [true, true]])
    const events = admin.writes.find((write) => write.table === 'learning_attempt_events')!.rows
    expect(events.map((row: any) => [row.subject_id, row.evidence_weight])).toEqual([['pov', 0.35], ['pov', 0]])
    expect(result.masteryChanges[0].mastery).toBeLessThan(0.5)
  })
})
