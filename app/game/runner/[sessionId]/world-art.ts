import type { CraftKind, FlightTheme, HorizonKind, ObstacleKind, PickupKind, SceneryKind } from '@/lib/game-mode/worlds'

/**
 * Crteži svjetova. Svaki se nacrta jednom u pomoćno platno, pa složenost crteža ne utječe
 * na brzinu igre. Sve je vlastito i vektorsko, bez slika i oznaka trećih strana.
 */
type C = CanvasRenderingContext2D
type Draw = (c: C) => void

const GOLD = '#f5c842', ORANGE = '#ff6b2b', DARK = '#12131d', LIGHT = '#eef1f8', STEEL = '#8f9bb0'

const shape = (c: C, fill: string | CanvasGradient, points: number[], stroke?: string, width = 3) => {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath(); c.fillStyle = fill; c.fill()
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
const oval = (c: C, fill: string | CanvasGradient, x: number, y: number, rx: number, ry = rx, stroke?: string, width = 3) => {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill()
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
const box = (c: C, fill: string | CanvasGradient, x: number, y: number, w: number, h: number, r = 0, stroke?: string, width = 3) => {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill()
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
const line = (c: C, color: string, width: number, points: number[]) => {
  c.beginPath(); c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.stroke()
}
const text = (c: C, value: string, x: number, y: number, size: number, color: string) => {
  c.font = `900 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(value, x, y)
}
const across = (c: C, half: number, edge: string, middle: string) => {
  const g = c.createLinearGradient(-half, 0, half, 0)
  g.addColorStop(0, edge); g.addColorStop(0.45, middle); g.addColorStop(1, edge)
  return g
}
const ball = (c: C, x: number, y: number, r: number, light: string, dark: string) => {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  g.addColorStop(0, light); g.addColorStop(1, dark)
  return g
}
const spikes = (c: C, count: number, inner: number, outer: number) => {
  c.beginPath()
  for (let i = 0; i < count * 2; i += 1) { const r = i % 2 ? inner : outer, a = -Math.PI / 2 + i * Math.PI / count; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  c.closePath()
}

/* Letjelice: platno 320 × 240, ishodište u sredini, nos prema gore. */
const CRAFTS: Record<CraftKind, (c: C, body: string, wing: string, accent: string) => void> = {
  fighter(c, body, wing, accent) {
    c.scale(4, 4)
    c.fillStyle = across(c, 36, wing, body)
    c.beginPath(); c.moveTo(-37, 5); c.quadraticCurveTo(-38, -1, -30, -3); c.lineTo(-5, -9); c.lineTo(5, -9); c.lineTo(30, -3)
    c.quadraticCurveTo(38, -1, 37, 5); c.lineTo(6, 6); c.lineTo(-6, 6); c.closePath(); c.fill()
    for (const s of [-1, 1]) shape(c, accent, [s * 23, -4.6, s * 27, -3.7, s * 27, 5, s * 23, 5.2])
    shape(c, wing, [-13, 23, -3, 17, 3, 17, 13, 23, 12, 26, -12, 26])
    c.fillStyle = across(c, 6, wing, '#ffffff')
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(6.5, -20, 6, -4); c.quadraticCurveTo(5, 18, 1.8, 27); c.lineTo(-1.8, 27)
    c.quadraticCurveTo(-5, 18, -6, -4); c.quadraticCurveTo(-6.5, -20, 0, -24); c.fill()
    c.fillStyle = accent
    c.beginPath(); c.moveTo(0, -25); c.quadraticCurveTo(5, -22, 5.6, -17); c.lineTo(-5.6, -17); c.quadraticCurveTo(-5, -22, 0, -25); c.fill()
    shape(c, accent, [0, 14, 1.7, 28, -1.7, 28])
    oval(c, '#3f6aa8', 0, -4, 3.3, 7)
  },
  paper(c, body, wing, accent) {
    shape(c, wing, [0, -100, -120, 70, -28, 48]); shape(c, body, [0, -100, 120, 70, 28, 48])
    shape(c, '#ffffff', [0, -100, -28, 48, 0, 92]); shape(c, '#c9d0de', [0, -100, 28, 48, 0, 92])
    line(c, accent, 5, [-104, 62, -34, 44]); line(c, accent, 5, [104, 62, 34, 44])
  },
  rocket(c, body, wing, accent) {
    shape(c, accent, [-32, 20, -78, 82, -30, 70]); shape(c, accent, [32, 20, 78, 82, 30, 70])
    c.fillStyle = across(c, 36, wing, '#ffffff')
    c.beginPath(); c.moveTo(0, -110); c.quadraticCurveTo(44, -60, 34, 74); c.lineTo(-34, 74); c.quadraticCurveTo(-44, -60, 0, -110); c.fill()
    c.fillStyle = accent; c.beginPath(); c.moveTo(0, -110); c.quadraticCurveTo(24, -84, 31, -50); c.lineTo(-31, -50); c.quadraticCurveTo(-24, -84, 0, -110); c.fill()
    oval(c, '#3f6aa8', 0, -18, 17, 17, body, 6); box(c, '#4a5266', -20, 74, 40, 14, 4)
    shape(c, '#ffb347', [-16, 88, 16, 88, 0, 116])
  },
  liner(c, body, wing, accent) {
    c.fillStyle = across(c, 52, '#1d2740', '#40527c')
    c.beginPath(); c.moveTo(0, -112); c.quadraticCurveTo(56, -50, 48, 100); c.lineTo(-48, 100); c.quadraticCurveTo(-56, -50, 0, -112); c.fill()
    c.fillStyle = across(c, 36, wing, '#ffffff')
    c.beginPath(); c.moveTo(0, -74); c.quadraticCurveTo(36, -30, 34, 84); c.lineTo(-34, 84); c.quadraticCurveTo(-36, -30, 0, -74); c.fill()
    for (const y of [-14, 24, 62]) { oval(c, accent, 0, y, 15, 12); oval(c, DARK, 0, y - 2, 9, 6) }
    line(c, body, 3, [-26, -34, 26, -34])
  },
  sailboat(c, body, wing, accent) {
    c.fillStyle = across(c, 34, '#6b3f22', '#b9763f')
    c.beginPath(); c.moveTo(0, -84); c.quadraticCurveTo(42, -20, 28, 96); c.lineTo(-28, 96); c.quadraticCurveTo(-42, -20, 0, -84); c.fill()
    c.fillStyle = across(c, 90, wing, '#ffffff')
    c.beginPath(); c.moveTo(-88, 24); c.quadraticCurveTo(0, -58, 88, 24); c.quadraticCurveTo(0, -4, -88, 24); c.fill()
    c.fillStyle = body; c.beginPath(); c.moveTo(-60, 64); c.quadraticCurveTo(0, 14, 60, 64); c.quadraticCurveTo(0, 42, -60, 64); c.fill()
    line(c, accent, 7, [-70, 13, 0, -14, 70, 13]); oval(c, '#4d2c17', 0, 2, 7)
  },
  capsule(c, body, wing, accent) {
    for (const s of [-1, 1]) { box(c, wing, s * 58 - 13, 0, 26, 62, 13); oval(c, accent, s * 58, 62, 9, 9) }
    c.fillStyle = across(c, 46, wing, '#ffffff'); c.beginPath(); c.roundRect(-46, -92, 92, 176, 46); c.fill()
    c.save(); c.beginPath(); c.roundRect(-46, -92, 92, 176, 46); c.clip(); c.fillStyle = accent; c.fillRect(-46, 26, 92, 60); c.restore()
    oval(c, ball(c, 0, -40, 30, '#d5f1ff', '#2f6f9f'), 0, -40, 28, 30, body, 5)
    line(c, LIGHT, 8, [0, 40, 0, 68]); line(c, LIGHT, 8, [-14, 54, 14, 54])
  },
  flask(c, body, wing, accent) {
    for (const s of [-1, 1]) shape(c, wing, [s * 40, 20, s * 108, 64, s * 104, 82, s * 44, 70])
    c.fillStyle = 'rgba(225,240,255,.9)'
    c.beginPath(); c.moveTo(-18, -92); c.lineTo(18, -92); c.lineTo(18, -30); c.quadraticCurveTo(74, 60, 56, 92); c.lineTo(-56, 92); c.quadraticCurveTo(-74, 60, -18, -30); c.closePath(); c.fill()
    c.save(); c.clip(); c.fillStyle = '#48d17e'; c.fillRect(-90, 24, 180, 80); oval(c, '#a6f5c3', -18, 50, 9); oval(c, '#a6f5c3', 20, 68, 12); oval(c, '#a6f5c3', 8, 38, 6); c.restore()
    box(c, accent, -26, -106, 52, 20, 7); line(c, body, 5, [-10, -78, -10, -34])
  },
  maglev(c, body, wing, accent) {
    c.fillStyle = across(c, 54, wing, '#ffffff')
    c.beginPath(); c.moveTo(0, -112); c.quadraticCurveTo(58, -84, 54, 60); c.lineTo(42, 96); c.lineTo(-42, 96); c.lineTo(-54, 60); c.quadraticCurveTo(-58, -84, 0, -112); c.fill()
    c.fillStyle = '#23407a'; c.beginPath(); c.moveTo(0, -84); c.quadraticCurveTo(34, -70, 30, -26); c.lineTo(-30, -26); c.quadraticCurveTo(-34, -70, 0, -84); c.fill()
    for (const s of [-1, 1]) { box(c, accent, s * 44 - 6, -30, 12, 104, 6); oval(c, '#8fd0ff', s * 26, 88, 11, 7) }
    line(c, body, 6, [0, -10, 0, 70])
  },
  airballoon(c, body, wing, accent) {
    const colors = [accent, GOLD, body, GOLD, accent]
    oval(c, accent, 0, -30, 76, 80)
    c.save(); c.beginPath(); c.ellipse(0, -30, 76, 80, 0, 0, Math.PI * 2); c.clip()
    ;[76, 50, 20].forEach((w, i) => oval(c, colors[i], 0, -30, w, 84)); c.restore()
    line(c, wing, 3, [-34, 42, -17, 78]); line(c, wing, 3, [34, 42, 17, 78]); box(c, '#8a5a34', -20, 76, 40, 30, 7, '#5d3a1f', 4)
  },
  thought(c, body, wing, accent) {
    for (const [x, y, r] of [[-50, -8, 40], [48, -10, 42], [0, -44, 46], [-26, 34, 40], [30, 34, 38], [0, 0, 50]]) oval(c, ball(c, x, y, r, '#ffffff', body), x, y, r)
    oval(c, wing, -14, 84, 14, 11); oval(c, wing, 6, 106, 8, 6)
    line(c, accent, 9, [-34, 6, -16, -22, 0, 8, 18, -24, 36, 6])
  },
  bus(c, body, wing, accent) {
    for (const s of [-1, 1]) for (const y of [-56, 46]) box(c, DARK, s * 56 - 9, y, 18, 38, 7)
    c.fillStyle = across(c, 54, '#2b4f96', '#5f93ea'); c.beginPath(); c.roundRect(-54, -104, 108, 204, 22); c.fill()
    box(c, '#1b2b52', -42, -94, 84, 30, 10); box(c, body, -40, -52, 80, 124, 8)
    text(c, '✓', 0, 10, 76, accent); box(c, wing, -40, 82, 80, 10, 5)
  },
  owl(c, body, wing, accent) {
    for (const s of [-1, 1]) {
      // Zaobljena krila s perima na stražnjem rubu
      for (let i = 0; i < 6; i += 1) oval(c, i % 2 ? '#a87a4c' : '#8c6239', s * (46 + i * 17), 26 - i * 7, 13, 34 - i * 2)
      c.fillStyle = '#c39560'; c.beginPath(); c.moveTo(s * 18, -34); c.bezierCurveTo(s * 60, -62, s * 126, -52, s * 144, -14); c.bezierCurveTo(s * 110, 0, s * 60, 6, s * 20, 24); c.fill()
    }
    for (const x of [-18, 0, 18]) oval(c, '#8c6239', x, 84, 12, 26)
    oval(c, ball(c, 0, 14, 60, '#e3bd8a', '#9a6d40'), 0, 14, 38, 60)
    oval(c, '#a87a4c', 0, -62, 42, 36); shape(c, '#a87a4c', [-40, -74, -38, -100, -16, -90]); shape(c, '#a87a4c', [40, -74, 38, -100, 16, -90])
    for (const s of [-1, 1]) { oval(c, body, s * 17, -62, 18, 19); oval(c, GOLD, s * 16, -64, 10); oval(c, DARK, s * 16, -64, 5) }
    shape(c, accent, [-6, -56, 6, -56, 0, -42]); line(c, wing, 4, [-14, 6, 0, 14, 14, 6]); line(c, wing, 4, [-14, 28, 0, 36, 14, 28])
  },
  packet(c, body, wing, accent) {
    for (const y of [-54, -18, 18, 54]) { line(c, GOLD, 9, [-94, y, -62, y]); line(c, GOLD, 9, [94, y, 62, y]) }
    box(c, across(c, 66, '#1f2a52', '#3d50a0'), -66, -84, 132, 168, 16, wing, 5); shape(c, accent, [0, -112, 28, -84, -28, -84])
    box(c, '#10162e', -42, -54, 84, 108, 10); text(c, '1 0', 0, -22, 42, '#7dffb2'); text(c, '0 1', 0, 24, 42, '#7dffb2'); line(c, body, 4, [-52, 70, 52, 70])
  },
  glider(c, body, wing, accent) {
    shape(c, accent, [0, -92, -138, 46, -60, 26]); shape(c, GOLD, [0, -92, -60, 26, 0, 12]); shape(c, body, [0, -92, 60, 26, 0, 12]); shape(c, accent, [0, -92, 138, 46, 60, 26])
    line(c, '#4a5266', 5, [0, -92, 0, 60]); line(c, '#4a5266', 4, [-34, 58, 34, 58]); oval(c, '#33415f', 0, 62, 13, 34); oval(c, wing, 0, 34, 12)
  },
  dove(c, body, wing, accent) {
    for (const s of [-1, 1]) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(s * 12, -26); c.quadraticCurveTo(s * 88, -92, s * 144, -8); c.quadraticCurveTo(s * 98, -14, s * 88, 16); c.quadraticCurveTo(s * 60, 2, s * 48, 32); c.quadraticCurveTo(s * 30, 18, s * 12, 34); c.fill()
      line(c, wing, 3, [s * 44, -44, s * 84, -2]); line(c, wing, 3, [s * 28, -22, s * 50, 16])
    }
    shape(c, body, [-12, 44, 12, 44, 34, 104, 0, 92, -34, 104]); oval(c, ball(c, 0, 4, 54, '#ffffff', body), 0, 6, 24, 54); oval(c, '#ffffff', 0, -58, 18, 20); shape(c, accent, [-6, -76, 6, -76, 0, -92])
  },
  note(c, body, wing, accent) {
    for (const s of [-1, 1]) { c.fillStyle = s < 0 ? wing : body; c.beginPath(); c.moveTo(s * 26, 6); c.quadraticCurveTo(s * 100, -64, s * 138, 20); c.quadraticCurveTo(s * 84, 14, s * 30, 52); c.fill() }
    line(c, LIGHT, 12, [-30, 56, -30, -78]); line(c, LIGHT, 12, [40, 40, 40, -94]); shape(c, accent, [-36, -78, 46, -98, 46, -62, -36, -42])
    oval(c, ball(c, -48, 60, 28, '#ffffff', body), -48, 60, 27, 20); oval(c, ball(c, 22, 44, 28, '#ffffff', body), 22, 44, 27, 20)
  },
}

/* Prepreke: platno 200 × 200, ishodište u sredini. Narančasti sjaj kaže „ne diraj” u svakom svijetu. */
const cloud = (c: C, light: string, dark: string) => { for (const [x, y, r] of [[-44, 10, 32], [44, 12, 32], [-16, -18, 38], [24, -14, 34], [0, 16, 38]]) oval(c, ball(c, x, y, r, light, dark), x, y, r) }
const OBSTACLES: Record<ObstacleKind, Draw> = {
  balloon(c) {
    for (const x of [-26, 0, 26]) line(c, 'rgba(220,225,240,.6)', 2, [x, 26, x * 0.25, 94])
    shape(c, '#5c6479', [-44, -26, -82, -58, -76, 0]); shape(c, '#5c6479', [44, -26, 82, -58, 76, 0]); oval(c, ball(c, 0, -26, 62, LIGHT, '#5b6279'), 0, -26, 62, 44)
  },
  flak(c) {
    for (const [x, y, r] of [[-38, 8, 34], [36, 12, 36], [0, -34, 38], [-14, 36, 34], [20, 38, 30], [0, 2, 46]]) oval(c, ball(c, x, y, r, '#7d7884', '#37333f'), x, y, r)
    oval(c, ball(c, 0, 0, 36, '#fff2c0', '#ff8a3c'), 0, 0, 30)
  },
  ink(c) { c.fillStyle = '#241a4a'; spikes(c, 9, 48, 76); c.fill(); oval(c, '#241a4a', 0, 0, 58); oval(c, '#241a4a', 66, 50, 12); oval(c, '#241a4a', -70, -42, 9); oval(c, 'rgba(190,170,255,.55)', -20, -22, 13, 9) },
  barrier(c) {
    for (const x of [-58, 58]) box(c, '#6f7890', x - 7, -20, 14, 96, 4)
    c.save(); c.beginPath(); c.roundRect(-84, -44, 168, 58, 10); c.clip(); c.fillStyle = '#ffffff'; c.fillRect(-84, -44, 168, 58); for (let x = -110; x < 100; x += 48) shape(c, '#e0452f', [x, 14, x + 24, 14, x + 48, -44, x + 24, -44]); c.restore()
  },
  asteroid(c) { shape(c, ball(c, 0, 0, 80, '#b3a08e', '#4d423c'), [-70, -18, -46, -62, 4, -74, 54, -52, 74, 0, 56, 52, 8, 74, -48, 58]); for (const [x, y, r] of [[-22, -20, 15], [28, 12, 19], [-20, 34, 10], [22, -42, 8]]) oval(c, 'rgba(40,32,28,.55)', x, y, r, r * 0.85) },
  satellite(c) { for (const s of [-1, 1]) { box(c, '#2f56a8', s < 0 ? -88 : 32, -24, 56, 48, 4, '#a8c4ff', 3); line(c, '#a8c4ff', 2, [s * 60, -24, s * 60, 24]) } box(c, ball(c, 0, 0, 50, '#ffffff', '#7a8398'), -30, -40, 60, 80, 9); line(c, LIGHT, 5, [0, -40, 0, -66]); oval(c, '#ff5b4d', 0, -70, 9) },
  iceberg(c) { shape(c, '#cfeeff', [-78, 52, -48, -18, -20, 0, 6, -76, 38, -28, 78, 52]); shape(c, '#8cc6e8', [6, -76, 38, -28, 78, 52, 20, 52]); shape(c, '#ffffff', [6, -76, -6, -34, 14, -44, 26, -46]) },
  buoy(c) { shape(c, '#e0452f', [-34, 34, -16, -42, 16, -42, 34, 34]); shape(c, '#ffffff', [-27, 6, -22, -16, 22, -16, 27, 6]); oval(c, '#b03423', 0, 40, 54, 18); line(c, LIGHT, 6, [0, -42, 0, -62]); oval(c, '#ffd86b', 0, -70, 11) },
  rock(c) { shape(c, '#7c8496', [-76, 56, -56, -8, -18, -56, 24, -44, 62, -2, 78, 56]); shape(c, '#565d70', [24, -44, 62, -2, 78, 56, 14, 56, 2, -4]); shape(c, '#a6aec0', [-18, -56, 24, -44, 2, -4, -30, -14]) },
  whirlpool(c) { c.scale(1, 0.62); oval(c, '#0d4a63', 0, 10, 82); for (const [r, a] of [[72, 0.3], [54, 1.7], [36, 3.2], [18, 4.4]]) { c.beginPath(); c.strokeStyle = '#c4f1ff'; c.lineWidth = 9; c.lineCap = 'round'; c.arc(0, 10, r, a, a + 4.4); c.stroke() } },
  virus(c) { for (let i = 0; i < 12; i += 1) { const a = i * Math.PI / 6; line(c, '#5d9c3a', 7, [Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a) * 72, Math.sin(a) * 72]); oval(c, '#b7f07a', Math.cos(a) * 76, Math.sin(a) * 76, 9) } oval(c, ball(c, 0, 0, 52, '#c8f59a', '#3f7a2a'), 0, 0, 52); for (const [x, y] of [[-16, -14], [20, 4], [-8, 22]]) oval(c, 'rgba(30,70,20,.5)', x, y, 9) },
  clot(c) { for (const [x, y, r] of [[-38, 14, 36], [38, 18, 36], [0, -30, 42], [-6, 34, 34], [0, 4, 40]]) oval(c, ball(c, x, y, r, '#c9405a', '#5a0f22'), x, y, r); line(c, 'rgba(255,205,150,.65)', 4, [-64, -8, -10, 14, 60, -12]); line(c, 'rgba(255,205,150,.65)', 4, [-48, 40, 4, 0, 46, 44]) },
  drum(c) { box(c, across(c, 48, '#9c7412', '#f3c33c'), -48, -64, 96, 132, 12); for (const y of [-34, 30]) line(c, '#6f520c', 6, [-48, y, 48, y]); shape(c, DARK, [0, -24, 27, 22, -27, 22]); text(c, '!', 0, 5, 32, '#f3c33c') },
  flame(c) { c.fillStyle = '#ff5a2b'; c.beginPath(); c.moveTo(0, -84); c.bezierCurveTo(14, -40, 66, -20, 54, 34); c.bezierCurveTo(46, 78, -46, 78, -54, 34); c.bezierCurveTo(-60, 4, -26, -6, -24, -38); c.bezierCurveTo(-10, -30, -6, -52, 0, -84); c.fill(); c.fillStyle = '#ffd24d'; c.beginPath(); c.moveTo(4, -26); c.bezierCurveTo(10, 4, 36, 12, 28, 40); c.bezierCurveTo(20, 66, -22, 66, -28, 40); c.bezierCurveTo(-28, 16, -4, 12, 4, -26); c.fill() },
  magnet(c) { c.beginPath(); c.strokeStyle = '#e0452f'; c.lineWidth = 32; c.lineCap = 'butt'; c.arc(0, 0, 46, Math.PI, 0); c.moveTo(-46, -2); c.lineTo(-46, 36); c.moveTo(46, -2); c.lineTo(46, 36); c.stroke(); for (const x of [-62, 30]) box(c, LIGHT, x, 34, 32, 26); line(c, '#8fd0ff', 5, [-18, 66, -4, 52, 6, 70, 20, 54]) },
  coil(c) { box(c, '#6b4a2a', -14, -10, 28, 84, 4); for (let y = 2; y < 72; y += 14) line(c, '#e89a4a', 9, [-26, y, 26, y - 5]); oval(c, ball(c, 0, -34, 36, '#ffffff', '#7a8398'), 0, -34, 44, 24); for (const s of [-1, 1]) line(c, '#a9dcff', 6, [s * 40, -40, s * 58, -58, s * 60, -38, s * 82, -56]) },
  wall(c) { box(c, '#8a4a36', -78, -48, 156, 108, 5); for (let row = 0; row < 4; row += 1) for (let x = -78 + (row % 2) * 26; x < 78; x += 52) box(c, row % 2 ? '#b5654a' : '#c57355', x + 3, -45 + row * 27, Math.min(46, 75 - x), 21, 3) },
  storm(c) { shape(c, '#ffd24d', [6, 22, -20, 62, 0, 58, -12, 94, 32, 44, 10, 48, 26, 22]); c.translate(0, -18); cloud(c, '#8b86a8', '#38344f') },
  tangle(c) { c.strokeStyle = '#d9b8ff'; c.lineWidth = 9; c.lineCap = 'round'; oval(c, '#3a2560', 0, 0, 66); c.beginPath(); for (let i = 0; i <= 90; i += 1) { const a = i * 0.42, r = 26 + 36 * Math.sin(i * 0.31); c.lineTo(Math.cos(a) * r, Math.sin(a * 1.2) * r) } c.stroke() },
  papers(c) { ;[[-10, 44, -0.06], [8, 22, 0.05], [-6, 0, -0.04], [6, -22, 0.07], [0, -44, -0.03]].forEach(([x, y, a], i) => { c.save(); c.translate(x, y); c.rotate(a); box(c, i % 2 ? '#dfe5f2' : '#ffffff', -66, -14, 132, 26, 4, '#9aa5bf', 2); line(c, '#9aa5bf', 3, [-50, -1, 34, -1]); c.restore() }) },
  column(c) { box(c, '#b8ad98', -46, 54, 92, 18, 3); shape(c, across(c, 34, '#a79c86', '#f4ecda'), [-32, 54, 32, 54, 32, -36, 12, -58, 2, -38, -14, -62, -32, -44]); for (const x of [-18, 0, 18]) line(c, 'rgba(110,98,78,.6)', 4, [x, 50, x, -26]); shape(c, '#cfc4ae', [40, 60, 82, 66, 78, 30, 52, 26]) },
  bug(c) { for (const s of [-1, 1]) for (const y of [-26, 2, 30]) line(c, '#3a0f18', 8, [s * 30, y, s * 62, y - 14, s * 74, y + 6]); oval(c, ball(c, 0, 8, 56, '#ff7a7a', '#8e1730'), 0, 8, 42, 54); line(c, '#3a0f18', 5, [0, -40, 0, 60]); oval(c, '#3a0f18', 0, -50, 24, 19); for (const [x, y] of [[-19, -8], [19, -8], [-17, 28], [17, 28]]) oval(c, '#3a0f18', x, y, 7); line(c, '#3a0f18', 5, [-9, -64, -22, -84]); line(c, '#3a0f18', 5, [9, -64, 22, -84]) },
  firewall(c) { for (let row = 0; row < 3; row += 1) for (let x = -76; x < 60; x += 52) box(c, '#7a2f22', x, -8 + row * 26, 48, 22, 3); for (const x of [-52, 0, 50]) { c.save(); c.translate(x, -34); c.scale(0.44, 0.52); OBSTACLES.flame(c); c.restore() } },
  thorns(c) { for (const r of [58, 40, 22]) { c.beginPath(); c.strokeStyle = '#6f5a34'; c.lineWidth = 10; c.ellipse(0, 12, r * 1.2, r * 0.9, r, 0, Math.PI * 2); c.stroke() } for (let i = 0; i < 14; i += 1) { const a = i * 0.45, x = Math.cos(a) * 60, y = 12 + Math.sin(a) * 48; shape(c, '#c7a869', [x - 6, y + 4, x + 6, y + 4, x + Math.cos(a) * 26, y + Math.sin(a) * 26]) } },
  speaker(c) { box(c, '#262038', -52, -80, 104, 160, 10, '#7f6fb5', 4); for (const [y, r] of [[-38, 24], [28, 38]]) { oval(c, '#4c4170', 0, y, r); oval(c, '#17122a', 0, y, r * 0.66); oval(c, '#9f8fdc', 0, y, r * 0.24) } },
  cymbal(c) { line(c, '#8f9bb0', 7, [0, 0, 0, 84]); line(c, '#8f9bb0', 6, [-32, 86, 0, 60, 32, 86]); c.rotate(-0.12); oval(c, ball(c, 0, -14, 84, '#fff0b5', '#b07d16'), 0, -14, 84, 24); oval(c, '#ffe48a', 0, -20, 20, 10) },
}

/* Predmeti za skupljanje: platno 120 × 120. Uvijek zlatni sjaj. */
const PICKUPS: Record<PickupKind, Draw> = {
  star(c) { spikes(c, 5, 13, 30); c.fillStyle = GOLD; c.fill(); c.strokeStyle = '#fff6d2'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke() },
  letter(c) { box(c, '#fff3cf', -26, -26, 52, 52, 9, GOLD, 5); text(c, 'Č', 0, 2, 38, '#5b3510') },
  pearl(c) { shape(c, '#e58a6a', [-34, 8, -22, -22, 0, -30, 22, -22, 34, 8, 0, 26]); oval(c, ball(c, 0, 6, 17, '#ffffff', '#e8d6a6'), 0, 6, 17) },
  oxygen(c) { for (const s of [-1, 1]) oval(c, ball(c, s * 15, 0, 22, '#ffe9a0', '#e0a020'), s * 15, 0, 22, 22, '#fff6d2', 3); text(c, 'O₂', 0, 1, 24, '#5b3510') },
  atom(c) { for (const a of [0, 1.05, 2.1]) { c.beginPath(); c.strokeStyle = GOLD; c.lineWidth = 5; c.ellipse(0, 0, 34, 13, a, 0, Math.PI * 2); c.stroke() } oval(c, ball(c, 0, 0, 12, '#ffffff', GOLD), 0, 0, 11) },
  bolt(c) { shape(c, GOLD, [8, -36, -22, 6, -3, 6, -9, 36, 22, -8, 3, -8], '#fff6d2', 3) },
  coin(c) { oval(c, ball(c, 0, 0, 32, '#fff0a8', '#d99a14'), 0, 0, 30, 30, '#fff6d2', 4); text(c, '€', 0, 2, 36, '#7a4d06') },
  person(c) { oval(c, GOLD, 0, -16, 13, 13, '#fff6d2', 3); c.beginPath(); c.moveTo(-26, 30); c.quadraticCurveTo(-24, 0, 0, 0); c.quadraticCurveTo(24, 0, 26, 30); c.closePath(); c.fillStyle = GOLD; c.fill(); c.strokeStyle = '#fff6d2'; c.lineWidth = 3; c.stroke() },
  bulb(c) { oval(c, ball(c, 0, -8, 26, '#ffffff', GOLD), 0, -8, 25, 25, '#fff6d2', 3); box(c, '#c9d0de', -10, 16, 20, 16, 4); line(c, '#a86a10', 4, [-8, -4, 0, 6, 8, -4]) },
  bit(c) { box(c, '#1b2a22', -29, -25, 58, 50, 10, GOLD, 5); text(c, '01', 0, 2, 33, GOLD) },
  compass(c) { oval(c, '#fff3cf', 0, 0, 31, 31, GOLD, 6); shape(c, '#e0452f', [0, -23, 7, 0, -7, 0]); shape(c, '#33415f', [0, 23, 7, 0, -7, 0]) },
  candle(c) { box(c, '#fff3e0', -10, -4, 20, 36, 4); c.fillStyle = GOLD; c.beginPath(); c.moveTo(0, -38); c.quadraticCurveTo(15, -16, 0, -6); c.quadraticCurveTo(-15, -16, 0, -38); c.fill(); oval(c, '#ffffff', 0, -15, 4, 7) },
  tone(c) { line(c, GOLD, 7, [12, 18, 12, -32]); shape(c, GOLD, [12, -34, 30, -18, 30, -6, 12, -18]); oval(c, GOLD, -1, 20, 15, 11, '#fff6d2', 3) },
}

/* Okoliš uz cestu: platno 120 × 120, tlo je na y = 0, crtež ide prema gore. */
const windows = (c: C, x: number, y: number, columns: number, rows: number, color = '#f5c842') => {
  for (let i = 0; i < columns; i += 1) for (let j = 0; j < rows; j += 1) if ((i * 7 + j * 5) % 4) { c.fillStyle = color; c.fillRect(x + i * 13, y + j * 15, 7, 8) }
}
const SCENERY: Record<SceneryKind, Draw> = {
  tree(c) { for (const [y, w] of [[-14, 30], [-42, 24], [-66, 17]]) shape(c, '#17302a', [0, y - 38, w, y, -w, y]); box(c, '#17302a', -4, -16, 8, 16) },
  house(c) { box(c, '#262a40', -32, -38, 64, 38); shape(c, '#5a2f33', [-40, -38, 0, -66, 40, -38]); windows(c, -18, -27, 1, 1); c.fillStyle = GOLD; c.fillRect(-18, -26, 11, 13); c.fillRect(8, -26, 11, 13) },
  hangar(c) { c.fillStyle = DARK; c.beginPath(); c.moveTo(-52, 0); c.lineTo(-52, -20); c.quadraticCurveTo(0, -74, 52, -20); c.lineTo(52, 0); c.fill(); box(c, '#ff9a4a', -24, -22, 48, 22); box(c, DARK, -2, -22, 4, 22) },
  tower(c) { box(c, '#262a40', -7, -96, 14, 96); box(c, '#262a40', -20, -112, 40, 22, 3); box(c, '#ffd98a', -15, -106, 30, 8) },
  building(c) { box(c, '#2a3050', -30, -112, 60, 112, 3); windows(c, -23, -104, 4, 6) },
  office(c) { box(c, '#2f3759', -44, -74, 88, 74, 3); windows(c, -36, -66, 6, 4, '#a9c8ff') },
  lamp(c) { line(c, '#39405a', 6, [0, 0, 0, -92, 22, -102]); oval(c, '#ffe6a3', 26, -98, 11, 7); oval(c, 'rgba(255,220,130,.25)', 26, -92, 24, 22) },
  books(c) { ;[['#c4523a', 84], ['#e0a93c', 68], ['#4f79c9', 76], ['#57a072', 60]].forEach(([color, w], i) => box(c, color as string, -(w as number) / 2 + (i % 2) * 6, -20 - i * 19, w as number, 17, 3)) },
  planet(c) { oval(c, ball(c, 0, -62, 40, '#ffd9a0', '#7b4a86'), 0, -62, 36); c.beginPath(); c.strokeStyle = '#f0d9ff'; c.lineWidth = 6; c.ellipse(0, -62, 56, 14, -0.3, 0, Math.PI * 2); c.stroke() },
  dish(c) { box(c, '#4a5273', -6, -46, 12, 46); c.fillStyle = '#b9c3e6'; c.beginPath(); c.arc(0, -64, 36, 0.5, 3.6); c.fill(); line(c, LIGHT, 4, [6, -72, 26, -100]); oval(c, '#ff6b5b', 28, -102, 6) },
  crater(c) { oval(c, '#4a4f74', 0, -9, 52, 13); oval(c, '#24284a', 0, -12, 38, 8) },
  lighthouse(c) { shape(c, '#e9edf7', [-17, 0, -11, -84, 11, -84, 17, 0]); shape(c, '#d4513e', [-15, -24, -13, -48, 13, -48, 15, -24]); box(c, DARK, -13, -100, 26, 16, 3); oval(c, '#ffe28a', 0, -92, 8); shape(c, 'rgba(255,226,138,.28)', [6, -92, 60, -112, 60, -72]) },
  palm(c) { oval(c, '#caa25c', 0, -3, 50, 11); line(c, '#6d4a2a', 8, [-6, -4, 2, -46, 12, -78]); for (const [x, y] of [[-34, -66], [-22, -100], [18, -110], [50, -92], [48, -60]]) { c.beginPath(); c.strokeStyle = '#2e8a5a'; c.lineWidth = 9; c.moveTo(12, -80); c.quadraticCurveTo((12 + x) / 2, y - 16, x, y); c.stroke() } },
  sail(c) { shape(c, '#5f3b22', [-36, -12, 36, -12, 24, 0, -24, 0]); shape(c, '#eef1f8', [2, -16, 2, -92, 36, -20]); shape(c, '#cdd5e6', [-3, -18, -3, -80, -28, -20]) },
  redcell(c) { oval(c, ball(c, 0, -46, 46, '#ff8d8d', '#a31f38'), 0, -46, 46, 36); oval(c, 'rgba(110,10,30,.5)', 0, -46, 21, 14) },
  whitecell(c) { for (const [x, y] of [[-24, -40], [24, -40], [0, -64], [0, -24]]) oval(c, ball(c, x, y, 28, '#ffffff', '#b9a9d6'), x, y, 27); oval(c, '#7d63b8', -7, -46, 14, 12); oval(c, '#7d63b8', 12, -38, 12, 10) },
  villus(c) { c.fillStyle = '#8e2742'; c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-34, -100, 0, -108); c.quadraticCurveTo(34, -100, 26, 0); c.fill(); line(c, '#d8607c', 5, [0, -10, 0, -84]) },
  tank(c) { box(c, across(c, 34, '#22403a', '#4f8a78'), -34, -84, 68, 84, 22); line(c, '#8fe8b8', 5, [-34, -34, 34, -34]); box(c, '#1b2f2c', -9, -100, 18, 18, 3) },
  pipes(c) { line(c, '#3c6a60', 14, [-44, 0, -44, -62, 40, -62, 40, 0]); line(c, '#6fae9c', 4, [-47, -4, -47, -65, 37, -65]); oval(c, '#ff8a4a', -4, -62, 13); line(c, DARK, 4, [-12, -62, 4, -62]) },
  tube(c) { for (const [x, h, color] of [[-26, 62, '#48d17e'], [0, 40, '#ff7ab0'], [26, 54, '#5ab4ff']] as Array<[number, number, string]>) { box(c, 'rgba(230,240,255,.35)', x - 9, -88, 18, 84, 9); box(c, color, x - 7, -6 - h, 14, h, 7) } line(c, '#7a6248', 8, [-46, -44, 46, -44]) },
  pylon(c) { line(c, '#7f8cb5', 5, [-24, 0, 0, -110, 24, 0]); line(c, '#7f8cb5', 4, [-34, -76, 34, -76]); line(c, '#7f8cb5', 3, [-18, -26, 14, -52]); line(c, '#7f8cb5', 3, [18, -26, -14, -52]); for (const x of [-34, 34]) oval(c, '#a9dcff', x, -70, 6) },
  pendulum(c) { line(c, '#7f8cb5', 6, [-34, 0, -34, -96, 34, -96, 34, 0]); for (const [x, y] of [[-14, -34], [2, -34], [30, -48]]) { line(c, '#c4d0f5', 2, [x > 20 ? 14 : x, -94, x, y]); oval(c, ball(c, x, y, 9, '#ffffff', '#5b77c8'), x, y, 9) } },
  door(c) { box(c, '#4b356f', -28, -96, 56, 96, 5); box(c, '#8a68c0', -21, -89, 42, 89, 3); oval(c, GOLD, 13, -44, 4); box(c, '#ffe9b0', -14, -82, 28, 26, 14) },
  mirror(c) { oval(c, ball(c, 0, -58, 52, '#e8dcff', '#6a4b9c'), 0, -58, 32, 46, '#c9a7ff', 6); line(c, '#8a68c0', 8, [0, -10, 0, 0]); line(c, 'rgba(255,255,255,.7)', 4, [-12, -44, 10, -80]) },
  parliament(c) { shape(c, '#c9d2e6', [-52, -56, 0, -90, 52, -56]); box(c, '#e6ebf6', -48, -56, 96, 8); for (const x of [-42, -21, 0, 21, 42]) box(c, '#dfe5f2', x - 5, -48, 10, 40); box(c, '#aab5ce', -54, -8, 108, 8) },
  billboard(c) { line(c, '#39405a', 7, [-24, 0, -24, -50]); line(c, '#39405a', 7, [24, 0, 24, -50]); box(c, '#f2f5fc', -48, -100, 96, 54, 4, '#4f79c9', 4); line(c, '#4f79c9', 8, [-32, -58, -32, -72]); line(c, ORANGE, 8, [-10, -58, -10, -82]); line(c, '#57a072', 8, [12, -58, 12, -90]); line(c, GOLD, 8, [34, -58, 34, -66]) },
  temple(c) { box(c, across(c, 14, '#a79c86', '#f4ecda'), -13, -94, 26, 90); box(c, '#dcd2bd', -21, -104, 42, 12, 3); box(c, '#c4b9a2', -22, -8, 44, 8, 2); for (const x of [-6, 1, 7]) line(c, 'rgba(110,98,78,.45)', 2, [x, -90, x, -10]) },
  cloud(c) { c.translate(0, -36); c.scale(0.62, 0.62); cloud(c, '#ffffff', '#b99fd0') },
  server(c) { box(c, '#1b2244', -28, -108, 56, 108, 5, '#5b6be0', 3); for (let y = -98; y < -12; y += 18) { box(c, '#0f1530', -21, y, 42, 12, 2); oval(c, '#7dffb2', 13, y + 6, 3); oval(c, GOLD, 4, y + 6, 3) } },
  chip(c) { for (const x of [-22, 0, 22]) { line(c, GOLD, 5, [x, -4, x, -16]); line(c, GOLD, 5, [x, -72, x, -84]) } box(c, '#24305f', -34, -72, 68, 58, 6, '#7d8cff', 3); box(c, '#10162e', -17, -58, 34, 30, 3) },
  signpost(c) { box(c, '#7a5a38', -4, -100, 8, 100); shape(c, '#d9a860', [-6, -92, 38, -92, 52, -80, 38, -68, -6, -68]); shape(c, '#c4934c', [6, -60, -38, -60, -52, -48, -38, -36, 6, -36]) },
  olive(c) { line(c, '#6d5a3c', 11, [0, 0, -5, -30, 5, -52]); for (const [x, y, r] of [[-22, -66, 23], [20, -70, 25], [0, -88, 24]]) oval(c, ball(c, x, y, r, '#9db873', '#3f5a34'), x, y, r) },
  chapel(c) { box(c, '#e9dfcc', -28, -46, 56, 46); shape(c, '#a4553a', [-36, -46, 0, -72, 36, -46]); box(c, '#e9dfcc', -9, -90, 18, 26); shape(c, '#a4553a', [-13, -90, 0, -104, 13, -90]); line(c, GOLD, 3, [0, -104, 0, -118]); line(c, GOLD, 3, [-5, -112, 5, -112]); box(c, '#6b4528', -8, -24, 16, 24, 8) },
  metronome(c) { shape(c, '#7a4a2c', [-32, 0, -14, -98, 14, -98, 32, 0]); shape(c, '#f0dcb4', [-18, -20, -8, -86, 8, -86, 18, -20]); line(c, DARK, 4, [0, -20, 20, -88]); box(c, GOLD, 8, -70, 14, 11, 2) },
  piano(c) { box(c, '#1a1428', -48, -58, 96, 58, 4); for (let x = -44; x < 40; x += 13) box(c, '#ffffff', x, -34, 11, 30, 2); for (const x of [-34, -21, 5, 18, 31]) box(c, '#1a1428', x, -34, 7, 18, 1); line(c, GOLD, 4, [-30, -48, 30, -48]) },
}

function sprite(width: number, height: number, x: number, y: number, draw: Draw, glow?: string) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const c = canvas.getContext('2d')
  if (!c) return canvas
  const inner = document.createElement('canvas')
  inner.width = width; inner.height = height
  const own = inner.getContext('2d')
  if (!own) return canvas
  own.translate(x, y); draw(own)
  // Sjaj ide oko cijelog obrisa, a ne oko svakog dijela crteža.
  if (glow) { c.shadowColor = glow; c.shadowBlur = 16; c.drawImage(inner, 0, 0); c.drawImage(inner, 0, 0); c.shadowBlur = 0 }
  c.drawImage(inner, 0, 0)
  return canvas
}

export function buildArt(theme: FlightTheme) {
  const { kind, body, wing, accent } = theme.craft
  const kinds = [...new Set(theme.scenery.flat())]
  return {
    craft: sprite(320, 240, 160, 120, (c) => CRAFTS[kind](c, body, wing, accent)),
    obstacles: new Map(theme.obstacles.map((item) => [item, sprite(200, 200, 100, 100, OBSTACLES[item], ORANGE)])),
    pickup: sprite(120, 120, 60, 60, PICKUPS[theme.pickup], GOLD),
    scenery: new Map(kinds.map((item) => [item, sprite(120, 124, 60, 120, SCENERY[item])])),
  }
}

/** Letjelica svijeta za izbornik predmeta. */
export function paintCraft(canvas: HTMLCanvasElement, theme: FlightTheme) {
  const c = canvas.getContext('2d')
  if (!c) return
  const { kind, body, wing, accent } = theme.craft
  c.setTransform(canvas.width / 320, 0, 0, canvas.height / 240, canvas.width / 2, canvas.height / 2)
  CRAFTS[kind](c, body, wing, accent)
}

/** Visina obrisa obzora (0 – 1) na položaju u (0 – 1). `layer` je 0 za dalji, a 1 za bliži sloj. */
export function horizonHeight(kind: HorizonKind, u: number, layer: number) {
  const wave = (frequency: number, phase = 0) => 0.5 + 0.5 * Math.sin(u * Math.PI * frequency + phase + layer * 1.7)
  const step = Math.floor(u * (22 + layer * 9))
  const random = (seed: number) => { const value = Math.sin(seed * 127.1 + layer * 311.7) * 43758.5453; return value - Math.floor(value) }
  if (kind === 'city') return 0.25 + 0.75 * random(step)
  if (kind === 'equalizer') return (u * 34 * (1 + layer)) % 1 > 0.78 ? 0.04 : 0.2 + 0.8 * random(Math.floor(u * 34 * (1 + layer)))
  if (kind === 'sea') return 0.06 + 0.03 * wave(26)
  if (kind === 'islands') return Math.max(0.05, 1.5 * wave(5.3) * wave(9.1, 1) - 0.35)
  if (kind === 'cells') return 0.35 + 0.5 * Math.abs(Math.sin(u * Math.PI * (9 + layer * 4)))
  if (kind === 'clouds') return 0.3 + 0.45 * Math.abs(Math.sin(u * Math.PI * 7 + layer)) + 0.2 * Math.abs(Math.sin(u * Math.PI * 17))
  if (kind === 'hills') return 0.3 + 0.45 * wave(4.1)
  return 0.22 + 0.5 * wave(3.1 * 1.7 + layer * 4) + 0.28 * wave(3.1 * 4.3 + layer * 9, 1)
}
