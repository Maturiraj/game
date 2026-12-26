import { describe, expect, it } from 'vitest'
import { HISTORY_QUESTIONS, type HistoryQuestionRow } from '@/lib/game-mode/pov-questions'
import { getHistoryQuestionRegistry, getLaunchHistoryQuestions, toHistoryQuestion } from '@/lib/game-mode/pov-registry'
import { getGameQuestion } from '@/lib/game-mode/registry'
import { buildGameManifest } from '@/lib/game-mode/session'
import { GAME_WORLDS, resolveWorld } from '@/lib/game-mode/worlds'

const TOPICS = ['drugi_svjetski_rat', 'hladni_rat'] as const

describe('povijest: banka pitanja', () => {
  it('ima 44 jedinstvena pitanja s izvorom i objašnjenjem', () => {
    const registry = getHistoryQuestionRegistry()
    expect(registry).toHaveLength(44)
    expect(new Set(registry.map((question) => question.id)).size).toBe(44)
    expect(new Set(registry.map((question) => question.prompt)).size).toBe(44)
    registry.forEach((question) => {
      expect(new Set(question.answers.map((answer) => answer.text)).size).toBe(3)
      expect(question.explanation.length).toBeGreaterThan(20)
      expect(question.source.kind).toBe('verified_reference')
      expect(question.source.reference?.url).toMatch(/^https:\/\//)
    })
  })

  it('neprovjereno pitanje ne ulazi u igru', () => {
    const row: HistoryQuestionRow = { ...HISTORY_QUESTIONS[0], reviewStatus: 'candidate' }
    expect(toHistoryQuestion(row).runnerEligibility).toEqual({ eligible: false, reason: 'not_reviewed' })
    getLaunchHistoryQuestions().forEach((question) => expect(question.reviewStatus).toBe('approved'))
  })

  it('svaki koncept ima čitljiv naziv i barem dva pitanja', () => {
    const labels = GAME_WORLDS.find((world) => world.subjectId === 'pov')!.conceptLabels
    const counts = new Map<string, number>()
    getHistoryQuestionRegistry().forEach((question) => counts.set(question.conceptIds[0], (counts.get(question.conceptIds[0]) ?? 0) + 1))
    expect([...counts.keys()].sort()).toEqual(Object.keys(labels).sort())
    counts.forEach((count) => expect(count).toBeGreaterThan(1))
  })

  it('ne nosi službena ispitna pitanja', () => {
    getHistoryQuestionRegistry().forEach((question) => {
      expect(question.source.examLabel).toBeUndefined()
      expect(question.source.year).toBeUndefined()
    })
  })

  it('točan odgovor nije sustavno najdulji', () => {
    const longest = getHistoryQuestionRegistry().filter((question) => {
      const [correct, ...others] = question.answers.map((answer) => answer.text.length)
      return correct > Math.max(...others) + 6
    })
    expect(longest.length).toBeLessThanOrEqual(4)
  })
})

describe('povijest: sesija', () => {
  it.each(TOPICS)('tema %s daje deset pitanja rastuće težine i provjeru iz iste teme', (topicId) => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const manifest = buildGameManifest({ subjectId: 'pov', topicId, recipe: 'quick_review', seed })
      expect(manifest.questions).toHaveLength(10)
      expect(manifest.subjectId).toBe('pov')
      expect([...manifest.questions, ...manifest.postCheck].every((question) => question.topicId === topicId)).toBe(true)
      const levels = manifest.questions.map((question) => question.difficulty ?? 0)
      expect(levels).toEqual([...levels].sort())
      const ids = [...manifest.questions, ...manifest.postCheck].map((question) => question.id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(manifest.postCheck.length).toBeGreaterThan(0)
      manifest.questions.forEach((question) => expect(getGameQuestion(question.id)?.correctAnswerId).toBe(question.correctAnswerId))
    }
  })

  it('točan odgovor ne stoji uvijek na istoj stazi', () => {
    const lanes = new Set<number>()
    for (let seed = 1; seed <= 10; seed += 1) {
      buildGameManifest({ subjectId: 'pov', topicId: 'hladni_rat', recipe: 'quick_review', seed }).questions
        .forEach((question) => lanes.add(question.answers.findIndex((answer) => answer.id === question.correctAnswerId)))
    }
    expect([...lanes].sort()).toEqual([0, 1, 2])
  })

  it('runda pogrešaka uključuje pogreške i dopunjava se do pune runde', () => {
    const mistake = 'pov:zracna-fronta:jalta'
    const manifest = buildGameManifest({ subjectId: 'pov', topicId: 'drugi_svjetski_rat', recipe: 'mistake_review', errorQuestionIds: [mistake], seed: 3 })
    expect(manifest.questions).toHaveLength(10)
    expect(manifest.questions.some((question) => question.id === mistake)).toBe(true)
  })
})

describe('svjetovi', () => {
  it('stare poveznice iz hrvatskog vode u hrvatski svijet', () => {
    expect(resolveWorld({}).id).toBe('zracna-fronta')
    expect(resolveWorld({ recipe: 'mistake_review' }).subjectId).toBe('hrv')
    expect(resolveWorld({ recipe: 'chapter_boost', chapter: 'h25' }).subjectId).toBe('hrv')
    expect(resolveWorld({ world: 'zracna-fronta', recipe: 'mistake_review' }).subjectId).toBe('pov')
  })

  it('svaki predmet ima točno jedan svijet', () => {
    expect(new Set(GAME_WORLDS.map((world) => world.subjectId)).size).toBe(GAME_WORLDS.length)
  })
})
