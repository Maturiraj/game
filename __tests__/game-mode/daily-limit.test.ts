import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ admin: vi.fn(), user: vi.fn(), tier: vi.fn() }))
vi.mock('@/lib/game-mode/server', () => ({ optionalGameAdmin: mocks.admin, requireGameUser: mocks.user }))
vi.mock('@/lib/billing/subscriptions', () => ({ loadUserTier: mocks.tier }))

import { POST as create } from '@/app/api/game/sessions/route'
import { zagrebDay } from '@/lib/game-mode/daily-limit'
import { getGameQuestion } from '@/lib/game-mode/registry'

type Row = Record<string, any>

/** Tablica sesija u memoriji s istim upitima koje šalje ruta. */
function fakeAdmin(rows: Row[]) {
  const query = (list: Row[]): any => ({
    eq: (key: string, value: unknown) => query(list.filter((row) => row[key] === value)),
    gte: (key: string, value: string) => query(list.filter((row) => row[key] >= value)),
    order: () => query(list),
    limit: async (count: number) => ({ data: [...list].sort((a, b) => a.started_at.localeCompare(b.started_at) || a.id.localeCompare(b.id)).slice(0, count), error: null }),
  })
  return {
    from: () => ({
      select: () => query(rows),
      insert: async (row: Row) => { rows.push({ status: 'active', checkpoint: {}, started_at: new Date().toISOString(), ...row }); return { error: null } },
      delete: () => ({ eq: (_: string, id: string) => ({ eq: async () => { rows.splice(rows.findIndex((row) => row.id === id), 1); return { error: null } } }) }),
    }),
  }
}

const start = async (subjectId = 'kem') => {
  const response = await create(new Request('http://localhost/api/game/sessions', { method: 'POST', body: JSON.stringify({ subjectId, recipe: 'quick_review' }) }))
  return { status: response.status, body: await response.json() }
}

describe('dan po Zagrebu', () => {
  const day = (iso: string) => { const { start: from, end } = zagrebDay(Date.parse(iso)); return [from.toISOString(), end.toISOString()] }

  it('ponoć je u 23 h po UTC-u zimi i u 22 h ljeti', () => {
    expect(day('2026-12-26T12:00:00Z')).toEqual(['2026-12-25T23:00:00.000Z', '2026-12-26T23:00:00.000Z'])
    expect(day('2026-07-01T12:00:00Z')).toEqual(['2026-06-30T22:00:00.000Z', '2026-07-01T22:00:00.000Z'])
  })

  it('dan se mijenja u ponoć po Zagrebu, a ne po UTC-u', () => {
    expect(day('2026-12-26T22:59:59Z')[1]).toBe('2026-12-26T23:00:00.000Z')
    expect(day('2026-12-26T23:00:00Z')[0]).toBe('2026-12-26T23:00:00.000Z')
  })

  it('dan pomicanja sata traje 23 odnosno 25 sati', () => {
    const hours = (iso: string) => { const { start: from, end } = zagrebDay(Date.parse(iso)); return (end.getTime() - from.getTime()) / 3600000 }
    expect(hours('2027-03-28T12:00:00Z')).toBe(23)
    expect(hours('2026-10-25T12:00:00Z')).toBe(25)
  })
})

describe('jedna besplatna runda dnevno', () => {
  let rows: Row[]
  beforeEach(() => {
    vi.stubEnv('GAME_MODE_ENABLED', 'true')
    vi.stubEnv('GAME_SESSION_SECRET', 'test')
    rows = []
    mocks.admin.mockReturnValue(fakeAdmin(rows))
    mocks.user.mockResolvedValue({ id: 'korisnik' })
    mocks.tier.mockResolvedValue('free')
  })

  it('druga runda istog dana nudi nastavak prve, i u drugom predmetu', async () => {
    const first = await start('kem')
    expect(first.status).toBe(201)
    const [question] = first.body.manifest.questions
    rows[0].checkpoint = { lockedAnswers: [{ questionId: question.id, answerId: 'A' }] }
    const second = await start('geo')
    expect(second.status).toBe(403)
    expect(second.body.code).toBe('daily_limit')
    expect(second.body.nextRoundAt).toBe(zagrebDay().end.toISOString())
    expect(second.body.active.manifest.id).toBe(first.body.manifest.id)
    expect(second.body.active.attempts).toMatchObject([{ questionId: question.id, answerId: 'A', mode: 'runner', verdict: { correctAnswerId: getGameQuestion(question.id)!.correctAnswerId } }])
    expect(second.body.active.attempts[0].verdict).toMatchObject({ explanationAccess: 'locked' })
    expect(JSON.stringify(second.body)).not.toContain(JSON.stringify(getGameQuestion(question.id)!.explanation))
    // Rješenja neodgovorenih pitanja ostaju na poslužitelju.
    expect(JSON.stringify(second.body.active.manifest)).not.toMatch(/correctAnswerId|explanation/)
    expect(rows).toHaveLength(1)
  })

  it('dovršena runda ne nudi nastavak', async () => {
    await start()
    rows[0].status = 'completed'
    expect((await start()).body.active).toBeNull()
  })

  it('jučerašnja runda ne troši današnju', async () => {
    await start()
    rows[0].started_at = new Date(zagrebDay().start.getTime() - 1000).toISOString()
    expect((await start()).status).toBe(201)
  })

  it('istodobni zahtjevi daju samo jednu rundu', async () => {
    const results = await Promise.all([start(), start(), start()])
    expect(results.filter((result) => result.status === 201)).toHaveLength(1)
    expect(rows).toHaveLength(1)
  })

  it.each(['starter', 'pro'])('%s igra bez ograničenja', async (tier) => {
    mocks.tier.mockResolvedValue(tier)
    expect([(await start()).status, (await start()).status, (await start()).status]).toEqual([201, 201, 201])
  })

  it('kad se plan ne može provjeriti, traži novi pokušaj umjesto da nudi kupnju', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.tier.mockRejectedValue(Object.assign(new Error('subscriptions'), { code: 'TIER_UNAVAILABLE', knownTier: 'free' }))
    const { status, body } = await start()
    expect([status, body.code]).toEqual([503, 'TIER_UNAVAILABLE'])
    expect(rows).toHaveLength(0)
  })

  it('bez prijave nema igranja', async () => {
    mocks.user.mockResolvedValue(null)
    expect((await start()).status).toBe(401)
  })
})
