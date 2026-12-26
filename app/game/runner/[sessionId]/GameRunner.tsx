'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { checkpointKey, forgetActiveRound, pendingKey, readMistakes, saveBestScore, sessionKey, writeMistakes } from '@/lib/game-mode/local-round'
import { answerPoints, markRepeats, remainingQuestionIds, updateMistakes, waveFor } from '@/lib/game-mode/round'
import type { GameManifest, GameQuestion } from '@/lib/game-mode/types'
import { getWorldForSubject } from '@/lib/game-mode/worlds'
import { trackEvent } from '@/lib/analytics/tracker'
import FlightStage from './FlightStage'

type StoredSession = { manifest: GameManifest; token: string }
type Attempt = { questionId: string; answerId: string; mode: 'runner' | 'post_check'; classification: 'learning'; responseMs: number; sequence: number }

function CityCanvas({ active, reduced }: { active: boolean; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || reduced) return
    const context = canvas.getContext('2d')
    if (!context) return
    let frame = 0, raf = 0
    const draw = () => {
      const rect = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) { canvas.width = rect.width * dpr; canvas.height = rect.height * dpr }
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      const gradient = context.createLinearGradient(0, 0, 0, rect.height)
      gradient.addColorStop(0, '#17224d'); gradient.addColorStop(1, '#10080b')
      context.fillStyle = gradient; context.fillRect(0, 0, rect.width, rect.height)
      context.fillStyle = '#261720'
      for (let x = -80; x < rect.width + 80; x += 74) {
        const shift = active ? (frame * 3) % 74 : 0
        context.fillRect(x - shift, rect.height - 72, 48, 72)
        context.fillStyle = '#f5c85b'; context.fillRect(x + 10 - shift, rect.height - 50, 6, 8); context.fillStyle = '#261720'
      }
      context.fillStyle = '#ff6b35'; context.beginPath(); context.arc(rect.width * .28, rect.height - 48 - (active ? Math.abs(Math.sin(frame / 4)) * 12 : 0), 13, 0, Math.PI * 2); context.fill()
      frame += 1; raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [active, reduced])
  if (reduced) return null
  return <canvas ref={canvasRef} className="gm-canvas" aria-hidden="true" />
}

type Phase = 'briefing' | 'flight' | 'reading' | 'gate' | 'action' | 'feedback' | 'post_check' | 'results'

