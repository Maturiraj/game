import { seededRandom } from './seeded'
import type { ObstacleKind } from './worlds'

/** Redni broj staze slijeva, od 0. Staza ima koliko i ponuđenih odgovora. */
export type Lane = number
export type FlightMode = 'cruise' | 'segment' | 'gate'

export type FlightEntity = {
  kind: ObstacleKind | 'star'
  lane: Lane
  /** 1 je obzor, 0 je letjelica. */
  z: number
  passed: boolean
  hit: boolean
}

export type FlightGate = { z: number; resolved: boolean; correctLane: Lane | null; chosenLane: Lane | null }

export type FlightEvent =
  | { type: 'star' }
  | { type: 'hit' }
  | { type: 'segment_end'; clean: boolean }
  | { type: 'gate'; lane: Lane }

const WAVES = [
  { speed: 0.42, rows: 3, gap: 1.25, doubles: 0, gate: 0.36 },
  { speed: 0.52, rows: 4, gap: 1.05, doubles: 0.4, gate: 0.4 },
  { speed: 0.64, rows: 5, gap: 0.92, doubles: 0.7, gate: 0.44 },
] as const

/** Vrata čekaju na ovoj udaljenosti dok igrač ne odabere stazu. */
export const GATE_HOLD = 0.4
const INVULNERABLE_SECONDS = 0.9
const CRUISE_SPEED = 0.16
const HIT_DISTANCE = 0.55

export type FlightEngineOptions = { seed: number | string; obstacles: ObstacleKind[]; motorAssist?: boolean }

export class FlightEngine {
  mode: FlightMode = 'cruise'
  /** Glatki položaj letjelice u širinama staze, 0 je sredina ceste. */
  x = 0
  lane: Lane = 1
  lanes = 4
  /** Odabrana staza ispred vrata. null znači da igrač još nije birao. */
  chosen: Lane | null = null
  entities: FlightEntity[] = []
  gate: FlightGate | null = null
  scroll = 0
  speed = CRUISE_SPEED
  invulnerable = 0
  wave = 1
  private random: () => number
  private clean = true
  private events: FlightEvent[] = []

  constructor(private options: FlightEngineOptions) {
    this.random = seededRandom(`${options.seed}:flight`)
  }

  private get settings() {
    const wave = WAVES[Math.max(0, Math.min(WAVES.length - 1, this.wave - 1))]
    if (!this.options.motorAssist) return wave
    return { ...wave, speed: wave.speed * 0.6, gap: wave.gap * 1.6, doubles: 0, gate: wave.gate * 0.7 }
  }

  private center(lane: Lane) { return lane - (this.lanes - 1) / 2 }

  /** Mijenja broj staza prema sljedećem pitanju. Letjelica ostaje na najbližoj. */
  setLanes(count: number) {
    if (count === this.lanes) return
    const nearest = Math.round(this.x + (count - 1) / 2)
    this.lanes = count
    this.lane = Math.max(0, Math.min(count - 1, nearest))
  }

  cruise() {
    this.mode = 'cruise'
    this.entities = []
    this.chosen = null
  }

  startSegment(wave: number) {
    this.wave = wave
    this.mode = 'segment'
    this.gate = null
    this.clean = true
    this.entities = []
    const { rows, gap, speed, doubles } = this.settings
    let free = this.lane
    for (let row = 0; row < rows; row += 1) {
      const z = 1 + row * gap * speed
      // Slobodna staza uvijek je ista ili susjedna, pa se svaki red može izbjeći jednim pomakom.
      const all = Array.from({ length: this.lanes }, (_, lane) => lane)
      const reachable = all.filter((lane) => Math.abs(lane - free) === 1)
      const previous = free
      free = reachable[Math.floor(this.random() * reachable.length)]
      const others = all.filter((lane) => lane !== free)
      // Prepreka stoji na dosadašnjoj stazi, pa red traži pomak.
      const blocked = this.random() < doubles ? others : [previous]
      const kind = this.options.obstacles[Math.floor(this.random() * this.options.obstacles.length)]
      blocked.forEach((lane) => this.entities.push({ kind, lane, z, passed: false, hit: false }))
      this.entities.push({ kind: 'star', lane: free, z: z + 0.02, passed: false, hit: false })
    }
  }

  openGate() {
    this.mode = 'gate'
    this.entities = []
    this.chosen = null
    this.gate = { z: 1, resolved: false, correctLane: null, chosenLane: null }
  }

  /** Prikaz ishoda na vratima. Točnost odlučuje runda, a ne letna scena. */
  revealGate(correctLane: Lane) {
    if (this.gate) this.gate.correctLane = correctLane
  }

  select(lane: Lane) {
    // Prolaskom kroz vrata odgovor je konačan, i nakon što vrata nestanu s ekrana.
    if (this.mode === 'cruise' || (this.mode === 'gate' && (!this.gate || this.gate.resolved))) return
    this.lane = Math.max(0, Math.min(this.lanes - 1, lane))
    if (this.mode === 'gate') this.chosen = this.lane
  }

  move(direction: -1 | 1) {
    this.select(Math.max(0, Math.min(this.lanes - 1, this.lane + direction)))
  }

  step(dt: number): FlightEvent[] {
    this.events = []
    const { speed, gate: gateSpeed } = this.settings
    const holding = this.mode === 'gate' && this.gate !== null && !this.gate.resolved && this.chosen === null && this.gate.z <= GATE_HOLD
    const target = this.mode === 'segment' ? speed : this.mode === 'gate' && !holding ? gateSpeed : CRUISE_SPEED
    this.speed += (target - this.speed) * Math.min(1, dt * 4)
    this.scroll += this.speed * dt
    this.x += (this.center(this.lane) - this.x) * Math.min(1, dt * 11)
    this.invulnerable = Math.max(0, this.invulnerable - dt)

    if (this.mode === 'segment') this.stepSegment(dt * speed)
    if (this.gate) this.stepGate(dt * gateSpeed, holding)
    return this.events
  }

  private stepSegment(distance: number) {
    for (const entity of this.entities) {
      entity.z -= distance
      if (entity.passed || entity.z > 0.02) continue
      entity.passed = true
      if (Math.abs(this.center(entity.lane) - this.x) > HIT_DISTANCE) continue
      if (entity.kind === 'star') {
        entity.hit = true
        this.events.push({ type: 'star' })
      } else if (this.invulnerable <= 0) {
        entity.hit = true
        this.clean = false
        this.invulnerable = INVULNERABLE_SECONDS
        this.events.push({ type: 'hit' })
      }
    }
    this.entities = this.entities.filter((entity) => entity.z > -0.2)
    if (this.entities.length === 0) {
      this.cruise()
      this.events.push({ type: 'segment_end', clean: this.clean })
    }
  }

  private stepGate(distance: number, holding: boolean) {
    const gate = this.gate!
    if (gate.resolved) {
      // Vrata miruju dok poslužitelj ne potvrdi odgovor.
      if (gate.correctLane === null) return
      gate.z -= distance
      if (gate.z < -0.25) this.gate = null
      return
    }
    if (holding) return
    gate.z -= distance
    // Bez odabrane staze vrata ne mogu prići bliže, ma koliko dugačak bio korak.
    if (this.chosen === null) gate.z = Math.max(GATE_HOLD, gate.z)
    if (gate.z > 0 || this.chosen === null) return
    gate.resolved = true
    gate.chosenLane = this.chosen
    this.events.push({ type: 'gate', lane: this.chosen })
  }
}
