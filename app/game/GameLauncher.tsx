'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/hooks/useAuth'
import { readActiveRound, readMistakes, rememberRound, restoreRound } from '@/lib/game-mode/local-round'
import type { DailyLimit, GameRecipe } from '@/lib/game-mode/types'
import { GAME_WORLDS, getWorldForSubject, WORLD_LEAD } from '@/lib/game-mode/worlds'
import { trackEvent } from '@/lib/analytics/tracker'

const RECIPES: Array<{ id: GameRecipe; title: string; description: string; icon: string }> = [
  { id: 'quick_review', title: 'Brzo ponavljanje', description: '10 pitanja, oko 5 minuta', icon: '⚡' },
  { id: 'mistake_review', title: 'Ponovi pogreške', description: 'Pitanja na kojima si zapeo ili zapela', icon: '↻' },
  { id: 'chapter_boost', title: 'Chapter Boost', description: 'Pitanja iz otvorenog poglavlja', icon: '📖' },
]

function legacyErrorIds() {
  try {
    const data = JSON.parse(localStorage.getItem('discere_hrv_user') || '{}')
    return Object.values(data.errorTracker || {}).flatMap((entry: any) =>
      entry?.examKey != null && entry?.qid != null ? [`hrv:discere:${entry.examKey}:${entry.qid}`] : []
    )
  } catch {
    return []
  }
}

function untilText(iso: string) {
  const minutes = Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 60000))
  return minutes < 60 ? `za ${minutes} min` : `za ${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export default function GameLauncher({ worldId, initialRecipe, chapterSlug }: { worldId: string; initialRecipe?: string; chapterSlug?: string }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const world = GAME_WORLDS.find((item) => item.id === worldId) ?? GAME_WORLDS[0]
  const recipes = RECIPES.filter((item) => world.recipes.includes(item.id))
  const defaultRecipe: GameRecipe = recipes.some((recipe) => recipe.id === initialRecipe) ? initialRecipe as GameRecipe : chapterSlug && world.recipes.includes('chapter_boost') ? 'chapter_boost' : 'quick_review'
  const [recipe, setRecipe] = useState<GameRecipe>(defaultRecipe)
  const [mistakes, setMistakes] = useState<string[]>([])
  const [activeRound, setActiveRound] = useState<string | null>(null)
  const [motorAssist, setMotorAssist] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [semanticMode, setSemanticMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState<DailyLimit | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMistakes([...new Set([...readMistakes(world.subjectId), ...(world.subjectId === 'hrv' ? legacyErrorIds() : [])])])
      setActiveRound(user ? readActiveRound(user.id) : null)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setReducedMotion(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [world.subjectId, user])

  function unavailable(id: GameRecipe) {
    if (id === 'chapter_boost' && !chapterSlug) return 'Pokreće se iz hrvatske skripte'
    if (id === 'mistake_review' && mistakes.length === 0) return 'Otključava se nakon prve pogreške'
    return ''
  }
  const chosenRecipe = unavailable(recipe) ? 'quick_review' : recipe

  async function start() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/game/sessions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: world.subjectId, recipe: chosenRecipe, chapterSlug: chosenRecipe === 'chapter_boost' ? chapterSlug : null,
          errorQuestionIds: chosenRecipe === 'mistake_review' ? mistakes : [],
          accessibility: { motorAssist, reducedMotion, semanticMode },
        }),
      })
      const payload = await response.json()
      if (response.status === 403 && payload.code === 'daily_limit') { setLimit(payload); return }
      if (!response.ok) throw new Error(payload.error || 'Runda nije pokrenuta.')
      trackEvent({ name: 'game_session_started', meta: { subject: world.subjectId, recipe: chosenRecipe, variant: payload.manifest.experimentVariant, question_count: payload.manifest.questions.length } })
      if (!rememberRound(user.id, payload)) throw new Error('Preglednik ne dopušta spremanje runde. Isključi privatni način ili oslobodi prostor.')
      router.push(`/game/runner/${payload.manifest.id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Runda nije pokrenuta.')
    } finally {
      setLoading(false)
    }
  }

  function resume(active: NonNullable<DailyLimit['active']>) {
    if (user && restoreRound(user.id, { manifest: active.manifest, token: active.token }, active.attempts)) router.push(`/game/runner/${active.manifest.id}`)
    else setError('Preglednik ne dopušta spremanje runde.')
  }

  if (authLoading) return <main className="gm-shell"><p>Učitavanje…</p></main>
  if (!user) return <main className="gm-shell"><section className="gm-panel"><h1>Prijavi se za Game Mode</h1><a className="gm-primary" href={`/prijava?redirect=${encodeURIComponent(`/game?world=${world.id}`)}`}>Prijava</a></section></main>

  if (limit) return <main className="gm-shell"><section className="gm-launch gm-limit">
    <a className="gm-back" href="/game">‹ Svi predmeti</a>
    <h1>{limit.active ? 'Današnja runda te čeka' : 'Za danas je gotovo'}</h1>
    <p className="gm-lead">Besplatan račun ima jednu rundu dnevno. Nova stiže u ponoć, {untilText(limit.nextRoundAt)}.</p>
    {limit.active && <button type="button" className="gm-primary" onClick={() => resume(limit.active!)}>Nastavi rundu: {getWorldForSubject(limit.active.manifest.subjectId)?.subjectName}</button>}
    <div className="gm-offer"><h2>Igraj bez ograničenja</h2><p>Standard i Pro imaju neograničen broj rundi u svim predmetima i objašnjenje uz svaki odgovor.</p><a className={limit.active ? 'gm-secondary' : 'gm-primary'} href="/pretplata">Pogledaj Standard</a></div>
    {error && <p className="gm-error" role="alert">{error}</p>}
  </section></main>

  return <main className="gm-shell">
    <section className="gm-launch">
      <a className="gm-back" href="/game">‹ Svi predmeti</a>
      <p className="gm-eyebrow">{world.subjectName}</p>
      <h1>{world.title}</h1>
      <p className="gm-lead">{WORLD_LEAD}</p>
      {activeRound && <a className="gm-resume" href={`/game/runner/${activeRound}`}>Nastavi prekinutu rundu</a>}
      <div className="gm-recipes" role="radiogroup" aria-label="Vrsta runde">
        {recipes.map((item) => <button key={item.id} type="button" role="radio" aria-checked={chosenRecipe === item.id} className={`gm-recipe ${chosenRecipe === item.id ? 'is-selected' : ''}`} onClick={() => setRecipe(item.id)} disabled={Boolean(unavailable(item.id))}>
          <span aria-hidden="true">{item.icon}</span><strong>{item.title}</strong><small>{unavailable(item.id) || item.description}</small>
        </button>)}
      </div>
      <fieldset className="gm-access"><legend>Pristupačnost</legend>
        <label><input type="checkbox" checked={motorAssist} onChange={(event) => setMotorAssist(event.target.checked)} /> Sporiji let i manje prepreka</label>
        <label><input type="checkbox" checked={reducedMotion} onChange={(event) => setReducedMotion(event.target.checked)} /> Bez akcijske animacije</label>
        <label><input type="checkbox" checked={semanticMode} onChange={(event) => setSemanticMode(event.target.checked)} /> Samo kviz</label>
      </fieldset>
      {error && <p className="gm-error" role="alert">{error}</p>}
      <button className="gm-primary" type="button" onClick={start} disabled={loading}>{loading ? 'Pripremam rundu…' : 'Pokreni rundu'}</button>
      <p className="gm-note">8 – 12 pitanja · možeš izaći u svakom trenutku · ista vrijednost u svim načinima</p>
    </section>
  </main>
}
