import { NextResponse } from 'next/server'
import { isGameModeEnabled } from '@/lib/config/featureFlags'
import { getGameQuestion } from '@/lib/game-mode/registry'
import { requireGameUser } from '@/lib/game-mode/server'
import { verifyGameManifest } from '@/lib/game-mode/signing'
import type { AnswerVerdict } from '@/lib/game-mode/types'
import { canonicalAnswerIsCorrect } from '@/lib/learning/hrv-engine'

const PRIVATE = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }

/** Rješenje ne putuje s rundom. Otkriva se tek za pitanje iz te runde na koje je stigao odgovor. */
export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  if (!isGameModeEnabled()) return NextResponse.json({ error: 'Game Mode nije omogućen.' }, { status: 404 })
  const user = await requireGameUser()
  if (!user) return NextResponse.json({ error: 'Potrebna je prijava.' }, { status: 401 })
  try {
    const { sessionId } = await context.params
    const body = await request.json()
    const manifest = verifyGameManifest(String(body.token ?? ''))
    if (manifest.id !== sessionId) return NextResponse.json({ error: 'Sesija se ne podudara.' }, { status: 400 })
    const shown = [...manifest.questions, ...manifest.postCheck].find((question) => question.id === body.questionId)
    const question = shown && getGameQuestion(shown.id)
    if (!question || !question.answers.some((answer) => answer.id === body.answerId)) {
      return NextResponse.json({ error: 'Neispravan odgovor.' }, { status: 400 })
    }
    const verdict: AnswerVerdict = {
      correct: canonicalAnswerIsCorrect(question.correctAnswerId, body.answerId),
      correctAnswerId: question.correctAnswerId,
      explanation: question.explanation,
    }
    return NextResponse.json(verdict, { headers: PRIVATE })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Odgovor nije provjeren.' }, { status: 400 })
  }
}
