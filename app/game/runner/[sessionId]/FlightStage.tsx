'use client'

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { FlightEngine, type FlightEvent, type Lane } from '@/lib/game-mode/flight-engine'
import type { AnswerVerdict, PublicGameQuestion } from '@/lib/game-mode/types'
import type { FlightTheme } from '@/lib/game-mode/worlds'
import MathText from '../../MathText'
import { FlightRenderer } from './flight-renderer'
import { GameSound, readSoundPreference } from './game-sound'

export type FlightPhase = 'flight' | 'reading' | 'gate' | 'action' | 'feedback'

const MAX_ARMOR = 3
const STAR_POINTS = 10
const CLEAN_SEGMENT_POINTS = 50
const MAX_ROAD = 760

type Props = {
  theme: FlightTheme
  seed: number
  motorAssist: boolean
  phase: FlightPhase
  wave: number
  question: PublicGameQuestion
  /** npr. „Pitanje 3/10”. */
  progress: string
  isReturn: boolean
  score: number
  /** Kratka uputa na početku leta ili najava novog vala. */
  hint: string
  locked: string | null
  /** null dok poslužitelj ne potvrdi odgovor. */
  verdict: AnswerVerdict | null
  exitHref: string
  onSegmentEnd: () => void
  onReady: () => void
  onAnswer: (answerId: string) => void
  onFlightPoints: (points: number) => void
  children?: ReactNode
}

