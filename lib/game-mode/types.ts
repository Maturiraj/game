export type GameRecipe = 'quick_review' | 'mistake_review' | 'chapter_boost'
export type GameQuestionMode = 'runner' | 'classic_quiz' | 'post_check'
export type ReviewStatus = 'candidate' | 'approved' | 'rejected' | 'flagged'

export type GameSubjectId = 'hrv' | 'pov'
export type GameDifficulty = 1 | 2 | 3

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
    kind: 'official_exam' | 'maturiraj_script' | 'verified_reference'
    year?: number
    examLabel?: string
    scriptSlug?: string
    /** Izvor na kojem su provjereni činjenica, točan odgovor i objašnjenje. */
    reference?: { title: string; url: string }
  }
  reviewStatus: ReviewStatus
  runnerEligibility: { eligible: boolean; reason: string }
  /** Određuje val u kojem se pitanje pojavljuje. */
  difficulty?: GameDifficulty
  /** Tema stradanja: igra ne slavi pogodak iskrama i zvukom. */
  sober?: boolean
}

export type CroatianGameQuestion = GameQuestion & { subjectId: 'hrv' }
export type HistoryGameQuestion = GameQuestion & { subjectId: 'pov'; difficulty: GameDifficulty }

export type GameAccessibility = {
  motorAssist?: boolean
  reducedMotion?: boolean
  semanticMode?: boolean
}

export type GameManifest = {
  id: string
  subjectId: GameSubjectId
  topicId: string | null
  recipe: GameRecipe
  seed: number
  contentVersion: string
  runtimeVersion: string
  createdAt: string
  expiresAt: string
  chapterSlug: string | null
  accessibility: GameAccessibility
  experimentVariant: 'control' | 'runner'
  questions: GameQuestion[]
  postCheck: GameQuestion[]
}

export const HRV_CONTENT_VERSION = 'hrv-discere-v1'
export const POV_CONTENT_VERSION = 'pov-zracna-fronta-v1'
export const GAME_RUNTIME_VERSION = 'runner-v1'
