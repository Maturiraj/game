import { NextResponse } from 'next/server'
import { isGameModeEnabled } from '@/lib/config/featureFlags'
import { explanationAccess, toVerdict } from '@/lib/game-mode/plan'
import { getGameQuestion } from '@/lib/game-mode/registry'
import { requireGameUser } from '@/lib/game-mode/server'
import { verifyGameManifest } from '@/lib/game-mode/signing'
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
    const correct = canonicalAnswerIsCorrect(question.correctAnswerId, body.answerId)
    return NextResponse.json(toVerdict(question, correct, await explanationAccess(user.id)), { headers: PRIVATE })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Odgovor nije provjeren.' }, { status: 400 })
  }
}