export default function FlightStage(props: Props) {
  const { theme, seed, motorAssist, phase, wave, question, progress, isReturn, score, hint, locked, verdict, exitHref, onReady, children } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const lanesRef = useRef<HTMLDivElement>(null)
  const readyRef = useRef<HTMLButtonElement>(null)
  const resumeRef = useRef<HTMLButtonElement>(null)
  const engineRef = useRef<FlightEngine | null>(null)
  const rendererRef = useRef<FlightRenderer | null>(null)
  const soundRef = useRef<GameSound | null>(null)
  const measureRef = useRef<() => void>(() => {})
  const eventRef = useRef<(event: FlightEvent) => void>(() => {})
  const [lane, setLane] = useState<Lane | null>(null)
  const [paused, setPaused] = useState(false)
  const [soundOn, setSoundOn] = useState(readSoundPreference)
  const [armor, setArmor] = useState(MAX_ARMOR)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const lockedLane = question.answers.findIndex((answer) => answer.id === locked)
  const correctLane = question.answers.findIndex((answer) => answer.id === verdict?.correctAnswerId)
  const math = question.subjectId === 'mat'
  const laneCount = question.answers.length

  useEffect(() => {
    eventRef.current = (event) => {
      const renderer = rendererRef.current, sound = soundRef.current
      if (event.type === 'star') {
        renderer?.collect(); sound?.play('star')
        props.onFlightPoints(STAR_POINTS * Math.max(1, armor))
      } else if (event.type === 'hit') {
        renderer?.hit(); sound?.play('hit'); navigator.vibrate?.(60)
        setArmor((value) => Math.max(0, value - 1))
      } else if (event.type === 'segment_end') {
        if (event.clean) { props.onFlightPoints(CLEAN_SEGMENT_POINTS); setNotice(`Čist let +${CLEAN_SEGMENT_POINTS}`) }
        props.onSegmentEnd()
      } else {
        props.onAnswer(question.answers[event.lane].id)
      }
    }
  })

  // Ishod stiže s poslužitelja dok letjelica stoji u vratima.
  useEffect(() => {
    const engine = engineRef.current
    if (!verdict || !engine?.gate?.resolved || engine.gate.correctLane !== null) return
    engine.revealGate(correctLane)
    if (verdict.correct) { rendererRef.current?.celebrate(correctLane); soundRef.current?.play('good') }
    else { rendererRef.current?.fail(); soundRef.current?.play('bad'); navigator.vibrate?.([60, 40, 60]) }
    const timer = window.setTimeout(() => { if (verdict.correct) setArmor((value) => Math.min(MAX_ARMOR, value + 1)) }, 0)
    return () => window.clearTimeout(timer)
  }, [verdict, correctLane])

  // Scena živi cijelu rundu. Faze joj samo mijenjaju način rada.
  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current, lanes = lanesRef.current
    if (!canvas || !stage || !lanes) return
    let renderer: FlightRenderer
    try {
      renderer = new FlightRenderer(canvas, theme)
    } catch {
      const timer = window.setTimeout(() => setFailed(true), 0)
      return () => window.clearTimeout(timer)
    }
    rendererRef.current = renderer
    engineRef.current = new FlightEngine({ seed, obstacles: theme.obstacles, motorAssist })
    const sound = new GameSound()
    soundRef.current = sound
    const measure = () => {
      const box = stage.getBoundingClientRect()
      const count = engineRef.current?.lanes ?? 4
      renderer.resize(box.width, box.height, lanes.offsetHeight + 12, Math.min(box.width - 16, MAX_ROAD) / count)
    }
    measureRef.current = measure
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage); observer.observe(lanes)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      observer.disconnect(); sound.close()
      document.body.style.overflow = overflow
      rendererRef.current = null; engineRef.current = null; soundRef.current = null
    }
  }, [theme, seed, motorAssist])

  useEffect(() => { soundRef.current?.setEnabled(soundOn) }, [soundOn, theme, seed, motorAssist])

  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.wave = wave
    engine.setLanes(laneCount)
    measureRef.current()
    if (phase === 'flight') engine.startSegment(wave)
    else if (phase === 'gate') { engine.openGate(); soundRef.current?.play('gate') }
    else if (phase === 'reading') engine.cruise()
    const timer = window.setTimeout(() => setLane(phase === 'flight' ? engine.lane : phase === 'gate' || phase === 'reading' ? null : engine.chosen), 0)
    return () => window.clearTimeout(timer)
  }, [phase, wave, question.id, laneCount])

  useEffect(() => {
    rendererRef.current?.setLabels(question.subjectId === 'mat' ? [] : question.answers.map((answer) => answer.text))
  }, [question])

  useEffect(() => {
    if (paused || failed) return
    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      const engine = engineRef.current, renderer = rendererRef.current
      const elapsed = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, elapsed)
      last = now
      if (engine && renderer) {
        const events = engine.step(dt)
        renderer.draw(engine, dt)
        events.forEach((event) => eventRef.current(event))
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [paused, failed])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 1600)
    return () => window.clearTimeout(timer)
  }, [notice])

  // Izlazak iz kartice ne smije koštati oklopa.
  useEffect(() => {
    const pause = () => { if (document.hidden) setPaused(true) }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])

  useEffect(() => {
    if (paused) resumeRef.current?.focus()
    else if (phase === 'reading') readyRef.current?.focus({ preventScroll: true })
    else if (phase === 'gate') lanesRef.current?.focus({ preventScroll: true })
    else if (phase === 'feedback') stageRef.current?.querySelector<HTMLElement>('.gm-feedback .gm-primary')?.focus({ preventScroll: true })
  }, [paused, phase, question.id])

  function steer(next: Lane) {
    const engine = engineRef.current
    if (!engine || paused) return
    engine.select(next)
    if (phase === 'flight' || phase === 'gate') setLane(engine.lane)
  }

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'p' || key === 'escape') { event.preventDefault(); setPaused((value) => !value); return }
      if (key === 'm') { setSoundOn((value) => !value); return }
      const engine = engineRef.current
      if (!engine || paused || (phase !== 'flight' && phase !== 'gate')) return
      if (key === 'arrowleft' || key === 'a') steer(engine.lane - 1)
      else if (key === 'arrowright' || key === 'd') steer(engine.lane + 1)
      else if (key === 'arrowup' || key === 'w') steer(engine.lane)
      else if (/^[1-9]$/.test(key) && Number(key) <= laneCount) steer(Number(key) - 1)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  })

  function keepFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== 'Tab') return
    const items = event.currentTarget.querySelectorAll<HTMLElement>('button, a')
    const edge = event.shiftKey ? items[0] : items[items.length - 1]
    if (document.activeElement !== edge) return
    event.preventDefault()
    items[event.shiftKey ? items.length - 1 : 0].focus()
  }

  function pointAt(clientX: number) {
    const width = stageRef.current?.clientWidth ?? 0
    const road = Math.min(width - 16, MAX_ROAD)
    steer(Math.max(0, Math.min(laneCount - 1, Math.floor((clientX - (width - road) / 2) / road * laneCount))))
  }

  if (failed) return <main className="gm-shell"><section className="gm-panel"><p className="gm-error" role="alert">Ovaj preglednik ne može prikazati igru. Pokreni rundu s uključenim „Bez akcijske animacije”.</p><a className="gm-primary" href="/game">Natrag</a></section></main>

  const showsAnswers = phase !== 'flight'
  const picking = phase === 'gate'
  const settled = verdict !== null
  return <main className="gm-stage" ref={stageRef} data-phase={phase}>
    <canvas ref={canvasRef} className="gm-stage-canvas" aria-hidden="true"
      onPointerDown={(event) => pointAt(event.clientX)}
      onPointerMove={(event) => { if (event.pressure > 0 && event.isPrimary) pointAt(event.clientX) }} />
    <div className="gm-stage-ui" inert={paused || undefined}>
      <header className="gm-hud">
        <button type="button" className="gm-icon" onClick={() => setPaused(true)} aria-label="Pauza"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg></button>
        <p className="gm-hud-progress"><strong>{progress}</strong><span>Val {wave} · {theme.waves[wave - 1].name}</span></p>
        <p className="gm-armor" role="img" aria-label={`Oklop ${armor} od ${MAX_ARMOR}`}>{Array.from({ length: MAX_ARMOR }, (_, index) => <i key={index} className={index < armor ? 'is-on' : ''} />)}</p>
        <p className="gm-score"><strong>{score}</strong><span>bodova</span></p>
      </header>

      {showsAnswers
        ? <section className="gm-ask" aria-live="polite">{isReturn && <p className="gm-return">Vraćeno pitanje</p>}<h1 id="gm-prompt"><MathText math={math} text={question.prompt} /></h1></section>
        : hint && <p className="gm-ask gm-ask-hint" role="status">{hint}</p>}

      <p className="gm-stage-notice" role="status">{notice}</p>

      <div className="gm-stage-foot">
        {phase === 'reading' && <button ref={readyRef} type="button" className="gm-primary gm-ready" onClick={onReady} aria-describedby="gm-prompt">Pročitano, idemo</button>}
        {picking && <p className="gm-pick" role="status">{lane === null ? 'Odaberi stazu s točnim odgovorom' : 'Stazu možeš promijeniti do prolaska'}</p>}
        <div className={`gm-lanes ${showsAnswers ? `has-${laneCount}` : 'is-steer'}`} ref={lanesRef} tabIndex={-1} role="group" aria-label={showsAnswers ? 'Odgovori' : 'Upravljanje'}>
          {showsAnswers
            ? question.answers.map((answer, index) => {
              const state = settled && index === correctLane ? 'is-correct' : settled && index === lockedLane ? 'is-wrong' : index === (locked ? lockedLane : lane) ? 'is-active' : ''
              return <button key={answer.id} type="button" className={`gm-lane ${state}`} disabled={!picking} aria-pressed={picking ? index === lane : undefined} onClick={() => steer(index)}><kbd>{index + 1}</kbd><span><MathText math={math} text={answer.text} /></span></button>
            })
            : ([-1, 1] as const).map((direction) => <button key={direction} type="button" className="gm-lane" aria-label={direction < 0 ? 'Ulijevo' : 'Udesno'} onClick={() => steer((lane ?? 0) + direction)}><span aria-hidden="true">{direction < 0 ? '◀' : '▶'}</span></button>)}
        </div>
      </div>
      {children}
    </div>
    {paused && <div className="gm-pause" role="dialog" aria-modal="true" aria-labelledby="gm-pause-title" onKeyDown={keepFocus}>
      <section className="gm-pause-card">
        <h1 id="gm-pause-title">Pauza</h1>
        <button ref={resumeRef} type="button" className="gm-primary" onClick={() => setPaused(false)}>Nastavi</button>
        <button type="button" className="gm-plain" aria-pressed={soundOn} onClick={() => setSoundOn((value) => !value)}>Zvuk: {soundOn ? 'uključen' : 'isključen'}</button>
        <a className="gm-plain" href={exitHref}>Izađi, odgovori ostaju spremljeni</a>
        <p>Strelice ili A i D za stazu, brojevi za izravan odabir, P za pauzu, M za zvuk.</p>
      </section>
    </div>}
  </main>
}
