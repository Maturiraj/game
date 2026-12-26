import type { GameRecipe, GameSubjectId } from './types'

/** Boje jednog vala. Nebo ide od zenita prema obzoru. */
export type WavePalette = {
  name: string
  sky: [string, string, string]
  glow: string
  ridges: [string, string]
  ground: [string, string]
  stripe: string
}

export type CraftKind = 'fighter'
export type ObstacleKind = 'balloon' | 'flak'
export type SceneryKind = 'tree' | 'house' | 'hangar' | 'tower'

/** Sve što letna scena treba znati o svijetu. Predmet i pitanja ovdje nemaju što raditi. */
export type FlightTheme = {
  craft: { kind: CraftKind; body: string; wing: string; accent: string }
  obstacles: ObstacleKind[]
  scenery: SceneryKind[][]
  waves: [WavePalette, WavePalette, WavePalette]
  stars: boolean[]
}

export type GameWorld = {
  id: string
  subjectId: GameSubjectId
  subjectName: string
  title: string
  recipes: GameRecipe[]
  /** Čitljivi nazivi koncepata na zaslonu rezultata. */
  conceptLabels: Record<string, string>
  flight: FlightTheme
  nextActivity: { type: string; label: string; href: string }
}

export const WORLD_LEAD = 'Pitanja s prošlih matura. Izbjegavaj prepreke, pročitaj pitanje u miru i proleti kroz vrata s točnim odgovorom.'
export const WORLD_BRIEFING = 'Tri vala, svaki brži od prethodnog. Pred svakim pitanjem let se smiri i čeka dok ne pročitaš. Netočno pitanje vratit će se u istoj rundi.'

type Rgb = [number, number, number]

const mix = (color: Rgb, dark: Rgb, share: number) => `rgb(${color.map((value, index) => Math.round(value * share + dark[index] * (1 - share))).join(',')})`

/** Sumrak, noć i zora u boji predmeta. Zora uvijek vuče na zlatnu boju Maturiraja. */
function wavesFor(color: Rgb): FlightTheme['waves'] {
  const night: Rgb = [7, 9, 20], gold: Rgb = [245, 200, 66]
  const dawn = color.map((value, index) => Math.round((value + gold[index]) / 2)) as Rgb
  const palette = (name: string, tone: Rgb, strength: number): WavePalette => ({
    name,
    sky: [mix(tone, night, 0.05 * strength), mix(tone, night, 0.26 * strength), mix(tone, night, Math.min(1, 0.92 * strength))],
    glow: tone.join(','),
    ridges: [mix(tone, night, 0.24 * strength), mix(tone, night, 0.13 * strength)],
    ground: [mix(tone, night, 0.22 * strength), mix(tone, night, 0.03)],
    stripe: tone.map((value) => Math.min(255, value + 60)).join(','),
  })
  return [palette('Sumrak', color, 1), palette('Noć', color, 0.5), palette('Zora', dawn, 1)]
}

const flightFor = (color: Rgb): FlightTheme => ({
  craft: { kind: 'fighter', body: '#d9dee8', wing: '#8f9bb0', accent: '#ff6b2b' },
  obstacles: ['balloon', 'flak'],
  scenery: [['tree', 'house', 'tree'], ['tree', 'hangar', 'tower'], ['house', 'tower', 'tree']],
  waves: wavesFor(color),
  stars: [true, true, false],
})

const world = (subjectId: GameSubjectId, subjectName: string, title: string, id: string, color: Rgb, conceptLabels: Record<string, string> = {}): GameWorld => ({
  id, subjectId, subjectName, title,
  recipes: ['quick_review', 'mistake_review'],
  conceptLabels,
  flight: flightFor(color),
  nextActivity: { type: 'game', label: 'Ponovi pogreške', href: `/game?world=${id}&recipe=mistake_review` },
})

/** Samo predmeti s dovoljno ispitnih pitanja. Test to provjerava. */
export const GAME_WORLDS: GameWorld[] = [
  world('pov', 'Povijest', 'Zračna fronta', 'zracna-fronta', [255, 120, 50]),
  {
    ...world('hrv', 'Hrvatski', 'Matura City', 'matura-city', [255, 140, 70]),
    recipes: ['quick_review', 'mistake_review', 'chapter_boost'],
    nextActivity: { type: 'discere', label: 'Nastavi klasično vježbanje', href: '/discere/hrvatski/simulator' },
  },
  world('mat', 'Matematika', 'Orbitalna misija', 'orbitalna-misija', [129, 140, 248], {
    'mat.brojevi': 'Brojevi i postotci', 'mat.algebra': 'Algebarski izrazi', 'mat.funkcije': 'Funkcije', 'mat.eksplog': 'Eksponencijalne i logaritamske',
    'mat.trigonometrija': 'Trigonometrija', 'mat.geometrija': 'Geometrija', 'mat.analiticka': 'Analitička geometrija i vektori', 'mat.ostalo': 'Nizovi, statistika i ostalo',
  }),
  world('eng', 'Engleski', 'Transatlantik', 'transatlantik', [192, 132, 252], { 'eng.rjecnik': 'Rječnik i gramatika u rečenici', 'eng.uporaba': 'Uporaba jezika' }),
  world('geo', 'Geografija', 'Oceanska ruta', 'oceanska-ruta', [60, 180, 200]),
  world('bio', 'Biologija', 'Misija krvotok', 'misija-krvotok', [225, 70, 90]),
  world('kem', 'Kemija', 'Reaktor', 'reaktor', [90, 210, 130]),
  world('fiz', 'Fizika', 'Ubrzanje', 'ubrzanje', [90, 140, 255]),
  world('soc', 'Sociologija', 'Društveni let', 'drustveni-let', [255, 110, 90]),
  world('psi', 'Psihologija', 'Tok misli', 'tok-misli', [175, 120, 255]),
  world('pig', 'Politika i gospodarstvo', 'Kampanja', 'kampanja', [80, 150, 240]),
  world('fil', 'Filozofija', 'Iznad oblaka', 'iznad-oblaka', [215, 140, 240]),
  world('inf', 'Informatika', 'Protok podataka', 'protok-podataka', [120, 130, 250]),
  world('eti', 'Etika', 'Kompas', 'kompas', [110, 225, 180]),
  world('vje', 'Vjeronauk', 'Put', 'put', [250, 205, 100]),
  world('gla', 'Glazbena umjetnost', 'Ritam', 'ritam', [192, 132, 252]),
]

export function getWorldForSubject(subjectId: unknown) {
  return GAME_WORLDS.find((item) => item.subjectId === subjectId) ?? null
}

/** Poveznice iz hrvatske skripte i simulatora nemaju svijet, ali imaju vrstu runde. */
export function resolveWorld(params: { world?: string; recipe?: string; chapter?: string }): GameWorld | null {
  const named = GAME_WORLDS.find((item) => item.id === params.world)
  if (named) return named
  // Bez svijeta i vrste runde otvara se izbornik predmeta.
  return params.recipe || params.chapter ? getWorldForSubject('hrv') : null
}
