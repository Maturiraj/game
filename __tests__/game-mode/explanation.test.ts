import { describe, expect, it } from 'vitest'
import { nameAnswers } from '@/lib/game-mode/explanation'
import { getLaunchQuestions } from '@/lib/game-mode/registry'
import { GAME_WORLDS } from '@/lib/game-mode/worlds'

const answers = ['x + 1', 'y + 1', 'raste', 'pada'].map((text, index) => ({ id: 'ABCD'[index], text }))

describe('objašnjenja bez slova odgovora', () => {
  it('uklanja zaključak koji samo ponavlja slovo', () => {
    expect(nameAnswers('10 zaposlenika ⇒ B', answers)).toBe('10 zaposlenika')
    expect(nameAnswers('Jednadžba vrijedi (opcija D).', answers)).toBe('Jednadžba vrijedi')
  })

  it('slovo zamjenjuje tekstom odgovora', () => {
    expect(nameAnswers('Faktor x + 1 je opcija A u nizu.', answers)).toBe('Faktor x + 1 je opcija „x + 1” u nizu.')
    expect(nameAnswers('C) derivacija je pozitivna\nD: derivacija je negativna', answers)).toBe('„raste”: derivacija je pozitivna\n„pada”: derivacija je negativna')
  })

  it('ne ponavlja odgovor koji je već naveden i ne dira varijable', () => {
    expect(nameAnswers('B) y + 1 nije faktor', answers)).toBe('y + 1 nije faktor')
    expect(nameAnswers('Uz A = a i B = b + 1 vrijedi P(A) = 1/2.', answers)).toBe('Uz A = a i B = b + 1 vrijedi P(A) = 1/2.')
  })

  it.each(GAME_WORLDS.map((world) => world.subjectId))('%s: nijedno objašnjenje ne upućuje na slovo', (subjectId) => {
    const left = getLaunchQuestions(subjectId).filter((question) => /(?:^|\n)[A-D][):]\s|(?:opcij|odgovor)\p{L}* (?:je )?[A-D](?![\p{L}\d])(?!\s*[=(])|[⇒→] [A-D]\.?$/iu.test(question.explanation))
    expect(left.map((question) => `${question.id}: ${question.explanation.slice(-80)}`)).toEqual([])
  })
})
