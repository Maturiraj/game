import { describe, expect, it } from 'vitest'
import { promptFingerprint } from '@/lib/game-mode/hrv-registry'
import { getGameQuestion, getLaunchQuestions } from '@/lib/game-mode/registry'
import { isAboutSuffering } from '@/lib/game-mode/sensitive'
import { buildGameManifest } from '@/lib/game-mode/session'
import { GAME_WORLDS, resolveWorld } from '@/lib/game-mode/worlds'

const SUBJECTS = GAME_WORLDS.map((world) => world.subjectId)

describe.each(SUBJECTS)('ispitna pitanja: %s', (subjectId) => {
  const questions = getLaunchQuestions(subjectId)

  it('ima dovoljno jedinstvenih pitanja s ispravnim ključem', () => {
    expect(questions.length).toBeGreaterThanOrEqual(60)
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length)
    // Otisak briše znakove, pa se u matematici uspoređuje cijeli zapis.
    const fingerprint = (prompt: string) => subjectId === 'mat' ? prompt : promptFingerprint(prompt)
    expect(new Set(questions.map((question) => fingerprint(question.prompt))).size).toBe(questions.length)
    for (const question of questions) {
      expect(question.subjectId).toBe(subjectId)
      expect(question.source.kind).toBe('official_exam')
      expect(question.answers.length, question.id).toBeGreaterThanOrEqual(2)
      expect(question.answers.length, question.id).toBeLessThanOrEqual(4)
      expect(new Set(question.answers.map((answer) => answer.text)).size, question.id).toBe(question.answers.length)
      expect(question.answers.some((answer) => answer.id === question.correctAnswerId), question.id).toBe(true)
      expect(question.explanation.trim(), question.id).not.toBe('')
      expect(question.prompt.length, question.id).toBeLessThanOrEqual(200)
      expect([question.prompt, ...question.answers.map((answer) => answer.text)].join(' '), question.id).not.toMatch(/[\uf000-\uf8ff\ufffd\u0400-\u04ff]/)
    }
  })

  // Matematika, engleski i hrvatski dijele objašnjenja sa simulatorom, pa im duljina nije ujednačena.
  it.skipIf(['mat', 'eng', 'hrv'].includes(subjectId))('objašnjava svaki odgovor kratko i svojim riječima', () => {
    for (const question of questions) {
      expect(question.explanation.length, question.id).toBeGreaterThanOrEqual(55)
      expect(question.explanation.length, question.id).toBeLessThanOrEqual(260)
      expect(question.explanation, question.id).not.toMatch(/\?\?|—/)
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

describe('pitanja o stradanjima', () => {
  const ask = (prompt: string, ...answers: string[]) => isAboutSuffering({ prompt, answers: answers.map((text, index) => ({ id: String(index), text })) })

  it('prepoznaje temu u pitanju i u odgovorima', () => {
    expect(ask('Koji je nacistički logor bio najveći?', 'Auschwitz', 'Dachau')).toBe(true)
    expect(ask('Na koji je grad bačena prva atomska bomba?', 'Hirošima', 'Tokio')).toBe(true)
    expect(ask('Koji je grad razoren u kolovozu 1945.?', 'Nagasaki', 'Osaka')).toBe(true)
    expect(ask('Kada je počela opsada Vukovara?', '1991.', '1992.')).toBe(true)
  })

  it('ne dira slične, a neutralne riječi', () => {
    expect(ask('Koja je zaravan praporna?', 'Vukovarska zaravan', 'Istarska zaravan')).toBe(false)
    expect(ask('Koji je stratifikacijski sustav najstariji?', 'robovlasnički', 'klasni')).toBe(false)
  })

  it.each(SUBJECTS)('%s: nisu u letu, a runda je i dalje puna', (subjectId) => {
    const flagged = getLaunchQuestions(subjectId).filter(isAboutSuffering).map((question) => question.id)
    expect(getLaunchQuestions(subjectId).length - flagged.length).toBeGreaterThanOrEqual(60)
    for (let seed = 1; seed <= 10; seed += 1) {
      const manifest = buildGameManifest({ subjectId, recipe: 'mistake_review', errorQuestionIds: flagged, seed })
      expect(manifest.questions).toHaveLength(10)
      expect([...manifest.questions, ...manifest.postCheck].filter((question) => flagged.includes(question.id))).toEqual([])
    }
  })

  it('u kvizu se pojavljuju', () => {
    const flagged = getLaunchQuestions('pov').filter(isAboutSuffering).map((question) => question.id)
    expect(flagged.length).toBeGreaterThan(0)
    const manifest = buildGameManifest({ subjectId: 'pov', recipe: 'mistake_review', errorQuestionIds: flagged, accessibility: { semanticMode: true }, seed: 1 })
    expect(manifest.questions.some((question) => flagged.includes(question.id))).toBe(true)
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
    expect(resolveWorld({})).toBeNull()
    expect(resolveWorld({ world: 'ne-postoji' })).toBeNull()
    expect(resolveWorld({ recipe: 'chapter_boost', chapter: 'h25' })?.subjectId).toBe('hrv')
    expect(resolveWorld({ world: 'zracna-fronta', recipe: 'mistake_review' })?.subjectId).toBe('pov')
  })

  it('svaki predmet i svaka poveznica pojavljuju se jednom', () => {
    expect(new Set(SUBJECTS).size).toBe(SUBJECTS.length)
    expect(new Set(GAME_WORLDS.map((world) => world.id)).size).toBe(SUBJECTS.length)
  })
})
