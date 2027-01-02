import type { FlightEngine, FlightEntity, FlightGate } from '@/lib/game-mode/flight-engine'
import type { FlightTheme, SceneryKind, WavePalette } from '@/lib/game-mode/worlds'

type Particle = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number; color: string }
type Prop = { side: number; z: number; index: number; scale: number }
type Sprite = HTMLCanvasElement

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const GOOD = '#5fe08d'
const BAD = '#ff7b72'
const GOLD = '#f5c842'
const ORANGE = '#ff6b2b'
const MAX_PARTICLES = 90

function sprite(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  const context = canvas.getContext('2d')
  if (context) draw(context)
  return canvas
}

function drawFighter(c: CanvasRenderingContext2D, theme: FlightTheme['craft']) {
  c.translate(160, 120)
  c.scale(4, 4)
  const shade = c.createLinearGradient(-36, 0, 36, 0)
  shade.addColorStop(0, theme.wing); shade.addColorStop(0.5, theme.body); shade.addColorStop(1, theme.wing)
  // Krila
  c.fillStyle = shade
  c.beginPath(); c.moveTo(-37, 5); c.quadraticCurveTo(-38, -1, -30, -3); c.lineTo(-5, -9); c.lineTo(5, -9); c.lineTo(30, -3)
  c.quadraticCurveTo(38, -1, 37, 5); c.lineTo(6, 6); c.lineTo(-6, 6); c.closePath(); c.fill()
  c.fillStyle = 'rgba(10,14,28,.28)'
  c.beginPath(); c.moveTo(-37, 5); c.lineTo(37, 5); c.lineTo(6, 6); c.lineTo(-6, 6); c.closePath(); c.fill()
  // Prepoznatljive pruge bez državnih oznaka
  c.fillStyle = theme.accent
  for (const side of [-1, 1]) { c.beginPath(); c.moveTo(side * 23, -4.6); c.lineTo(side * 27, -3.7); c.lineTo(side * 27, 5); c.lineTo(side * 23, 5.2); c.closePath(); c.fill() }
  // Rep
  c.fillStyle = theme.wing
  c.beginPath(); c.moveTo(-13, 23); c.lineTo(-3, 17); c.lineTo(3, 17); c.lineTo(13, 23); c.lineTo(12, 26); c.lineTo(-12, 26); c.closePath(); c.fill()
  // Trup
  const body = c.createLinearGradient(-6, 0, 6, 0)
  body.addColorStop(0, theme.wing); body.addColorStop(0.42, '#ffffff'); body.addColorStop(1, theme.wing)
  c.fillStyle = body
  c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(6.5, -20, 6, -4); c.quadraticCurveTo(5, 18, 1.8, 27); c.lineTo(-1.8, 27)
  c.quadraticCurveTo(-5, 18, -6, -4); c.quadraticCurveTo(-6.5, -20, 0, -24); c.fill()
  c.fillStyle = theme.accent
  c.beginPath(); c.moveTo(0, -25); c.quadraticCurveTo(5, -22, 5.6, -17); c.lineTo(-5.6, -17); c.quadraticCurveTo(-5, -22, 0, -25); c.fill()
  c.beginPath(); c.moveTo(0, 14); c.lineTo(1.7, 28); c.lineTo(-1.7, 28); c.closePath(); c.fill()
  const glass = c.createLinearGradient(0, -10, 0, 4)
  glass.addColorStop(0, '#9fd2ff'); glass.addColorStop(1, '#16294d')
  c.fillStyle = glass
  c.beginPath(); c.ellipse(0, -4, 3.3, 7, 0, 0, Math.PI * 2); c.fill()
}

function drawBalloon(c: CanvasRenderingContext2D) {
  c.translate(100, 70)
  c.strokeStyle = 'rgba(220,225,240,.55)'; c.lineWidth = 2
  for (const x of [-26, 0, 26]) { c.beginPath(); c.moveTo(x, 38); c.lineTo(x * 0.25, 128); c.stroke() }
  c.fillStyle = '#5c6479'
  c.beginPath(); c.moveTo(-48, 0); c.lineTo(-82, -30); c.lineTo(-76, 26); c.closePath(); c.fill()
  c.beginPath(); c.moveTo(48, 0); c.lineTo(82, -30); c.lineTo(76, 26); c.closePath(); c.fill()
  const skin = c.createRadialGradient(-18, -22, 6, 0, 0, 70)
  skin.addColorStop(0, '#eef1f8'); skin.addColorStop(0.55, '#a3abc0'); skin.addColorStop(1, '#5b6279')
  c.fillStyle = skin
  c.beginPath(); c.ellipse(0, 0, 62, 44, 0, 0, Math.PI * 2); c.fill()
  c.strokeStyle = ORANGE; c.lineWidth = 4; c.stroke()
  c.strokeStyle = 'rgba(40,46,66,.4)'; c.lineWidth = 2
  c.beginPath(); c.ellipse(0, 0, 26, 44, 0, 0, Math.PI * 2); c.stroke()
}

