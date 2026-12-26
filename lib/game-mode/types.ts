export type GameRecipe = 'quick_review' | 'mistake_review' | 'chapter_boost'
export type GameQuestionMode = 'runner' | 'classic_quiz' | 'post_check'
export type ReviewStatus = 'candidate' | 'approved' | 'rejected' | 'flagged'

/** Predmeti koje igra poznaje. Dostupan je samo onaj koji ima svijet i pitanja. */
export const GAME_SUBJECTS = ['hrv', 'mat', 'eng', 'pov', 'geo', 'bio', 'kem', 'fiz', 'soc', 'psi', 'pig', 'fil', 'inf', 'eti', 'vje', 'gla'] as const
export type GameSubjectId = (typeof GAME_SUBJECTS)[number]

export type GameQuestion = {
  id: string
  sourceQuestionId: string
  sourceExamKey: string
  subjectId: GameSubjectId
  topicId: string
  conceptIds: string[]
  chapterSlug: string | null
  mode: GameQuestionMode
  prompt: string
  answers: Array<{ id: string; text: string }>
  correctAnswerId: string
  explanation: string
  source: {
    kind: 'official_exam' | 'maturiraj_script'
    year?: number
    examLabel?: string
    scriptSlug?: string
  }
  reviewStatus: ReviewStatus
  runnerEligibility: { eligible: boolean; reason: string }
}

export type CroatianGameQuestion = GameQuestion & { subjectId: 'hrv' }

/** Dio pitanja koji smije u preglednik. Rješenje i objašnjenje stižu tek nakon odgovora. */
export type PublicGameQuestion = Pick<GameQuestion, 'id' | 'subjectId' | 'conceptIds' | 'chapterSlug' | 'mode' | 'prompt' | 'answers' | 'source'>

/** `locked`: objašnjenje je u plaćenom planu. `unavailable`: plan se trenutačno ne može provjeriti. */
export type ExplanationAccess = 'full' | 'locked' | 'unavailable'

export type AnswerVerdict = { correct: boolean; correctAnswerId: string; explanationAccess: ExplanationAccess; explanation?: string }

export type GameAttempt = { questionId: string; answerId: string; mode: 'runner' | 'post_check'; classification: 'learning'; responseMs: number; sequence: number; verdict: AnswerVerdict }

export type GameAccessibility = {
  motorAssist?: boolean
  reducedMotion?: boolean
  semanticMode?: boolean
}

export type GameManifest = {
  id: string
  subjectId: GameSubjectId
  recipe: GameRecipe
  seed: number
  contentVersion: string
  runtimeVersion: string
  createdAt: string
  expiresAt: string
  chapterSlug: string | null
  accessibility: GameAccessibility
  experimentVariant: 'control' | 'runner'
  questions: PublicGameQuestion[]
  postCheck: PublicGameQuestion[]
}

export type DailyLimit = {
  code: 'daily_limit'
  nextRoundAt: string
  active: { manifest: GameManifest; token: string; attempts: GameAttempt[] } | null
}

export const HRV_CONTENT_VERSION = 'hrv-discere-v1'
export const EXAM_BANK_VERSION = 'ncvvo-v1'
export const GAME_RUNTIME_VERSION = 'runner-v1'
