import { describe, expect, it } from 'vitest'
import { answerPoints, markRepeats, MAX_ROUND_ATTEMPTS, remainingQuestionIds, updateMistakes, waveFor } from '@/lib/game-mode/round'

const right = (questionId: string) => ({ questionId, correct: true })
const wrong = (questionId: string) => ({ questionId, correct: false })

describe('red pitanja u rundi', () => {
  it('vraća netočno pitanje nakon dva druga', () => {
    expect(remainingQuestionIds(['a', 'b', 'c', 'd'], [wrong('a')], true)).toEqual(['b', 'c', 'a', 'd'])
  })

  it('bez vraćanja ide redom', () => {
    expect(remainingQuestionIds(['a', 'b', 'c'], [wrong('a')], false)).toEqual(['b', 'c'])
  })

  it('zadnje netočno pitanje vraća se odmah, a najviše dvaput', () => {
    expect(remainingQuestionIds(['a'], [wrong('a')], true)).toEqual(['a'])
    expect(remainingQuestionIds(['a'], [wrong('a'), wrong('a')], true)).toEqual(['a'])
    expect(remainingQuestionIds(['a'], [wrong('a'), wrong('a'), wrong('a')], true)).toEqual([])
  })

  it('runda sa svim netočnim odgovorima završava unutar granice zapisa', () => {
    const ids = Array.from({ length: 12 }, (_, index) => String(index))
    const attempts: Array<{ questionId: string; correct: boolean }> = []
    let next = remainingQuestionIds(ids, attempts, true)[0]
    while (next !== undefined) {
      attempts.push(wrong(next))
      next = remainingQuestionIds(ids, attempts, true)[0]
    }
    expect(attempts).toHaveLength(36)
    expect(attempts.length + 3).toBeLessThanOrEqual(MAX_ROUND_ATTEMPTS)
  })
})

describe('bodovi i valovi', () => {
  it('ponovljeno pitanje ne broji se kao novo znanje', () => {
    const marked = markRepeats([{ ...wrong('a'), mode: 'runner' }, { ...right('a'), mode: 'runner' }, { ...right('a'), mode: 'post_check' }])
    expect(marked.map((attempt) => attempt.repeat)).toEqual([false, true, false])
  })

  it('niz podiže bodove, a pogreška ga prekida', () => {
    const attempts = [true, true, false, true].map((correct) => ({ correct, repeat: false }))
    expect(answerPoints(attempts)).toEqual([100, 125, 0, 100])
  })

  it('deset pitanja prolazi kroz sva tri vala', () => {
    expect(Array.from({ length: 11 }, (_, index) => waveFor(index, 10))).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3])
  })

  it('popis pogrešaka raste i prazni se', () => {
    expect(updateMistakes(['a'], [right('a'), wrong('b'), { ...right('b'), repeat: true }])).toEqual(['b'])
  })
})
