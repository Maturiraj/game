import { randomUUID } from 'node:crypto'
import { promptFingerprint as textFingerprint } from './hrv-registry'
import { getLaunchQuestions } from './registry'
import { isAboutSuffering } from './sensitive'
import { hashSeed, shuffledCopy } from './seeded'
import {
  GAME_RUNTIME_VERSION,
  HRV_CONTENT_VERSION,
  EXAM_BANK_VERSION,
  type GameAccessibility,
  type GameManifest,
  type GameQuestion,
  type PublicGameQuestion,
  type GameRecipe,
  type GameSubjectId,
} from './types'

export type CreateGameSessionInput = {
  subjectId?: GameSubjectId
  recipe: GameRecipe
  chapterSlug?: string | null
  conceptIds?: string[]
  errorQuestionIds?: string[]
  accessibility?: GameAccessibility
  seed?: number
  questionCount?: number
}

/** Otisak teksta briše znakove, pa bi u matematici izjednačio različite zadatke. */
function promptFingerprint(prompt: string) {
  return /[=√^\[²³]/.test(prompt) ? prompt.replace(/\s+/g, '') : textFingerprint(prompt)
}

function matchesConcept(question: GameQuestion, concepts: string[]) {
  return concepts.length === 0 || question.conceptIds.some((concept) => concepts.includes(concept))
}

function deduplicate<T extends { prompt: string }>(questions: T[]) {
  const seen = new Set<string>()
  return questions.filter((question) => {
    const key = promptFingerprint(question.prompt)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Izričit popis polja, da novo tajno polje nikad ne prođe samo od sebe. */
export function toPublicQuestion({ id, subjectId, conceptIds, chapterSlug, mode, prompt, answers, source }: GameQuestion): PublicGameQuestion {
  return { id, subjectId, conceptIds, chapterSlug, mode, prompt, answers, source }
}

export function buildCroatianGameManifest(input: CreateGameSessionInput): GameManifest {
  return buildGameManifest({ ...input, subjectId: 'hrv' })
}

export function buildGameManifest(input: CreateGameSessionInput): GameManifest {
  const subjectId = input.subjectId ?? 'hrv'
  const seed = input.seed ?? hashSeed(`${Date.now()}:${randomUUID()}`)
  const questionCount = Math.max(8, Math.min(12, Math.trunc(Number(input.questionCount ?? 10)) || 10))
  const isFlight = !input.accessibility?.reducedMotion && !input.accessibility?.semanticMode
  const approved = getLaunchQuestions(subjectId).filter((question) => !isFlight || !isAboutSuffering(question))
  const concepts = (input.conceptIds ?? []).filter(Boolean)
  const errorIds = new Set(input.errorQuestionIds ?? [])
  let restrictFallback = input.recipe === 'chapter_boost'

  let preferred = approved.filter((question) => matchesConcept(question, concepts))
  if (input.recipe === 'chapter_boost' && input.chapterSlug) {
    preferred = preferred.filter((question) => question.chapterSlug === input.chapterSlug)
  }
  if (input.recipe === 'mistake_review') {
    const mistakes = preferred.filter((question) => errorIds.has(question.id))
    const mistakeConcepts = new Set(mistakes.flatMap((question) => question.conceptIds))
    const related = preferred.filter((question) =>
      !errorIds.has(question.id) && question.conceptIds.some((concept) => mistakeConcepts.has(concept))
    )
    preferred = [...shuffledCopy(mistakes, `${seed}:mistakes`), ...shuffledCopy(related, `${seed}:related`)]
    // Ispitna banka nema koncepte, pa se runda pogrešaka dopunjava ostalim pitanjima predmeta.
    restrictFallback = subjectId === 'hrv' && mistakes.length > 0
  } else {
    preferred = shuffledCopy(preferred, `${seed}:preferred`)
  }

  const fallback = restrictFallback ? [] : shuffledCopy(
      approved.filter((question) => !preferred.some((preferredQuestion) => preferredQuestion.id === question.id)),
      `${seed}:fallback`
    )
  const questions = deduplicate([...preferred, ...fallback]).slice(0, questionCount)
  if (questions.length < 8) throw new Error('Nema dovoljno odobrenih pitanja za ovu rundu.')

  const sessionPromptKeys = new Set(questions.map((question) => promptFingerprint(question.prompt)))
  const usedInPostCheck = new Set<string>()
  const postCheck = questions.map((question, index) => {
    const alternative = shuffledCopy(
      approved.filter((candidate) =>
        !usedInPostCheck.has(candidate.id) &&
        !sessionPromptKeys.has(promptFingerprint(candidate.prompt)) &&
        candidate.conceptIds.some((concept) => question.conceptIds.includes(concept))
      ),
      `${seed}:post:${index}`
    )[0]
    if (!alternative) return null
    usedInPostCheck.add(alternative.id)
    const answers = shuffledCopy(alternative.answers, `${seed}:post-answers:${index}`)
    return toPublicQuestion({ ...alternative, answers, mode: 'post_check' })
  }).filter((question): question is NonNullable<typeof question> => Boolean(question)).slice(0, 3)

  const createdAt = new Date()
  const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000)
  return {
    id: randomUUID(),
    subjectId,
    recipe: input.recipe,
    seed,
    contentVersion: subjectId === 'hrv' ? HRV_CONTENT_VERSION : EXAM_BANK_VERSION,
    runtimeVersion: GAME_RUNTIME_VERSION,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    chapterSlug: input.chapterSlug ?? null,
    accessibility: input.accessibility ?? {},
    experimentVariant: 'runner',
    questions: questions.map((question, index) => toPublicQuestion({
      ...question,
      answers: shuffledCopy(question.answers, `${seed}:answers:${index}`),
    })),
    postCheck,
  }
}
