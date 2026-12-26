import type { SupabaseClient } from '@supabase/supabase-js'
import { getGameQuestion } from './registry'
import { signGameManifest } from './signing'
import type { DailyLimit, GameManifest } from './types'

const ZONE = 'Europe/Zagreb'

/** Pomak Zagreba prema UTC-u u zadanom trenutku, u milisekundama. */
function offsetAt(time: number) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(time).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(time / 1000) * 1000
}

/** Početak današnjeg i sutrašnjeg dana po Zagrebu, ispravno i na dan pomicanja sata. */
export function zagrebDay(now = Date.now()) {
  const local = new Date(now + offsetAt(now))
  const midnight = (dayOffset: number) => {
    const wall = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset)
    return new Date(wall - offsetAt(wall - offsetAt(wall)))
  }
  return { start: midnight(0), end: midnight(1) }
}

type SessionRow = { id: string; status: string; manifest: GameManifest; checkpoint: { lockedAnswers?: Array<{ questionId?: string; answerId?: string }> } | null }

/** Prva današnja runda korisnika. Druga istodobno pokrenuta runda time gubi. */
export async function firstRoundToday(admin: SupabaseClient, userId: string, now = Date.now()): Promise<SessionRow | null> {
  const { data, error } = await admin.from('game_sessions').select('id,status,manifest,checkpoint')
    .eq('user_id', userId).gte('started_at', zagrebDay(now).start.toISOString())
    .order('started_at', { ascending: true }).order('id', { ascending: true }).limit(1)
  if (error) throw error
  return (data?.[0] as SessionRow | undefined) ?? null
}

/** Što učenik vidi kad je besplatna runda potrošena. Nedovršena se može nastaviti i na drugom uređaju. */
export function describeLimit(round: SessionRow, now = Date.now()): DailyLimit {
  const limit: DailyLimit = { code: 'daily_limit', nextRoundAt: zagrebDay(now).end.toISOString(), active: null }
  if (round.status !== 'active' || new Date(round.manifest.expiresAt).getTime() <= now) return limit
  const post = new Set(round.manifest.postCheck.map((question) => question.id))
  const attempts = (round.checkpoint?.lockedAnswers ?? []).flatMap(({ questionId, answerId }, sequence) => {
    const question = questionId ? getGameQuestion(questionId) : null
    if (!question || !answerId) return []
    return [{
      questionId: question.id, answerId, sequence, responseMs: 0, classification: 'learning' as const,
      mode: post.has(question.id) ? 'post_check' as const : 'runner' as const,
      verdict: { correct: answerId === question.correctAnswerId, correctAnswerId: question.correctAnswerId, explanation: question.explanation },
    }]
  })
  return { ...limit, active: { manifest: round.manifest, token: signGameManifest(round.manifest), attempts } }
}
