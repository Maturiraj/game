'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { checkpointKey, pendingKey, readMistakes, readRound, removeLocal, saveBestScore, sessionKey, writeLocal, writeMistakes, type StoredAttempt as Attempt, type StoredRound } from '@/lib/game-mode/local-round'
import { answerPoints, markRepeats, remainingQuestionIds, updateMistakes, waveFor } from '@/lib/game-mode/round'
import type { AnswerVerdict, ExplanationAccess, PublicGameQuestion } from '@/lib/game-mode/types'
import { getWorldForSubject, WORLD_BRIEFING } from '@/lib/game-mode/worlds'
import { trackEvent } from '@/lib/analytics/tracker'
import MathText from '../../MathText'
import FlightStage from './FlightStage'

/** Ispod ovog praga koncept se ne naziva jakim. */
const STRONG_MASTERY = 0.6

type Phase = 'briefing' | 'flight' | 'reading' | 'gate' | 'action' | 'feedback' | 'post_check' | 'results'

const EXPLANATION_NOTE: Partial<Record<ExplanationAccess, string>> = {
  locked: 'Objašnjenje uz svaki odgovor dobivaš u Standardu.',
  unavailable: 'Objašnjenje trenutačno nije dostupno.',
}

function Feedback({ question, verdict, isLast, stage, onNext }: { question: PublicGameQuestion; verdict: AnswerVerdict; isLast: boolean; stage?: boolean; onNext: () => void }) {
  const [reported, setReported] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  const { correct } = verdict
  const { source } = question
  const math = question.subjectId === 'mat'
  useEffect(() => { if (stage) nextRef.current?.focus({ preventScroll: true }) }, [stage])
  async function report() {
    try {
      const response = await fetch(`/api/game/questions/${encodeURIComponent(question.id)}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'ambiguous' }) })
      setReported(response.ok)
    } catch { /* gumb ostaje dostupan za novi pokušaj */ }
  }
  return <div className={`gm-feedback ${stage ? 'gm-feedback-stage' : ''} ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
    <strong>{correct ? '✓ Točno' : '✕ Netočno'}</strong>
    {!correct && <p className="gm-right-answer">Točan odgovor: <b><MathText math={math} text={question.answers.find((answer) => answer.id === verdict.correctAnswerId)?.text ?? ''} /></b></p>}
    {verdict.explanation && <p className="gm-explain"><MathText math={math} text={verdict.explanation} /></p>}
    {EXPLANATION_NOTE[verdict.explanationAccess] && <p className="gm-explain-note">{EXPLANATION_NOTE[verdict.explanationAccess]}</p>}
    <p className="gm-source">{source.examLabel}{source.year ? ` · ${source.year}.` : ''}</p>
    <button ref={nextRef} type="button" className="gm-primary" onClick={onNext}>{isLast ? 'Završi' : 'Dalje'}</button>
    <button type="button" className="gm-report" onClick={report} disabled={reported}>{reported ? 'Prijavljeno, hvala' : 'Prijavi pitanje'}</button>
  </div>
}

export default function GameRunner({ sessionId }: { sessionId: string }) {
  const [stored, setStored] = useState<StoredRound | null>(null)
  const [phase, setPhase] = useState<Phase>('briefing')
  const [postIndex, setPostIndex] = useState(0)
  const [locked, setLocked] = useState<string | null>(null)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  /** Odabrani odgovor koji poslužitelj još nije potvrdio. */
  const [pending, setPending] = useState<Omit<Attempt, 'verdict'> | null>(null)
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
        const value = readRound(sessionId)
        if (!value) throw new Error('Sesija nije pronađena. Pokreni novu rundu.')
        setStored(value)
        if (value.result) { setResult(value.result); setPhase('results'); return }
        const checkpointValue = localStorage.getItem(checkpointKey(sessionId))
        if (checkpointValue) {
          const saved = JSON.parse(checkpointValue)
          const savedAttempts: Attempt[] = Array.isArray(saved.attempts) ? saved.attempts.filter((attempt: Attempt) => attempt?.verdict) : []
          if (!savedAttempts.length) return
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
  const math = world.subjectId === 'mat'
  const reduced = Boolean(manifest?.accessibility.reducedMotion || manifest?.accessibility.semanticMode || manifest?.experimentVariant === 'control')
  const flight = reduced ? null : world.flight

  // Red pitanja izvodi se iz odgovora, pa osvježavanje stranice ne mijenja rundu.
  const byId = new Map([...(manifest?.questions ?? []), ...(manifest?.postCheck ?? [])].map((item) => [item.id, item]))
  const answered = markRepeats(attempts.filter((attempt) => attempt.mode === 'runner').map((attempt) => ({ ...attempt, correct: attempt.verdict.correct })))
  const questionIds = manifest?.questions.map((item) => item.id) ?? []
  const remaining = remainingQuestionIds(questionIds, answered, true)
  const settled = Boolean(locked && !pending)
  const verdict = settled ? attempts.at(-1)?.verdict ?? null : null
  const before = settled && !isPost ? answered.slice(0, -1) : answered
  const currentId = settled && !isPost ? answered.at(-1)?.questionId : remaining[0]
  const question = manifest ? (isPost ? manifest.postCheck[postIndex] : byId.get(currentId ?? '')) : null
  const isReturn = !isPost && before.some((attempt) => attempt.questionId === currentId)
  const firstAnswers = before.filter((attempt) => !attempt.repeat).length
  const position = isReturn ? firstAnswers : firstAnswers + 1
  const wave = waveFor(firstAnswers, questionIds.length)
  const isNewWave = !isReturn && firstAnswers > 0 && wave !== waveFor(firstAnswers - 1, questionIds.length)
  const hint = answered.length === 0 ? world.hint : isNewWave && flight ? `Val ${wave}: ${flight.waves[wave - 1].name}. Let je brži.` : ''
  const score = flightPoints + answerPoints(answered).reduce((sum, points) => sum + points, 0)

  const checkpoint = useCallback((nextAttempts: Attempt[], nextPhase: string) => {
    if (!stored) return
    const questionIndex = nextAttempts.length
    writeLocal(checkpointKey(sessionId), { questionIndex, postIndex, phase: nextPhase, attempts: nextAttempts, flightPoints })
    fetch(`/api/game/sessions/${sessionId}/checkpoint`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: stored.token, checkpoint: { questionIndex, phase: nextPhase, lockedAnswers: nextAttempts.map((attempt) => ({ questionId: attempt.questionId, answerId: attempt.answerId })) } }) }).catch(() => {})
  }, [stored, sessionId, postIndex, flightPoints])

  async function verify(attempt: Omit<Attempt, 'verdict'>) {
    if (!stored) return
    setError('')
    try {
      const response = await fetch(`/api/game/sessions/${sessionId}/answer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: stored.token, questionId: attempt.questionId, answerId: attempt.answerId }) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error)
      const nextAttempts = [...attempts, { ...attempt, verdict: payload as AnswerVerdict }]
      const post = attempt.mode === 'post_check'
      setPending(null); setAttempts(nextAttempts); checkpoint(nextAttempts, post ? 'post_check' : 'feedback')
      if (post) return
      if (reduced) setPhase('feedback')
      else actionTimer.current = window.setTimeout(() => setPhase('feedback'), 900)
    } catch (caught) {
      setError(caught instanceof Error && caught.message && !(caught instanceof TypeError) ? caught.message : 'Odgovor nije provjeren. Provjeri vezu s internetom.')
    }
  }

  function choose(answerId: string) {
    if (!question || locked) return
    const next = { questionId: question.id, answerId, mode: isPost ? 'post_check' as const : 'runner' as const, classification: 'learning' as const, responseMs: startedAt.current ? Date.now() - startedAt.current : 0, sequence: attempts.length }
    trackEvent({ name: 'game_answer_locked', meta: { subject: world.subjectId, mode: next.mode, question_index: next.sequence } })
    setLocked(answerId); setPending(next)
    if (!isPost) setPhase('action')
    verify(next)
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
      writeLocal(sessionKey(sessionId), { ...stored, result: payload })
      removeLocal(checkpointKey(sessionId))
      removeLocal(pendingKey(sessionId))
      const verifiedRunner = payload.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'runner' && !attempt.repeat) ?? []
      const verifiedPost = payload.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'post_check') ?? []
      trackEvent({ name: 'game_session_completed', meta: { subject: world.subjectId, variant: stored.manifest.experimentVariant, runner_correct: verifiedRunner.filter((attempt: any) => attempt.correct).length, runner_total: verifiedRunner.length } })
      trackEvent({ name: 'game_post_check_completed', meta: { subject: world.subjectId, correct: verifiedPost.filter((attempt: any) => attempt.correct).length, total: verifiedPost.length } })
      writeMistakes(world.subjectId, updateMistakes(readMistakes(world.subjectId), payload.verifiedAttempts ?? []))
      if (flight) setRecord(saveBestScore(world.id, score))
      setResult(payload); setPhase('results')
    } catch (caught) {
      writeLocal(pendingKey(sessionId), { token: stored.token, attempts: nextAttempts })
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
  if (phase === 'briefing') return <main className="gm-shell"><section className="gm-panel gm-brief"><p className="gm-eyebrow">{world.subjectName.toUpperCase()} · {reduced ? 'KLASIČNI NAČIN' : 'PRIJE LETA'}</p><h1>{manifest.recipe === 'chapter_boost' ? 'Chapter Boost' : world.title}</h1>
    <p>{manifest.questions.length} pitanja i {manifest.postCheck.length} kratke provjere na kraju. {reduced ? 'Isti sadržaj i ista vrijednost kao u letu. Netočno pitanje vratit će se u istoj rundi.' : WORLD_BRIEFING}</p>
    {flight && <ul className="gm-rules"><li><b>Staza</b> Dodirni stazu ili odgovor. Na tipkovnici strelice ili brojevi.</li><li><b>Oklop</b> Udar ga smanjuje, a točan odgovor vraća.</li><li><b>Znanje</b> Broji se samo odgovor. Bodovi leta su za zabavu.</li></ul>}
    <button className="gm-primary" onClick={() => { startedAt.current = Date.now(); setPhase(flight ? 'flight' : 'reading') }}>{flight ? 'Polijeći' : 'Kreni'}</button></section></main>
  if (phase === 'results') {
    const runner = result?.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'runner' && !attempt.repeat) ?? []
    const post = result?.verifiedAttempts?.filter((attempt: any) => attempt.mode === 'post_check') ?? []
    const mastery = [...(result?.masteryChanges ?? [])].sort((a: any, b: any) => a.mastery - b.mastery)
    const strong = mastery.filter((item: any) => item.mastery >= STRONG_MASTERY).slice(-2).reverse()
    const weak = mastery.filter((item: any) => item.mastery < STRONG_MASTERY).slice(0, 2)
    const wrongIds = new Set(result?.verifiedAttempts?.filter((attempt: any) => !attempt.correct && !attempt.repeat).map((attempt: any) => attempt.questionId) ?? [])
    const wrongQuestions = [...manifest.questions, ...manifest.postCheck].filter((item) => wrongIds.has(item.id)).map((item) => ({ ...item, ...(result.verifiedAttempts.find((attempt: any) => attempt.questionId === item.id) as AnswerVerdict) }))
    const conceptLabel = (value: string) => world.conceptLabels[value] ?? value.replace(/^[a-z]+\./, '').replaceAll('_', ' ')
    return <main className="gm-shell"><section className="gm-panel gm-results"><p className="gm-eyebrow">RUNDA ZAVRŠENA</p><h1>{runner.filter((item: any) => item.correct).length}/{runner.length} točno</h1>{post.length > 0 && <p>Kratka provjera: {post.filter((item: any) => item.correct).length}/{post.length}</p>}{record && <p className="gm-final-score"><strong>{score}</strong> bodova leta{record.isRecord ? ' · novi rekord' : ` · rekord ${record.best}`}</p>}{mastery.length > 1 && weak.length > 0 && <><h2>Najslabiji koncepti</h2><div className="gm-mastery">{weak.map((item: any) => <div key={item.conceptId}><span>{conceptLabel(item.conceptId)}</span><strong>{Math.round(item.mastery * 100)}%</strong></div>)}</div></>}{mastery.length > 1 && strong.length > 0 && <><h2>Najjači koncepti</h2><div className="gm-mastery">{strong.map((item: any) => <div key={item.conceptId}><span>{conceptLabel(item.conceptId)}</span><strong>{Math.round(item.mastery * 100)}%</strong></div>)}</div></>}{wrongQuestions.length > 0 && <div className="gm-wrong-list"><h2>Ponovi pogrešna pitanja</h2>{wrongQuestions.map((item) => <article key={item.id}><strong><MathText math={math} text={item.prompt} /></strong><p>Točno: <b><MathText math={math} text={item.answers.find((answer) => answer.id === item.correctAnswerId)?.text ?? ''} /></b></p>{item.explanation && <p className="gm-explain"><MathText math={math} text={item.explanation} /></p>}{item.chapterSlug && <a href={`/skripte/hrv/${item.chapterSlug}`}>Otvori povezanu skriptu</a>}</article>)}{EXPLANATION_NOTE[wrongQuestions[0].explanationAccess] && <p className="gm-explain-note">{EXPLANATION_NOTE[wrongQuestions[0].explanationAccess]}{wrongQuestions[0].explanationAccess === 'locked' && <> <a href="/pretplata">Pogledaj Standard</a></>}</p>}</div>}{result?.nextBestAction && (world.subjectId === 'hrv' || wrongQuestions.length > 0) && <a className="gm-primary" href={result.nextBestAction.href}>{result.nextBestAction.label}</a>}<a className="gm-secondary" href={`/game?world=${world.id}`}>Odigraj novu rundu</a></section></main>
  }

  if (!question) return <main className="gm-shell"><section className="gm-panel"><p className="gm-error" role="alert">Runda se ne može nastaviti.</p><a className="gm-primary" href="/game">Nova runda</a></section></main>
  const showFeedback = verdict !== null && (phase === 'feedback' || phase === 'post_check')
  const isLast = isPost ? postIndex + 1 === manifest.postCheck.length : !remaining.length && !manifest.postCheck.length
  const progress = `${Math.min(position, questionIds.length)}/${questionIds.length}`
  const problem = error && <p className="gm-error" role="alert">{error} <button type="button" onClick={() => pending ? verify(pending) : complete()}>Pokušaj ponovno</button></p>

  if (flight && phase !== 'post_check') return <FlightStage theme={flight} seed={manifest.seed} motorAssist={Boolean(manifest.accessibility.motorAssist)} phase={phase} wave={wave} question={question} progress={progress} isReturn={isReturn} score={score} hint={hint} locked={locked} verdict={verdict} exitHref={`/game?world=${world.id}`}
    onSegmentEnd={() => { startedAt.current = Date.now(); setPhase('reading') }} onReady={() => setPhase('gate')} onAnswer={choose} onFlightPoints={(points) => setFlightPoints((value) => value + points)}>
    {showFeedback && <Feedback key={attempts.length} question={question} verdict={verdict} isLast={isLast} stage onNext={next} />}
    {problem}
  </FlightStage>

  return <main className="gm-runner">
    <header className="gm-runner-head"><a href={`/game?world=${world.id}`} aria-label="Izađi iz runde">× Izađi</a><span>{isPost ? `Provjera ${postIndex + 1}/${manifest.postCheck.length}` : progress}</span><span>{isPost ? 'Bez leta' : isReturn ? 'Vraćeno pitanje' : world.title}</span></header>
    <section className="gm-question is-flat" aria-live="polite">
      {isPost && <p className="gm-eyebrow">KRATKA PROVJERA</p>}
      <h1><MathText math={math} text={question.prompt} /></h1>
      <div className="gm-answers">{question.answers.map((answer, answerIndex) => <button key={answer.id} disabled={Boolean(locked)} className={showFeedback && answer.id === verdict.correctAnswerId ? 'is-correct' : showFeedback && locked === answer.id ? 'is-wrong' : locked === answer.id ? 'is-locked' : ''} onClick={() => choose(answer.id)}><kbd>{answerIndex + 1}</kbd><span><MathText math={math} text={answer.text} /></span></button>)}</div>
      {showFeedback && <Feedback key={attempts.length} question={question} verdict={verdict} isLast={isLast} onNext={next} />}
      {problem}
    </section>
  </main>
}
