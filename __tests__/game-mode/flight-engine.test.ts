import { describe, expect, it } from 'vitest'
import { FlightEngine, GATE_HOLD, type FlightEvent } from '@/lib/game-mode/flight-engine'

const DT = 1 / 60
const create = (seed = 1, motorAssist = false) => new FlightEngine({ seed, obstacles: ['balloon', 'flak'], motorAssist })

function run(engine: FlightEngine, seconds: number, act?: (engine: FlightEngine) => void) {
  const events: FlightEvent[] = []
  for (let time = 0; time < seconds; time += DT) { act?.(engine); events.push(...engine.step(DT)) }
  return events
}

/** Igrač koji uvijek ide na stazu sa zvijezdom. */
function followStars(engine: FlightEngine) {
  const star = engine.entities.find((entity) => entity.kind === 'star' && !entity.passed)
  if (star) engine.select(star.lane)
}

describe('let kroz vrata', () => {
  it('vrata čekaju dok igrač ne odabere stazu', () => {
    const engine = create()
    engine.openGate()
    expect(run(engine, 120)).toEqual([])
    expect(engine.gate?.z).toBeCloseTo(GATE_HOLD, 5)
  })

  it('odgovor je zadnja odabrana staza', () => {
    const engine = create()
    engine.openGate()
    run(engine, 3)
    engine.select(0)
    run(engine, 0.3)
    engine.select(2)
    expect(run(engine, 5)).toEqual([{ type: 'gate', lane: 2 }])
  })

  it('za vrijeme čitanja upravljanje ne bira odgovor', () => {
    const engine = create()
    engine.cruise()
    engine.select(0)
    expect(engine.lane).toBe(1)
    engine.openGate()
    expect(engine.chosen).toBeNull()
  })

  it('nakon prolaska se odgovor više ne mijenja', () => {
    const engine = create()
    engine.openGate()
    engine.select(1)
    run(engine, 2.9)
    engine.select(0)
    expect(engine.gate?.chosenLane).toBe(1)
    run(engine, 5)
    expect(engine.gate).not.toBeNull()
    engine.revealGate(1)
    run(engine, 2)
    expect(engine.gate).toBeNull()
    engine.select(2)
    expect([engine.lane, engine.chosen]).toEqual([1, 1])
  })
})

describe('dionica s preprekama', () => {
  it.each([[1, 3], [2, 3], [3, 3], [1, 4], [2, 4], [3, 4]])('val %i s %i staze uvijek se može proći bez udara', (wave, lanes) => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const engine = create(seed)
      engine.setLanes(lanes)
      engine.startSegment(wave)
      const events = run(engine, 15, followStars)
      expect(events.filter((event) => event.type === 'hit')).toHaveLength(0)
      expect(events.at(-1)).toEqual({ type: 'segment_end', clean: true })
    }
  })

  it('igrač koji miruje biva pogođen, a dionica svejedno završi', () => {
    const engine = create(5)
    engine.startSegment(3)
    const events = run(engine, 15)
    expect(events.some((event) => event.type === 'hit')).toBe(true)
    expect(events.at(-1)).toEqual({ type: 'segment_end', clean: false })
  })

  it('kasniji valovi imaju više prepreka, a pomoć ih smanjuje', () => {
    const count = (wave: number, motorAssist = false) => Array.from({ length: 30 }, (_, seed) => {
      const engine = create(seed, motorAssist)
      engine.startSegment(wave)
      return engine.entities.filter((entity) => entity.kind !== 'star').length
    }).reduce((sum, value) => sum + value, 0)
    expect(count(2)).toBeGreaterThan(count(1))
    expect(count(3)).toBeGreaterThan(count(2))
    expect(count(3, true)).toBeLessThan(count(3))
  })

  it('isti seed daje istu dionicu', () => {
    const layout = (seed: number) => { const engine = create(seed); engine.startSegment(2); return engine.entities.map(({ kind, lane }) => [kind, lane]) }
    expect(layout(9)).toEqual(layout(9))
  })

  it('pomak izvan rubnih staza ostaje na rubu', () => {
    const engine = create()
    engine.startSegment(1)
    engine.move(-1); engine.move(-1); engine.move(-1)
    expect(engine.lane).toBe(0)
    for (let i = 0; i < 9; i += 1) engine.move(1)
    expect(engine.lane).toBe(3)
  })
})
