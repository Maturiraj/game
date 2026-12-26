import { HISTORY_QUESTIONS, HISTORY_REFERENCES, type HistoryQuestionRow } from './pov-questions'
import type { HistoryGameQuestion } from './types'

const ANSWER_IDS = ['A', 'B', 'C'] as const

export function toHistoryQuestion(row: HistoryQuestionRow): HistoryGameQuestion {
  const eligible = row.reviewStatus === 'approved'
  return {
    id: `pov:zracna-fronta:${row.slug}`,
    sourceQuestionId: row.slug,
    sourceExamKey: 'zracna-fronta',
    subjectId: 'pov',
    topicId: row.topicId,
    conceptIds: [row.concept],
    chapterSlug: null,
    mode: 'runner',
    prompt: row.prompt,
    answers: row.answers.map((text, index) => ({ id: ANSWER_IDS[index], text })),
    correctAnswerId: 'A',
    explanation: row.explanation,
    source: { kind: 'verified_reference', reference: HISTORY_REFERENCES[row.reference] },
    reviewStatus: row.reviewStatus,
    runnerEligibility: { eligible, reason: eligible ? 'verified_reference' : 'not_reviewed' },
    difficulty: row.difficulty,
    ...(row.sober ? { sober: true } : {}),
  }
}

const registry = HISTORY_QUESTIONS.map(toHistoryQuestion)

export function getHistoryQuestionRegistry() {
  return registry
}

export function getLaunchHistoryQuestions(topicId?: string | null) {
  return registry.filter((question) =>
    question.reviewStatus === 'approved' && question.runnerEligibility.eligible && (!topicId || question.topicId === topicId)
  )
}
