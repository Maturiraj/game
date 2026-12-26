const PREFIX = 'maturiraj:game-pending:'
const RETRY_LATER = new Set([401, 408, 429])

/** Šalje rezultate koji prije nisu prošli. Trajno odbijeni se brišu, ostali čekaju sljedeće otvaranje. */
export async function sendPendingResults(userId: string) {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((key) => key.startsWith(PREFIX))
  for (const key of keys) {
    const sessionId = key.slice(PREFIX.length)
    try {
      const pending = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (!pending || (pending.userId && pending.userId !== userId)) continue
      const response = await fetch(`/api/game/sessions/${sessionId}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: pending.token, attempts: pending.attempts }) })
      const rejected = response.status >= 400 && response.status < 500 && !RETRY_LATER.has(response.status)
      if (!response.ok && !rejected) continue
      localStorage.removeItem(key)
      localStorage.removeItem(`maturiraj:game-checkpoint:${sessionId}`)
    } catch {
      // Mreža ili oštećen zapis: ostaje na uređaju.
    }
  }
}
