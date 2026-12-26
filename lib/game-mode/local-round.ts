import type { GameAttempt, GameManifest, GameSubjectId } from './types'

/** Podaci o rundi na uređaju. Pohrana može biti isključena, pa nijedan poziv ne smije srušiti igru. */
const ROUND_PREFIX = 'maturiraj:game:'
const activeKey = (userId: string) => `maturiraj:game-active:${userId}`
const mistakesKey = (subjectId: GameSubjectId) => `maturiraj:game-mistakes:${subjectId}`
const bestKey = (worldId: string) => `maturiraj:game-best:${worldId}`

export const sessionKey = (sessionId: string) => `${ROUND_PREFIX}${sessionId}`
export const checkpointKey = (sessionId: string) => `maturiraj:game-checkpoint:${sessionId}`
export const pendingKey = (sessionId: string) => `maturiraj:game-pending:${sessionId}`

export type { GameAttempt as StoredAttempt } from './types'
export type StoredRound = { manifest: GameManifest; token: string; result?: unknown }

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : JSON.parse(value) as T
  } catch { return fallback }
}

/** Vraća false kad uređaj ne dopušta spremanje. */
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export function removeLocal(key: string) { try { localStorage.removeItem(key) } catch { /* privatni način */ } }

const expired = (round: StoredRound | null) => !round?.manifest?.expiresAt || new Date(round.manifest.expiresAt).getTime() <= Date.now()

export function readRound(sessionId: string) { return read<StoredRound | null>(sessionKey(sessionId), null) }

/** Sprema novu rundu i čisti istekle, da se na uređaju ne gomilaju. */
export function rememberRound(userId: string, round: StoredRound) {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith(ROUND_PREFIX)).forEach((key) => {
      if (!expired(read<StoredRound | null>(key, null))) return
      const id = key.slice(ROUND_PREFIX.length)
      ;[key, checkpointKey(id), pendingKey(id)].forEach(removeLocal)
    })
  } catch { /* privatni način */ }
  writeLocal(activeKey(userId), round.manifest.id)
  return writeLocal(sessionKey(round.manifest.id), round)
}

/** Vraća na uređaj rundu koju poslužitelj još drži otvorenom. Noviji zapis na uređaju ima prednost. */
export function restoreRound(userId: string, round: StoredRound, attempts: GameAttempt[]) {
  const key = checkpointKey(round.manifest.id)
  const local = read<{ attempts?: unknown[] } | null>(key, null)
  if (attempts.length > (local?.attempts?.length ?? 0)) {
    const answeredAfter = attempts.filter((attempt) => attempt.mode === 'post_check').length
    writeLocal(key, { postIndex: Math.max(0, answeredAfter - 1), phase: answeredAfter ? 'post_check' : 'feedback', attempts, flightPoints: 0 })
  }
  return rememberRound(userId, round)
}

/** Prekinuta, nedovršena runda ovog korisnika s barem jednim odgovorom. */
export function readActiveRound(userId: string): string | null {
  const id = read<string | null>(activeKey(userId), null)
  if (!id) return null
  const round = readRound(id)
  const checkpoint = read<{ attempts?: unknown[] } | null>(checkpointKey(id), null)
  return !expired(round) && !round?.result && checkpoint?.attempts?.length ? id : null
}

export function readMistakes(subjectId: GameSubjectId): string[] {
  const value = read<unknown>(mistakesKey(subjectId), [])
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
}
export function writeMistakes(subjectId: GameSubjectId, ids: string[]) { writeLocal(mistakesKey(subjectId), ids) }

export function saveBestScore(worldId: string, score: number) {
  const previous = Number(read<number>(bestKey(worldId), 0)) || 0
  if (score > previous) writeLocal(bestKey(worldId), score)
  return { best: Math.max(previous, score), isRecord: score > previous }
}
