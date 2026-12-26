'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/hooks/useAuth'
import { readActiveRound, readMistakes, rememberRound } from '@/lib/game-mode/local-round'
import type { GameRecipe } from '@/lib/game-mode/types'
import { GAME_WORLDS } from '@/lib/game-mode/worlds'
import { trackEvent } from '@/lib/analytics/tracker'

const RECIPES: Array<{ id: GameRecipe; title: string; description: string; icon: string }> = [
  { id: 'quick_review', title: 'Brzo ponavljanje', description: '10 pitanja, oko 5 minuta', icon: '⚡' },
  { id: 'mistake_review', title: 'Ponovi pogreške', description: 'Pogrešna pitanja iz svih tema i srodni koncepti', icon: '↻' },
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

export default function GameLauncher({ worldId, initialRecipe, chapterSlug }: { worldId: string; initialRecipe?: string; chapterSlug?: string }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const world = GAME_WORLDS.find((item) => item.id === worldId) ?? GAME_WORLDS[0]
  const recipes = RECIPES.filter((item) => world.recipes.includes(item.id))
  const defaultRecipe: GameRecipe = recipes.some((recipe) => recipe.id === initialRecipe) ? initialRecipe as GameRecipe : chapterSlug && world.recipes.includes('chapter_boost') ? 'chapter_boost' : 'quick_review'
  const [recipe, setRecipe] = useState<GameRecipe>(defaultRecipe)
  const [topicId, setTopicId] = useState(world.topics[0]?.id ?? null)
  const [mistakes, setMistakes] = useState<string[]>([])
  const [activeRound, setActiveRound] = useState<string | null>(null)
  const [motorAssist, setMotorAssist] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [semanticMode, setSemanticMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMistakes(readMistakes(world.subjectId))
      setActiveRound(user ? readActiveRound(user.id) : null)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setReducedMotion(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [world.subjectId, user])

  function unavailable(id: GameRecipe) {
    if (id === 'chapter_boost' && !chapterSlug) return 'Pokreće se iz hrvatske skripte'
    if (id === 'mistake_review' && world.returnMistakes && mistakes.length === 0) return 'Otključava se nakon prve pogreške'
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
          subjectId: world.subjectId, topicId, recipe: chosenRecipe, chapterSlug: chosenRecipe === 'chapter_boost' ? chapterSlug : null,
          errorQuestionIds: chosenRecipe !== 'mistake_review' ? [] : world.returnMistakes ? mistakes : legacyErrorIds(),
          accessibility: { motorAssist, reducedMotion, semanticMode },
        }),
      })
      const payload = await response.json()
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

  if (authLoading) return <main className="gm-shell"><p>Učitavanje…</p></main>
  if (!user) return <main className="gm-shell"><section className="gm-panel"><h1>Prijavi se za Game Mode</h1><a className="gm-primary" href={`/prijava?redirect=${encodeURIComponent(`/game?world=${world.id}`)}`}>Prijava</a></section></main>

  return <main className="gm-shell">
    <section className="gm-launch">
      <nav className="gm-worlds" aria-label="Predmet">
        {GAME_WORLDS.map((item) => <a key={item.id} href={`/game?world=${item.id}`} aria-current={item.id === world.id ? 'page' : undefined}><strong>{item.title}</strong><span>{item.subjectName}</span></a>)}
      </nav>
      <h1>{world.title}</h1>
      <p className="gm-lead">{world.lead}</p>
      {activeRound && <a className="gm-resume" href={`/game/runner/${activeRound}`}>Nastavi prekinutu rundu</a>}
      {world.topics.length > 0 && <div className="gm-topics" role="radiogroup" aria-label="Tema">
        {world.topics.map((topic) => <button key={topic.id} type="button" role="radio" aria-checked={topicId === topic.id} className={`gm-recipe ${topicId === topic.id ? 'is-selected' : ''}`} onClick={() => setTopicId(topic.id)} disabled={chosenRecipe === 'mistake_review'}><strong>{topic.title}</strong><small>{topic.description}</small></button>)}
      </div>}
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
