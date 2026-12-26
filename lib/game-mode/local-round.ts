import type { GameSubjectId } from './types'

/** Podaci o rundi na uređaju. Pohrana može biti isključena, pa nijedan poziv ne smije srušiti igru. */
const ACTIVE = 'maturiraj:game-active'
const mistakesKey = (subjectId: GameSubjectId) => `maturiraj:game-mistakes:${subjectId}`
const bestKey = (worldId: string) => `maturiraj:game-best:${worldId}`

export const sessionKey = (sessionId: string) => `maturiraj:game:${sessionId}`
export const checkpointKey = (sessionId: string) => `maturiraj:game-checkpoint:${sessionId}`
export const pendingKey = (sessionId: string) => `maturiraj:game-pending:${sessionId}`

function read<T>(storage: () => Storage, key: string, fallback: T): T {
  try {
    const value = storage().getItem(key)
    return value === null ? fallback : JSON.parse(value) as T
  } catch { return fallback }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try { storage().setItem(key, JSON.stringify(value)) } catch { /* privatni način */ }
}

export function rememberActiveRound(sessionId: string) { write(() => sessionStorage, ACTIVE, sessionId) }
export function forgetActiveRound() { try { sessionStorage.removeItem(ACTIVE) } catch { /* privatni način */ } }

/** Prekinuta runda s barem jednim odgovorom i važećom sesijom. */
export function readActiveRound(): string | null {
  const id = read<string | null>(() => sessionStorage, ACTIVE, null)
  if (!id) return null
  const stored = read<{ manifest?: { expiresAt?: string } } | null>(() => sessionStorage, sessionKey(id), null)
  const checkpoint = read<{ attempts?: unknown[] } | null>(() => localStorage, checkpointKey(id), null)
  if (!stored?.manifest?.expiresAt || !checkpoint?.attempts?.length) return null
  return new Date(stored.manifest.expiresAt).getTime() > Date.now() ? id : null
}

export function readMistakes(subjectId: GameSubjectId): string[] {
  const value = read<unknown>(() => localStorage, mistakesKey(subjectId), [])
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
}
export function writeMistakes(subjectId: GameSubjectId, ids: string[]) { write(() => localStorage, mistakesKey(subjectId), ids) }

export function saveBestScore(worldId: string, score: number) {
  const previous = Number(read<number>(() => localStorage, bestKey(worldId), 0)) || 0
  if (score > previous) write(() => localStorage, bestKey(worldId), score)
  return { best: Math.max(previous, score), isRecord: score > previous }
}