function drawFlak(c: CanvasRenderingContext2D) {
  c.translate(100, 100)
  const puffs = [[-38, 8, 34], [36, 12, 36], [0, -34, 38], [-14, 36, 34], [20, 38, 30], [0, 2, 46]]
  for (const [x, y, r] of puffs) {
    const smoke = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r)
    smoke.addColorStop(0, '#77727e'); smoke.addColorStop(0.7, '#37333f'); smoke.addColorStop(1, 'rgba(40,36,48,0)')
    c.fillStyle = smoke; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
  }
  const core = c.createRadialGradient(0, 0, 2, 0, 0, 40)
  core.addColorStop(0, '#fff2c0'); core.addColorStop(0.35, '#ff9a3c'); core.addColorStop(1, 'rgba(255,107,43,0)')
  c.fillStyle = core; c.beginPath(); c.arc(0, 0, 40, 0, Math.PI * 2); c.fill()
}

function drawStar(c: CanvasRenderingContext2D) {
  c.translate(60, 60)
  const halo = c.createRadialGradient(0, 0, 8, 0, 0, 58)
  halo.addColorStop(0, 'rgba(245,200,66,.55)'); halo.addColorStop(1, 'rgba(245,200,66,0)')
  c.fillStyle = halo; c.fillRect(-60, -60, 120, 120)
  c.fillStyle = GOLD; c.strokeStyle = '#fff6d2'; c.lineWidth = 3; c.lineJoin = 'round'
  c.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? 13 : 30, angle = -Math.PI / 2 + i * Math.PI / 5
    c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  c.closePath(); c.fill(); c.stroke()
}

function drawScenery(c: CanvasRenderingContext2D, kind: SceneryKind) {
  c.translate(60, 118)
  if (kind === 'tree') {
    c.fillStyle = '#0c1512'
    for (const [y, w] of [[-14, 30], [-42, 24], [-66, 17]]) { c.beginPath(); c.moveTo(0, y - 38); c.lineTo(w, y); c.lineTo(-w, y); c.closePath(); c.fill() }
    c.fillRect(-4, -16, 8, 16)
    return
  }
  c.fillStyle = '#12131d'
  if (kind === 'house') {
    c.fillRect(-32, -38, 64, 38)
    c.fillStyle = '#241a24'; c.beginPath(); c.moveTo(-40, -38); c.lineTo(0, -66); c.lineTo(40, -38); c.closePath(); c.fill()
    c.fillStyle = '#f5c842'; c.fillRect(-18, -26, 11, 13); c.fillRect(8, -26, 11, 13)
  } else if (kind === 'hangar') {
    c.beginPath(); c.moveTo(-52, 0); c.lineTo(-52, -20); c.quadraticCurveTo(0, -74, 52, -20); c.lineTo(52, 0); c.closePath(); c.fill()
    c.fillStyle = '#ff9a4a'; c.fillRect(-24, -22, 48, 22)
    c.fillStyle = '#12131d'; c.fillRect(-2, -22, 4, 22)
  } else {
    c.fillRect(-7, -96, 14, 96); c.fillRect(-20, -110, 40, 22)
    c.fillStyle = '#ffd98a'; c.fillRect(-15, -104, 30, 8)
  }
}

export class FlightRenderer {
  private context: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private horizon = 0
  private planeY = 0
  private spread = 0
  private ratio = 1
  private maxRatio = 2
  private slowFrames = 0
  private backdrops: Sprite[] = []
  private ridges: Array<[Sprite, Sprite]> = []
  private craft: Sprite
  private obstacles: Record<'balloon' | 'flak' | 'star', Sprite>
  private scenery: Record<SceneryKind, Sprite>
  private props: Prop[] = []
  private particles: Particle[] = []
  private time = 0
  private shownWave = 0
  private fade = 1
  private previousWave = 0
  private flash = 0
  private flashColor = GOOD
  private shake = 0
  private labels: string[] = []
  private labelLayouts = new Map<string, { size: number; lines: string[] }>()

