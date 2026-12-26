import 'server-only'
import { nameAnswers } from './explanation'
import { EXAM_BANK, type ExamBankRow } from './exam-bank'
import { getCroatianQuestionRegistry, getLaunchCroatianQuestions } from './hrv-registry'
import { GAME_SUBJECTS, type GameQuestion, type GameSubjectId } from './types'

const TERMS: Record<string, string> = { I: '1. rok', II: '2. rok', Z: 'zimski rok' }
const LEVELS: Record<string, string> = { A: 'viša razina', B: 'osnovna razina' }

function examLabel(term: string, number: number) {
  const [round, level] = term.split('-')
  return ['Državna matura', TERMS[round], LEVELS[level], `zadatak ${number}`].filter(Boolean).join(', ')
}

function toQuestion(subjectId: GameSubjectId, [year, term, number, prompt, answers, key, explanation = '', topic = 'ispiti']: ExamBankRow): GameQuestion {
  const options = answers.map((text, index) => ({ id: String.fromCharCode(65 + index), text }))
  return {
    id: `${subjectId}:ncvvo:${year}-${term}:${number}`,
    sourceQuestionId: String(number),
    sourceExamKey: `${year}-${term}`,
    subjectId,
    topicId: topic,
    conceptIds: [`${subjectId}.${topic}`],
    chapterSlug: null,
    mode: 'runner',
    prompt,
    answers: options,
    correctAnswerId: key,
    explanation: nameAnswers(explanation, options),
    source: { kind: 'official_exam', year, examLabel: examLabel(term, number) },
    reviewStatus: 'approved',
    runnerEligibility: { eligible: true, reason: 'self_contained' },
  }
}

const banks = new Map<GameSubjectId, GameQuestion[]>()

function bank(subjectId: GameSubjectId) {
  const cached = banks.get(subjectId)
  if (cached) return cached
  const questions = (EXAM_BANK[subjectId] ?? []).map((row) => toQuestion(subjectId, row))
  banks.set(subjectId, questions)
  return questions
}

let croatian: Map<string, GameQuestion> | null = null

function croatianById() {
  croatian ??= new Map(getCroatianQuestionRegistry().map((question) => [question.id, { ...question, explanation: nameAnswers(question.explanation, question.answers) }]))
  return croatian
}

/** Jedino mjesto na kojem se predmet spaja sa svojim pitanjima. */
export function getLaunchQuestions(subjectId: GameSubjectId): GameQuestion[] {
  return subjectId === 'hrv' ? getLaunchCroatianQuestions().map((question) => croatianById().get(question.id)!) : bank(subjectId)
}

export function getGameQuestion(id: string): GameQuestion | null {
  const subjectId = GAME_SUBJECTS.find((subject) => id.startsWith(`${subject}:`))
  if (!subjectId) return null
  return subjectId === 'hrv' ? croatianById().get(id) ?? null : bank(subjectId).find((question) => question.id === id) ?? null
}
