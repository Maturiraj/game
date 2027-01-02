'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/hooks/useAuth'
import { readActiveRound } from '@/lib/game-mode/local-round'
import { GAME_WORLDS } from '@/lib/game-mode/worlds'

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
        {GAME_WORLDS.map((world) => <li key={world.id}><a href={`/game?world=${world.id}`} style={{ borderLeftColor: `rgb(${world.flight.waves[0].glow})` }}><strong>{world.subjectName}</strong><span>{world.title}</span></a></li>)}
      </ul>
    </section>
  </main>
}