  constructor(private canvas: HTMLCanvasElement, private theme: FlightTheme) {
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Preglednik ne podržava crtanje igre.')
    this.context = context
    this.craft = sprite(320, 240, (c) => drawFighter(c, theme.craft))
    this.obstacles = { balloon: sprite(200, 200, drawBalloon), flak: sprite(200, 200, drawFlak), star: sprite(120, 120, drawStar) }
    this.scenery = {
      tree: sprite(120, 120, (c) => drawScenery(c, 'tree')), house: sprite(120, 120, (c) => drawScenery(c, 'house')),
      hangar: sprite(120, 120, (c) => drawScenery(c, 'hangar')), tower: sprite(120, 120, (c) => drawScenery(c, 'tower')),
    }
    for (let index = 0; index < 16; index += 1) {
      this.props.push({ side: (index % 2 ? 1 : -1) * (1.75 + ((index * 37) % 10) / 7), z: index / 16, index, scale: 0.75 + ((index * 53) % 10) / 16 })
    }
  }

  /** `bottom` je visina upravljačke trake, a `laneSpread` razmak sredina staza u DOM-u. */
  resize(width: number, height: number, bottom: number, laneSpread: number) {
    this.spread = laneSpread
    this.horizon = height * 0.36
    // Između letjelice i trake ostaje mjesto za gumb „Pročitano”.
    this.targetPlaneY = Math.max(this.horizon + 60, height - bottom - Math.min(128, height * 0.16))
    if (width === this.width && height === this.height) return
    this.width = width; this.height = height
    this.planeY = this.targetPlaneY
    this.ratio = Math.min(this.maxRatio, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(width * this.ratio)
    this.canvas.height = Math.round(height * this.ratio)
    this.backdrops = this.theme.waves.map((wave, index) => this.paintBackdrop(wave, this.theme.stars[index]))
    this.ridges = this.theme.waves.map((wave) => [this.paintRidge(wave.ridges[0], 0.075, 3.1), this.paintRidge(wave.ridges[1], 0.05, 5.7)])
  }

  setLabels(labels: string[]) { this.labels = labels; this.labelLayouts.clear() }

  celebrate(lane: number) {
    this.flash = 1; this.flashColor = GOOD
    this.burst(this.width / 2 + this.offset(lane) * this.spread, this.planeY, [GOOD, GOLD, '#ffffff'], 26)
  }

  fail() { this.flash = 1; this.flashColor = BAD; this.shake = 1 }

  collect() { this.burst(this.width / 2 + this.craftX * this.spread, this.planeY - 20, [GOLD, '#fff3c4'], 9) }

  hit() { this.fail(); this.burst(this.width / 2 + this.craftX * this.spread, this.planeY, [ORANGE, '#55505e'], 16) }

  private craftX = 0
  private lanes = 4
  private targetPlaneY = 0

  private offset(lane: number) { return lane - (this.lanes - 1) / 2 }

  private burst(x: number, y: number, colors: string[], count: number) {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i += 1) {
      const angle = Math.random() * Math.PI * 2, speed = 60 + Math.random() * 210
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 0.5 + Math.random() * 0.5, age: 0, size: 2 + Math.random() * 3, color: colors[i % colors.length] })
    }
  }

  private paintBackdrop(wave: WavePalette, stars: boolean) {
    const { width: W, height: H, horizon } = this
    // Nebo i tlo su glatki prijelazi, pa je dovoljna polovična razlučivost.
    return sprite(W / 2, H / 2, (c) => {
      c.scale(0.5, 0.5)
      const sky = c.createLinearGradient(0, 0, 0, horizon)
      sky.addColorStop(0, wave.sky[0]); sky.addColorStop(0.55, wave.sky[1]); sky.addColorStop(1, wave.sky[2])
      c.fillStyle = sky; c.fillRect(0, 0, W, horizon + 1)
      if (stars) {
        c.fillStyle = '#fff'
        for (let i = 0; i < 70; i += 1) {
          c.globalAlpha = 0.25 + ((i * 29) % 10) / 16
          const size = i % 9 === 0 ? 3 : 2
          c.fillRect((i * 137.5) % W, ((i * 71.3) % 100) / 100 * horizon * 0.75, size, size)
        }
        c.globalAlpha = 1
      }
      const glow = c.createRadialGradient(W / 2, horizon, 4, W / 2, horizon, Math.max(W * 0.55, 260))
      glow.addColorStop(0, `rgba(${wave.glow},.75)`); glow.addColorStop(1, `rgba(${wave.glow},0)`)
      c.fillStyle = glow; c.fillRect(0, 0, W, horizon + 1)
      const ground = c.createLinearGradient(0, horizon, 0, H)
      ground.addColorStop(0, wave.ground[0]); ground.addColorStop(0.6, wave.ground[1]); ground.addColorStop(1, wave.ground[1])
      c.fillStyle = ground; c.fillRect(0, horizon, W, H - horizon)
    })
  }

  private paintRidge(color: string, height: number, frequency: number) {
    const W = this.width + 80, H = this.height * height + 4
    return sprite(W, H, (c) => {
      c.fillStyle = color
      c.beginPath(); c.moveTo(0, H)
      for (let x = 0; x <= W; x += 14) {
        const u = x / W * Math.PI * frequency
        c.lineTo(x, H - 4 - (0.5 + 0.28 * Math.sin(u * 1.7) + 0.22 * Math.sin(u * 4.3 + 1)) * (H - 4))
      }
      c.lineTo(W, H); c.closePath(); c.fill()
    })
  }

  private project(z: number, lane: number) {
    const t = z >= 0 ? Math.pow(1 - Math.min(z, 1), 1.9) : 1 - z * 1.9
    return { x: this.width / 2 + lane * lerp(this.spread * 0.13, this.spread, t), y: this.horizon + (this.planeY - this.horizon) * t, s: lerp(0.1, 1, t), t }
  }

  /** Kad mobitel ne stigne 60 slika u sekundi, smanji razlučivost umjesto brzine igre. */
  private adapt(dt: number) {
    this.slowFrames = dt > 0.021 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5)
    if (this.slowFrames < 45 || this.ratio <= 1) return
    this.slowFrames = 0
    this.maxRatio = Math.max(1, this.ratio - 0.5)
    this.ratio = this.maxRatio
    this.canvas.width = Math.round(this.width * this.ratio)
    this.canvas.height = Math.round(this.height * this.ratio)
  }

  draw(engine: FlightEngine, dt: number) {
    if (!this.width) return
    this.adapt(dt)
    this.time += dt
    this.craftX = engine.x
    this.lanes = engine.lanes
    this.planeY += (this.targetPlaneY - this.planeY) * Math.min(1, dt * 7)
    this.flash = Math.max(0, this.flash - dt * 1.8)
    this.shake = Math.max(0, this.shake - dt * 3)
    const wave = clamp(engine.wave - 1, 0, 2)
    if (wave !== this.shownWave) { this.previousWave = this.shownWave; this.shownWave = wave; this.fade = 0 }
    this.fade = Math.min(1, this.fade + dt * 0.7)

    const c = this.context
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    c.globalAlpha = 1
    this.drawBackdrop(this.fade < 1 ? this.previousWave : wave)
    if (this.fade < 1) { c.globalAlpha = this.fade; this.drawBackdrop(wave); c.globalAlpha = 1 }
    if (this.shake > 0) c.translate(Math.sin(this.time * 70) * 7 * this.shake, Math.cos(this.time * 55) * 4 * this.shake)
    this.drawGround(engine, this.theme.waves[wave])
    this.drawProps(engine, dt, wave)
    // Od daljih prema bližima.
    for (let i = engine.entities.length - 1; i >= 0; i -= 1) if (engine.entities[i].z > 0) this.drawEntity(engine.entities[i])
    if (engine.gate && engine.gate.z >= 0) this.drawGate(engine.gate, engine.chosen)
    this.drawCraft(engine)
    for (const entity of engine.entities) if (entity.z <= 0 && !entity.hit) this.drawEntity(entity)
    if (engine.gate && engine.gate.z < 0) this.drawGate(engine.gate, engine.chosen)
    this.drawParticles(dt)
    if (this.flash > 0) {
      c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
      c.globalAlpha = this.flash * 0.7; c.strokeStyle = this.flashColor; c.lineWidth = 14
      c.strokeRect(0, 0, this.width, this.height); c.globalAlpha = 1
    }
  }

  private drawBackdrop(index: number) {
    const c = this.context
    c.drawImage(this.backdrops[index], 0, 0, this.width, this.height)
    const [far, near] = this.ridges[index]
    c.drawImage(far, -40 - this.craftX * 8, this.horizon - far.height + 3)
    c.drawImage(near, -40 - this.craftX * 18, this.horizon - near.height + 3)
  }

  private drawGround(engine: FlightEngine, wave: WavePalette) {
    const c = this.context, spacing = 0.09
    const offset = engine.scroll % (spacing * 2)
    c.fillStyle = `rgb(${wave.stripe})`
    for (let z = -offset + spacing * 12; z > -spacing * 2; z -= spacing * 2) {
      const far = this.project(z + spacing, 0), near = this.project(z, 0)
      if (far.t <= 0) continue
      c.globalAlpha = 0.02 + 0.05 * Math.min(1, near.t)
      c.fillRect(0, far.y, this.width, Math.max(1, near.y - far.y))
    }
    c.globalAlpha = 0.3
    c.strokeStyle = `rgb(${wave.stripe})`; c.lineWidth = 1.5
    c.beginPath()
    for (let edge = 0; edge <= this.lanes; edge += 1) {
      const side = edge - this.lanes / 2
      const from = this.project(1, side), to = this.project(-0.3, side)
      c.moveTo(from.x, from.y); c.lineTo(to.x, to.y)
    }
    c.stroke(); c.globalAlpha = 1
  }

  private drawProps(engine: FlightEngine, dt: number, wave: number) {
    const c = this.context, kinds = this.theme.scenery[wave]
    for (const prop of this.props) {
      prop.z -= engine.speed * dt
      if (prop.z < -0.35) prop.z += 1.35
    }
    this.props.sort((a, b) => b.z - a.z)
    for (const prop of this.props) {
      if (prop.z > 1) continue
      const point = this.project(prop.z, prop.side + Math.sign(prop.side) * (this.lanes / 2 - 1.5))
      if (point.x < -120 || point.x > this.width + 120) continue
      const size = 150 * point.s * prop.scale
      c.globalAlpha = clamp(point.t * 5, 0, 1)
      c.drawImage(this.scenery[kinds[prop.index % kinds.length]], point.x - size / 2, point.y + 26 * point.s - size, size, size)
    }
    c.globalAlpha = 1
  }

  private drawEntity(entity: FlightEntity) {
    if (entity.z > 1 || (entity.hit && entity.kind === 'star')) return
    const c = this.context, point = this.project(entity.z, this.offset(entity.lane))
    const base = Math.min(this.spread, 190)
    const pulse = 1 + Math.sin(this.time * 6 + entity.lane) * 0.05
    const size = base * point.s * (entity.kind === 'star' ? 0.62 * pulse : entity.kind === 'flak' ? 1.05 * pulse : 1.12)
    c.globalAlpha = clamp((1 - entity.z) * 6, 0, 1) * (entity.z < 0 ? clamp(1 + entity.z * 5, 0, 1) : 1)
    c.drawImage(this.obstacles[entity.kind], point.x - size / 2, point.y - size * 0.55, size, size)
    c.globalAlpha = 1
  }

  private drawGate(gate: FlightGate, chosen: number | null) {
    const c = this.context
    for (let lane = 0; lane < this.lanes; lane += 1) {
      const point = this.project(gate.z, this.offset(lane))
      const width = this.spread * 0.92 * point.s, height = Math.min(this.spread, 170) * 0.86 * point.s
      const x = point.x - width / 2, y = point.y - height * 0.72
      const isCorrect = gate.resolved && gate.correctLane === lane
      const isWrong = gate.resolved && gate.correctLane !== null && gate.chosenLane === lane && gate.correctLane !== lane
      const active = !gate.resolved && chosen === lane
      const color = isCorrect ? GOOD : isWrong ? BAD : active ? GOLD : '#aeb8d6'
      c.globalAlpha = clamp((1 - gate.z) * 6, 0, 1) * (gate.z < 0 ? clamp(1 + gate.z * 4, 0, 1) : 1)
      c.fillStyle = isCorrect ? 'rgba(24,84,50,.72)' : isWrong ? 'rgba(98,28,28,.72)' : active ? 'rgba(90,48,16,.66)' : 'rgba(12,16,34,.66)'
      c.beginPath(); c.roundRect(x, y, width, height, 14 * point.s + 2); c.fill()
      c.strokeStyle = color; c.lineWidth = Math.max(1.5, (active || isCorrect || isWrong ? 6 : 3) * point.s); c.stroke()
      const mark = isCorrect ? '✓' : isWrong ? '✕' : String(lane + 1)
      const showLabel = width > 110 && this.labels[lane]
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'
      c.font = `800 ${Math.max(15, 34 * point.s)}px system-ui, sans-serif`
      c.fillText(mark, point.x, y + height * (showLabel ? 0.27 : 0.5))
      if (showLabel) this.drawLabel(this.labels[lane], point.x, y + height * 0.66, width - 14)
    }
    c.globalAlpha = 1
  }

  private drawLabel(text: string, x: number, y: number, width: number) {
    const c = this.context
    // Prijelom se računa jednom po širini, jer vrata mogu čekati dugo.
    const key = `${Math.round(width / 4)}:${text}`
    let layout = this.labelLayouts.get(key)
    if (!layout) { layout = this.layoutLabel(text, width); this.labelLayouts.set(key, layout) }
    const { size, lines } = layout
    c.fillStyle = '#fff'; c.font = `700 ${size}px system-ui, sans-serif`
    lines.forEach((line, index) => c.fillText(line, x, y + (index - (lines.length - 1) / 2) * size * 1.15, width))
  }

  private layoutLabel(text: string, width: number) {
    const c = this.context
    let size = clamp(width / 7.5, 14, 22), lines: string[] = []
    for (; size >= 12; size -= 1) {
      c.font = `700 ${size}px system-ui, sans-serif`
      lines = ['']
      for (const word of text.split(' ')) {
        const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
        if (c.measureText(next).width <= width || !lines[lines.length - 1]) lines[lines.length - 1] = next
        else lines.push(word)
      }
      if (lines.length <= 3 && lines.every((line) => c.measureText(line).width <= width)) break
    }
    return { size, lines: lines.slice(0, 3) }
  }

  private drawCraft(engine: FlightEngine) {
    const c = this.context
    const x = this.width / 2 + engine.x * this.spread, y = this.planeY + Math.sin(this.time * 2.2) * 4
    const size = Math.min(clamp(this.spread * 1.02, 88, 168), this.height * 0.24), bank = clamp((this.offset(engine.lane) - engine.x) * 0.55, -0.5, 0.5)
    c.fillStyle = 'rgba(0,0,0,.34)'
    c.beginPath(); c.ellipse(x, this.planeY + size * 0.42, size * 0.36, size * 0.06, 0, 0, Math.PI * 2); c.fill()
    if (engine.invulnerable > 0 && Math.sin(this.time * 40) > 0.2) c.globalAlpha = 0.35
    c.save(); c.translate(x, y); c.rotate(bank); c.scale(1 - Math.abs(bank) * 0.25, 1)
    // Mlaz iza letjelice prati brzinu.
    const trail = 20 + engine.speed * 70
    c.fillStyle = 'rgba(255,170,90,.28)'
    for (const side of [-0.33, 0.33]) { c.beginPath(); c.moveTo(side * size - 2, 6); c.lineTo(side * size + 2, 6); c.lineTo(side * size, 6 + trail); c.closePath(); c.fill() }
    c.drawImage(this.craft, -size / 2, -size * 0.375, size, size * 0.75)
    c.fillStyle = 'rgba(225,235,255,.22)'
    c.beginPath(); c.ellipse(0, -size * 0.32, size * 0.17, size * 0.045, 0, 0, Math.PI * 2); c.fill()
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2
    const blade = Math.cos(this.time * 47) * size * 0.17
    c.beginPath(); c.moveTo(-blade, -size * 0.32); c.lineTo(blade, -size * 0.32); c.stroke()
    c.restore(); c.globalAlpha = 1
  }

  private drawParticles(dt: number) {
    const c = this.context
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i]
      p.age += dt
      if (p.age >= p.life) { this.particles.splice(i, 1); continue }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt
      c.globalAlpha = 1 - p.age / p.life; c.fillStyle = p.color
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    }
    c.globalAlpha = 1
  }
}
