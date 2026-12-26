/** Koliko se puta netočno pitanje najviše vraća u istoj rundi. */
export const MAX_RETURNS = 2
/** Koliko drugih pitanja dođe prije nego što se netočno vrati. */
export const RETURN_GAP = 2

/** Zapisa po rundi: 12 pitanja s dva povratka i tri provjere na kraju. */
export const MAX_ROUND_ATTEMPTS = 12 * (1 + MAX_RETURNS) + 3

type AnsweredQuestion = { questionId: string; correct: boolean }

/**
 * Red pitanja koja još čekaju, izveden samo iz dosadašnjih odgovora. Zato se runda
 * nakon osvježavanja stranice nastavlja točno ondje gdje je stala.
 */
export function remainingQuestionIds(questionIds: string[], answered: AnsweredQuestion[], returnMistakes: boolean) {
  const queue = [...questionIds]
  const returns = new Map<string, number>()
  for (const { questionId, correct } of answered) {
    const position = queue.indexOf(questionId)
    if (position < 0) continue
    queue.splice(position, 1)
    const returned = returns.get(questionId) ?? 0
    if (correct || !returnMistakes || returned >= MAX_RETURNS) continue
    returns.set(questionId, returned + 1)
    queue.splice(Math.min(RETURN_GAP, queue.length), 0, questionId)
  }
  return queue
}

/** Za znanje se broji samo prvi odgovor. Povratak je vježba nakon pročitanog objašnjenja. */
export function markRepeats<T extends { questionId: string; mode: string }>(attempts: T[]): Array<T & { repeat: boolean }> {
  const seen = new Set<string>()
  return attempts.map((attempt) => {
    const key = `${attempt.mode}:${attempt.questionId}`
    const repeat = seen.has(key)
    seen.add(key)
    return { ...attempt, repeat }
  })
}

export const WAVE_COUNT = 3

/** Val (1–3) za pitanje na zadanom mjestu u rundi. Vraćena pitanja ostaju u trenutačnom valu. */
export function waveFor(position: number, total: number) {
  if (total <= 0) return 1
  return Math.min(WAVE_COUNT, Math.floor((position / total) * WAVE_COUNT) + 1)
}

/** Bodovi za odgovore. Ne ovise o vremenu ni o načinu igranja. */
export function answerPoints(attempts: Array<{ correct: boolean; repeat: boolean }>) {
  let streak = 0
  return attempts.map(({ correct, repeat }) => {
    if (repeat) return correct ? 50 : 0
    streak = correct ? streak + 1 : 0
    return correct ? 100 + Math.min(streak - 1, 4) * 25 : 0
  })
}

/** Popis za „Ponovi pogreške”: prvi netočan odgovor dodaje pitanje, a točan ga briše. */
export function updateMistakes(previous: string[], verified: Array<{ questionId: string; correct: boolean; repeat?: boolean }>) {
  const mistakes = new Set(previous)
  verified.filter((attempt) => !attempt.repeat).forEach(({ questionId, correct }) => {
    if (correct) mistakes.delete(questionId)
    else mistakes.add(questionId)
  })
  return [...mistakes].slice(-200)
}
