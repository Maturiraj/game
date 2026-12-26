import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ tier: vi.fn() }))
vi.mock('@/lib/billing/subscriptions', () => ({ loadUserTier: mocks.tier }))
vi.mock('@/lib/game-mode/server', () => ({ optionalGameAdmin: () => null, requireGameUser: async () => ({ id: 'korisnik' }) }))

import { POST as answer } from '@/app/api/game/sessions/[sessionId]/answer/route'
import { POST as complete } from '@/app/api/game/sessions/[sessionId]/complete/route'
import { getGameQuestion } from '@/lib/game-mode/registry'
import { buildGameManifest } from '@/lib/game-mode/session'
import { signGameManifest } from '@/lib/game-mode/signing'

const unavailable = (knownTier: string) => Object.assign(new Error('subscriptions'), { code: 'TIER_UNAVAILABLE', knownTier })
const plans: Array<[string, () => void, 'full' | 'locked' | 'unavailable']> = [
  ['besplatan', () => mocks.tier.mockResolvedValue('free'), 'locked'],
  ['Standard', () => mocks.tier.mockResolvedValue('starter'), 'full'],
  ['Pro', () => mocks.tier.mockResolvedValue('pro'), 'full'],
  ['kvar baze', () => mocks.tier.mockRejectedValue(unavailable('free')), 'unavailable'],
  ['kvar obiteljskog plana uz potvrđen Standard', () => mocks.tier.mockRejectedValue(unavailable('starter')), 'full'],
  ['neočekivana greška', () => mocks.tier.mockRejectedValue(new Error('mreža')), 'unavailable'],
]

describe.each(plans)('objašnjenje: %s', (_, setPlan, access) => {
  beforeEach(() => {
    vi.stubEnv('GAME_MODE_ENABLED', 'true')
    vi.stubEnv('GAME_SESSION_SECRET', 'test')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    setPlan()
  })

  it.each([['odgovor', answer], ['rezultat', complete]] as const)('%s uvijek nosi ključ, a objašnjenje samo uz plaćeni plan', async (name, route) => {
    const manifest = buildGameManifest({ subjectId: 'kem', recipe: 'quick_review', seed: 7 })
    const question = getGameQuestion(manifest.questions[0].id)!
    const answerId = question.answers.find((item) => item.id !== question.correctAnswerId)!.id
    const body = { token: signGameManifest(manifest), questionId: question.id, answerId, attempts: [{ questionId: question.id, answerId, mode: 'runner' }] }
    const response = await route(new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ sessionId: manifest.id }) })
    expect(response.status).toBe(200)
    const payload = await response.json()
    const verdict = name === 'odgovor' ? payload : payload.verifiedAttempts[0]
    expect(verdict).toMatchObject({ correct: false, correctAnswerId: question.correctAnswerId, explanationAccess: access })
    expect(verdict.explanation).toBe(access === 'full' ? question.explanation : undefined)
    if (access !== 'full') expect(JSON.stringify(payload)).not.toContain(JSON.stringify(question.explanation).slice(1, -1))
  })
})
