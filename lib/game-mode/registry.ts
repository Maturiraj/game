import { getCroatianQuestion, getLaunchCroatianQuestions } from './hrv-registry'
import { getHistoryQuestionRegistry, getLaunchHistoryQuestions } from './pov-registry'
import type { GameQuestion, GameSubjectId } from './types'

/** Jedino mjesto na kojem se predmet spaja sa svojim pitanjima. */
export function getLaunchQuestions(subjectId: GameSubjectId, topicId?: string | null): GameQuestion[] {
  return subjectId === 'pov' ? getLaunchHistoryQuestions(topicId) : getLaunchCroatianQuestions()
}

export function getGameQuestion(id: string): GameQuestion | null {
  if (id.startsWith('pov:')) return getHistoryQuestionRegistry().find((question) => question.id === id) ?? null
  return getCroatianQuestion(id)
}
