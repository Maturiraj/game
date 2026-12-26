import { loadUserTier } from '@/lib/billing/subscriptions'
import type { AnswerVerdict, ExplanationAccess, GameQuestion } from './types'

/** Plan učenika. `unknown` znači da ga baza nije potvrdila, pa se ne nudi kupnja. */
export async function gamePlan(userId: string): Promise<'paid' | 'free' | 'unknown'> {
  try {
    return await loadUserTier(userId) === 'free' ? 'free' : 'paid'
  } catch (error) {
    // Vlastiti plaćeni plan može biti potvrđen i kad provjera obiteljskog ne uspije.
    const known = (error as { knownTier?: string } | null)?.knownTier
    if (known === 'starter' || known === 'pro') return 'paid'
    console.error('[game] plan nije pročitan', error)
    return 'unknown'
  }
}

/** Objašnjenja su u Standardu i Prou. */
export async function explanationAccess(userId: string): Promise<ExplanationAccess> {
  const plan = await gamePlan(userId)
  return plan === 'paid' ? 'full' : plan === 'free' ? 'locked' : 'unavailable'
}

/** Jedino mjesto koje rješenje šalje pregledniku. Bez pristupa tekst objašnjenja ne napušta poslužitelj. */
export function toVerdict(question: GameQuestion, correct: boolean, access: ExplanationAccess): AnswerVerdict {
  return { correct, correctAnswerId: question.correctAnswerId, explanationAccess: access, ...(access === 'full' && { explanation: question.explanation }) }
}
