import { describe, expect, it } from 'vitest'
import { promptFingerprint } from '@/lib/game-mode/hrv-registry'
import { getGameQuestion, getLaunchQuestions } from '@/lib/game-mode/registry'
import { buildGameManifest } from '@/lib/game-mode/session'
import { GAME_WORLDS, resolveWorld } from '@/lib/game-mode/worlds'

const SUBJECTS = GAME_WORLDS.map((world) => world.subjectId)

describe.each(SUBJECTS)('ispitna pitanja: %s', (subjectId) => {
  const questions = getLaunchQuestions(subjectId)

  it('ima dovoljno jedinstvenih pitanja s ispravnim ključem', () => {
    expect(questions.length).toBeGreaterThanOrEqual(60)
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length)
    expect(new Set(questions.map((question) => promptFingerprint(question.prompt))).size).toBe(questions.length)
    for (const question of questions) {
      expect(question.subjectId).toBe(subjectId)
      expect(question.source.kind).toBe('official_exam')
      expect(question.answers.length, question.id).toBeGreaterThanOrEqual(2)
      expect(question.answers.length, question.id).toBeLessThanOrEqual(4)
      expect(new Set(question.answers.map((answer) => answer.text)).size, question.id).toBe(question.answers.length)
      expect(question.answers.some((answer) => answer.id === question.correctAnswerId), question.id).toBe(true)
      expect(question.prompt.length, question.id).toBeLessThanOrEqual(190)
      expect([question.prompt, ...question.answers.map((answer) => answer.text)].join(' '), question.id).not.toMatch(/[\uf000-\uf8ff\ufffd\u0400-\u04ff]/)
    }
  })

  it('daje rundu s provjerom i bez ponavljanja', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const manifest = buildGameManifest({ subjectId, recipe: 'quick_review', seed })
      expect(manifest.questions).toHaveLength(10)
      const ids = [...manifest.questions, ...manifest.postCheck].map((question) => question.id)
      expect(new Set(ids).size).toBe(ids.length)
      ids.forEach((id) => expect(getGameQuestion(id)?.id).toBe(id))
    }
  })
})

describe('runda pogrešaka i svjetovi', () => {
  it('uključuje pogreške i dopunjava se do pune runde', () => {
    const mistake = getLaunchQuestions('pov')[5].id
    const manifest = buildGameManifest({ subjectId: 'pov', recipe: 'mistake_review', errorQuestionIds: [mistake], seed: 3 })
    expect(manifest.questions).toHaveLength(10)
    expect(manifest.questions[0].id).toBe(mistake)
  })

  it('stare poveznice iz hrvatskog vode u hrvatski svijet', () => {
    expect(resolveWorld({}).id).toBe('zracna-fronta')
    expect(resolveWorld({ recipe: 'chapter_boost', chapter: 'h25' }).subjectId).toBe('hrv')
    expect(resolveWorld({ world: 'zracna-fronta', recipe: 'mistake_review' }).subjectId).toBe('pov')
  })

  it('svaki predmet i svaka poveznica pojavljuju se jednom', () => {
    expect(new Set(SUBJECTS).size).toBe(SUBJECTS.length)
    expect(new Set(GAME_WORLDS.map((world) => world.id)).size).toBe(SUBJECTS.length)
  })
})