function Feedback({ question, locked, isLast, stage, onNext }: { question: GameQuestion; locked: string; isLast: boolean; stage?: boolean; onNext: () => void }) {
  const [reported, setReported] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  const correct = locked === question.correctAnswerId
  const { source } = question
  useEffect(() => { if (stage) nextRef.current?.focus({ preventScroll: true }) }, [stage])
  async function report() {
    try {
      const response = await fetch(`/api/game/questions/${encodeURIComponent(question.id)}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'ambiguous' }) })
      setReported(response.ok)
    } catch { /* gumb ostaje dostupan za novi pokušaj */ }
  }
  return <div className={`gm-feedback ${stage ? 'gm-feedback-stage' : ''} ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
    <strong>{correct ? '✓ Točno' : '✕ Netočno'}</strong>
    {!correct && <p className="gm-right-answer">Točan odgovor: <b>{question.answers.find((answer) => answer.id === question.correctAnswerId)?.text}</b></p>}
    <p>{question.explanation}</p>
    <p className="gm-source">{source.reference
      ? <>Izvor: <a href={source.reference.url} target="_blank" rel="noreferrer">{source.reference.title}</a></>
      : <>{source.examLabel}{source.year ? ` · ${source.year}.` : ''}</>}</p>
    <button ref={nextRef} type="button" className="gm-primary" onClick={onNext}>{isLast ? 'Završi' : 'Dalje'}</button>
    <button type="button" className="gm-report" onClick={report} disabled={reported}>{reported ? 'Prijavljeno, hvala' : 'Prijavi pitanje'}</button>
  </div>
}

export default function GameRunner({ sessionId }: { sessionId: string }) {
  const [stored, setStored] = useState<StoredSession | null>(null)
  const [phase, setPhase] = useState<Phase>('briefing')
  const [postIndex, setPostIndex] = useState(0)
  const [locked, setLocked] = useState<string | null>(null)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')
  const [flightPoints, setFlightPoints] = useState(0)
  const [record, setRecord] = useState<{ best: number; isRecord: boolean } | null>(null)
  const startedAt = useRef(0)
  const saving = useRef(false)
  const actionTimer = useRef(0)

  useEffect(() => () => window.clearTimeout(actionTimer.current), [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const value = sessionStorage.getItem(sessionKey(sessionId))
        if (!value) throw new Error('Sesija nije pronađena. Pokreni novu rundu.')
        setStored(JSON.parse(value))
        const checkpointValue = localStorage.getItem(checkpointKey(sessionId))
        if (checkpointValue) {
          const saved = JSON.parse(checkpointValue)
          const savedAttempts = Array.isArray(saved.attempts) ? saved.attempts : []
          setPostIndex(Math.max(0, Number(saved.postIndex ?? 0)))
          setAttempts(savedAttempts)
          setFlightPoints(Math.max(0, Number(saved.flightPoints) || 0))
          setLocked(savedAttempts.at(-1)?.answerId ?? null)
          setPhase(saved.phase === 'post_check' ? 'post_check' : 'feedback')
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Sesija nije pronađena.')
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [sessionId])

  const manifest = stored?.manifest
  const world = getWorldForSubject(manifest?.subjectId ?? 'hrv')!
  const isPost = phase === 'post_check'
  const reduced = Boolean(manifest?.accessibility.reducedMotion || manifest?.accessibility.semanticMode || manifest?.experimentVariant === 'control')
  const flight = reduced ? null : world.flight

  // Red pitanja izvodi se iz odgovora, pa osvježavanje stranice ne mijenja rundu.
  const byId = new Map([...(manifest?.questions ?? []), ...(manifest?.postCheck ?? [])].map((item) => [item.id, item]))
  const answered = markRepeats(attempts.filter((attempt) => attempt.mode === 'runner').map((attempt) => ({ ...attempt, correct: byId.get(attempt.questionId)?.correctAnswerId === attempt.answerId })))
  const questionIds = manifest?.questions.map((item) => item.id) ?? []
  const remaining = remainingQuestionIds(questionIds, answered, world.returnMistakes)
  const before = locked && !isPost ? answered.slice(0, -1) : answered
  const currentId = locked && !isPost ? answered.at(-1)?.questionId : remaining[0]
  const question = manifest ? (isPost ? manifest.postCheck[postIndex] : byId.get(currentId ?? '')) : null
  const isReturn = !isPost && before.some((attempt) => attempt.questionId === currentId)
  const firstAnswers = before.filter((attempt) => !attempt.repeat).length
  const position = isReturn ? firstAnswers : firstAnswers + 1
  const wave = waveFor(firstAnswers, questionIds.length)
  const isNewWave = !isReturn && firstAnswers > 0 && wave !== waveFor(firstAnswers - 1, questionIds.length)
  const hint = answered.length === 0 ? 'Izbjegni prepreke i skupljaj zvijezde' : isNewWave && flight ? `Val ${wave}: ${flight.waves[wave - 1].name}. Let je brži.` : ''
  const score = flightPoints + answerPoints(answered).reduce((sum, points) => sum + points, 0)

  const checkpoint = useCallback((nextAttempts: Attempt[], nextPhase: string) => {
    if (!stored) return
    const questionIndex = nextAttempts.length
    localStorage.setItem(checkpointKey(sessionId), JSON.stringify({ questionIndex, postIndex, phase: nextPhase, attempts: nextAttempts, flightPoints }))
    fetch(`/api/game/sessions/${sessionId}/checkpoint`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: stored.token, checkpoint: { questionIndex, phase: nextPhase, lockedAnswers: nextAttempts.map((attempt) => ({ questionId: attempt.questionId, answerId: attempt.answerId })) } }) }).catch(() => {})
  }, [stored, sessionId, postIndex, flightPoints])

  function choose(answerId: string) {
    if (!question || locked) return
    const next: Attempt = { questionId: question.id, answerId, mode: isPost ? 'post_check' : 'runner', classification: 'learning', responseMs: startedAt.current ? Date.now() - startedAt.current : 0, sequence: attempts.length }
    const nextAttempts = [...attempts, next]
    trackEvent({ name: 'game_answer_locked', meta: { subject: world.subjectId, mode: next.mode, question_index: next.sequence } })
    const nextPhase = isPost ? 'post_check' : 'feedback'
    setLocked(answerId); setAttempts(nextAttempts); checkpoint(nextAttempts, nextPhase)
    if (isPost || reduced) setPhase(nextPhase)
    else { setPhase('action'); actionTimer.current = window.setTimeout(() => setPhase('feedback'), flight ? 900 : 700) }
  }

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (flight && !isPost) return
      if (!question || locked || (phase !== 'reading' && !isPost)) return
      const number = Number(event.key)
      if (number >= 1 && number <= question.answers.length) choose(question.answers[number - 1].id)
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  })

  async function complete(nextAttempts = attempts) {
    if (!stored || saving.current) return
    saving.current = true
    setError('')
    try {
      const response = await fetch(`/api/game/sessions/${sessionId}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: stored.token, attempts: nextAttempts }) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Rezultat nije spremljen.')
      localStorage.removeItem(checkpointKey(sessionId))
      localStorage.removeItem(pendingKey(sessionId))
      forgetActiveRound()
      const verifiedRunner = payload.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'runner' && !attempt.repeat) ?? []
      const verifiedPost = payload.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'post_check') ?? []
      trackEvent({ name: 'game_session_completed', meta: { subject: world.subjectId, variant: stored.manifest.experimentVariant, runner_correct: verifiedRunner.filter((attempt: any) => attempt.correct).length, runner_total: verifiedRunner.length } })
      trackEvent({ name: 'game_post_check_completed', meta: { subject: world.subjectId, correct: verifiedPost.filter((attempt: any) => attempt.correct).length, total: verifiedPost.length } })
      if (world.returnMistakes) writeMistakes(world.subjectId, updateMistakes(readMistakes(world.subjectId), payload.verifiedAttempts ?? []))
      if (flight) setRecord(saveBestScore(world.id, score))
      setResult(payload); setPhase('results')
    } catch (caught) {
      localStorage.setItem(pendingKey(sessionId), JSON.stringify({ token: stored.token, attempts: nextAttempts }))
      setError(caught instanceof Error ? caught.message : 'Rezultat nije spremljen. Pokušaj je sačuvan na uređaju.')
    } finally {
      saving.current = false
    }
  }

  function next() {
    if (!manifest) return
    // Zadnji odgovor ostaje na zaslonu dok se rezultat ne spremi.
    if (isPost ? postIndex + 1 >= manifest.postCheck.length : !remaining.length && !manifest.postCheck.length) { complete(); return }
    setLocked(null); startedAt.current = Date.now()
    if (isPost) setPostIndex((value) => value + 1)
    else if (remaining.length) setPhase(flight ? 'flight' : 'reading')
    else { setPhase('post_check'); setPostIndex(0) }
  }

  if (error && !stored) return <main className="gm-shell"><section className="gm-panel"><p className="gm-error">{error}</p><a className="gm-primary" href="/game">Nova runda</a></section></main>
  if (!manifest) return <main className="gm-shell"><p>Učitavanje runde…</p></main>
  if (phase === 'briefing') return <main className="gm-shell"><section className="gm-panel gm-brief"><p className="gm-eyebrow">{world.subjectName.toUpperCase()} · {reduced ? 'KLASIČNI NAČIN' : 'PRIJE LETA'}</p><h1>{manifest.recipe === 'chapter_boost' ? 'Chapter Boost' : reduced ? world.classicTitle : world.roundTitle}</h1>
    <p>{manifest.questions.length} pitanja i {manifest.postCheck.length} kratke provjere na kraju. {reduced && world.flight ? 'Isti sadržaj i ista vrijednost kao u letu. Netočno pitanje vratit će se u istoj rundi.' : world.briefing}</p>
    {flight && <ul className="gm-rules"><li><b>Staza</b> Dodirni lijevo, sredinu ili desno. Na tipkovnici strelice ili 1 – 3.</li><li><b>Oklop</b> Udar ga smanjuje, a točan odgovor vraća.</li><li><b>Znanje</b> Broji se samo odgovor. Bodovi leta su za zabavu.</li></ul>}
    <button className="gm-primary" onClick={() => { startedAt.current = Date.now(); setPhase(flight ? 'flight' : 'reading') }}>{flight ? world.startLabel : 'Kreni'}</button></section></main>
  if (phase === 'results') {
    const runner = result?.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'runner' && !attempt.repeat) ?? []
    const post = result?.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'post_check') ?? []
    const mastery = [...(result?.masteryChanges ?? [])].sort((a: any, b: any) => a.mastery - b.mastery)
    const wrongIds = new Set(result?.verifiedAttempts?.filter((attempt: any) => !attempt.correct && !attempt.repeat).map((attempt: any) => attempt.questionId) ?? [])
    const wrongQuestions = [...manifest.questions, ...manifest.postCheck].filter((item) => wrongIds.has(item.id))
    const conceptLabel = (value: string) => world.conceptLabels[value] ?? value.replace(/^[a-z]+\./, '').replaceAll('_', ' ')
    return <main className="gm-shell"><section className="gm-panel gm-results"><p className="gm-eyebrow">RUNDA ZAVRŠENA</p><h1>{runner.filter((item: any) => item.correct).length}/{runner.length} točno</h1>{post.length > 0 && <p>Kratka provjera: {post.filter((item: any) => item.correct).length}/{post.length}</p>}{record && <p className="gm-final-score"><strong>{score}</strong> bodova leta{record.isRecord ? ' · novi rekord' : ` · rekord ${record.best}`}</p>}<h2>Najslabiji koncepti</h2><div className="gm-mastery">{mastery.slice(0, 2).map((item: any) => <div key={item.conceptId}><span>{conceptLabel(item.conceptId)}</span><strong>{Math.round(item.mastery * 100)}%</strong></div>)}</div><h2>Najjači koncepti</h2><div className="gm-mastery">{mastery.slice(-2).reverse().map((item: any) => <div key={item.conceptId}><span>{conceptLabel(item.conceptId)}</span><strong>{Math.round(item.mastery * 100)}%</strong></div>)}</div>{wrongQuestions.length > 0 && <div className="gm-wrong-list"><h2>Ponovi pogrešna pitanja</h2>{wrongQuestions.map((item) => <article key={item.id}><strong>{item.prompt}</strong><p><b>{item.answers.find((answer) => answer.id === item.correctAnswerId)?.text}</b>. {item.explanation}</p>{item.chapterSlug && <a href={`/skripte/hrv/${item.chapterSlug}`}>Otvori povezanu skriptu</a>}</article>)}</div>}{result?.nextBestAction && (!world.returnMistakes || wrongQuestions.length > 0) && <a className="gm-primary" href={result.nextBestAction.href}>{result.nextBestAction.label}</a>}<a className="gm-secondary" href={`/game?world=${world.id}`}>Odigraj novu rundu</a></section></main>
  }

  if (!question) return <main className="gm-shell"><section className="gm-panel"><p className="gm-error" role="alert">Runda se ne može nastaviti.</p><a className="gm-primary" href="/game">Nova runda</a></section></main>
  const showFeedback = locked && (phase === 'feedback' || phase === 'post_check')
  const isLast = isPost ? postIndex + 1 === manifest.postCheck.length : !remaining.length && !manifest.postCheck.length
  const progress = `${Math.min(position, questionIds.length)}/${questionIds.length}`
  const problem = error && <p className="gm-error" role="alert">{error} <button type="button" onClick={() => complete()}>Pokušaj ponovno</button></p>

  if (flight && phase !== 'post_check') return <FlightStage theme={flight} seed={manifest.seed} motorAssist={Boolean(manifest.accessibility.motorAssist)} phase={phase} wave={wave} question={question} progress={progress} isReturn={isReturn} score={score} hint={hint}
    onSegmentEnd={() => { startedAt.current = Date.now(); setPhase('reading') }} onReady={() => setPhase('gate')} onAnswer={choose} onFlightPoints={(points) => setFlightPoints((value) => value + points)}>
    {showFeedback && <Feedback key={attempts.length} question={question} locked={locked} isLast={isLast} stage onNext={next} />}
    {problem}
  </FlightStage>

  return <main className="gm-runner">
    <header className="gm-runner-head"><a href="/game" aria-label="Izađi iz runde">× Izađi</a><span>{isPost ? `Provjera ${postIndex + 1}/${manifest.postCheck.length}` : progress}</span><span>{isPost ? 'Bez leta' : isReturn ? 'Vraćeno pitanje' : world.title}</span></header>
    {!world.flight && <CityCanvas active={phase === 'action'} reduced={reduced} />}
    <section className={`gm-question ${world.flight ? 'is-flat' : ''}`} aria-live="polite">
      {isPost && <p className="gm-eyebrow">KRATKA PROVJERA</p>}
      <h1>{question.prompt}</h1>
      <div className="gm-answers">{question.answers.map((answer, answerIndex) => <button key={answer.id} disabled={Boolean(locked)} className={showFeedback && answer.id === question.correctAnswerId ? 'is-correct' : showFeedback && locked === answer.id ? 'is-wrong' : locked === answer.id ? 'is-locked' : ''} onClick={() => choose(answer.id)}><kbd>{answerIndex + 1}</kbd><span>{answer.text}</span></button>)}</div>
      {phase === 'action' && <p className="gm-action-note">Odgovor zaključan · prolazak kroz grad…</p>}
      {showFeedback && <Feedback key={attempts.length} question={question} locked={locked} isLast={isLast} onNext={next} />}
      {problem}
    </section>
  </main>
}
