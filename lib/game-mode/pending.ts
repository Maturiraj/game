const PREFIX = 'maturiraj:game-pending:'
// 404 ne briše: sesija se za ovog korisnika možda samo trenutačno ne vidi.
const RETRY_LATER = new Set([401, 404, 408, 429])

/** Šalje rezultate koji prije nisu prošli. Trajno odbijeni se brišu, ostali čekaju sljedeće otvaranje. Vraća je li koji istekao. */
export async function sendPendingResults(userId: string) {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((key) => key.startsWith(PREFIX))
  let expired = false
  for (const key of keys) {
    const sessionId = key.slice(PREFIX.length)
    try {
      const pending = JSON.parse(localStorage.getItem(key) ?? 'null')
      // Bez vlasnika se ne zna čiji je rezultat, pa se ne šalje.
      if (pending?.userId !== userId) continue
      const response = await fetch(`/api/game/sessions/${sessionId}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: pending.token, attempts: pending.attempts }) })
      const rejected = response.status >= 400 && response.status < 500 && !RETRY_LATER.has(response.status)
      if (!response.ok && !rejected) continue
      localStorage.removeItem(key)
      localStorage.removeItem(`maturiraj:game-checkpoint:${sessionId}`)
      if (response.status === 410) expired = true
    } catch {
      // Mreža ili oštećen zapis: ostaje na uređaju.
    }
  }
  return expired
}
