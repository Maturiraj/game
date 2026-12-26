'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/hooks/useAuth'
import { readActiveRound } from '@/lib/game-mode/local-round'
import { GAME_WORLDS, type FlightTheme } from '@/lib/game-mode/worlds'
import { paintCraft } from './runner/[sessionId]/world-art'

function CraftIcon({ theme }: { theme: FlightTheme }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) paintCraft(ref.current, theme) }, [theme])
  return <canvas ref={ref} width={128} height={96} className="gm-craft" aria-hidden="true" />
}

export default function SubjectMenu() {
  const { user } = useAuth()
  const [activeRound, setActiveRound] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setActiveRound(user ? readActiveRound(user.id) : null), 0)
    return () => window.clearTimeout(timer)
  }, [user])

  return <main className="gm-shell">
    <section className="gm-launch">
      <h1>Odaberi predmet</h1>
      <p className="gm-lead">Kratke igre s pitanjima s prošlih matura.</p>
      {activeRound && <a className="gm-resume" href={`/game/runner/${activeRound}`}>Nastavi prekinutu rundu</a>}
      <ul className="gm-subjects">
        {GAME_WORLDS.map((world) => <li key={world.id}><a href={`/game?world=${world.id}`} style={{ borderLeftColor: `rgb(${world.flight.waves[0].glow})` }}><CraftIcon key={world.id} theme={world.flight} /><span className="gm-subject-text"><strong>{world.subjectName}</strong><span>{world.title}</span></span></a></li>)}
      </ul>
    </section>
  </main>
}
