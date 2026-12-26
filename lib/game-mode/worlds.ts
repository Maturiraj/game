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

export type CraftKind = 'fighter' | 'paper' | 'rocket' | 'liner' | 'sailboat' | 'capsule' | 'flask' | 'maglev' | 'airballoon' | 'thought' | 'bus' | 'owl' | 'packet' | 'glider' | 'dove' | 'note'
export type ObstacleKind = 'balloon' | 'flak' | 'ink' | 'barrier' | 'asteroid' | 'satellite' | 'iceberg' | 'buoy' | 'rock' | 'whirlpool' | 'virus' | 'clot' | 'drum' | 'flame' | 'magnet' | 'coil' | 'wall' | 'storm' | 'tangle' | 'papers' | 'column' | 'bug' | 'firewall' | 'thorns' | 'speaker' | 'cymbal'
export type PickupKind = 'star' | 'letter' | 'pearl' | 'oxygen' | 'atom' | 'bolt' | 'coin' | 'person' | 'bulb' | 'bit' | 'compass' | 'candle' | 'tone'
export type SceneryKind = 'tree' | 'house' | 'hangar' | 'tower' | 'building' | 'office' | 'lamp' | 'books' | 'planet' | 'dish' | 'crater' | 'lighthouse' | 'palm' | 'sail' | 'redcell' | 'whitecell' | 'villus' | 'tank' | 'pipes' | 'tube' | 'pylon' | 'pendulum' | 'door' | 'mirror' | 'parliament' | 'billboard' | 'temple' | 'cloud' | 'server' | 'chip' | 'signpost' | 'olive' | 'chapel' | 'metronome' | 'piano'
export type HorizonKind = 'mountains' | 'hills' | 'city' | 'sea' | 'islands' | 'cells' | 'clouds' | 'equalizer'
export type GroundKind = 'fields' | 'water' | 'grid' | 'flow'

/** Sve što letna scena treba znati o svijetu. Predmet i pitanja ovdje nemaju što raditi. */
export type FlightTheme = {
  craft: { kind: CraftKind; body: string; wing: string; accent: string }
  obstacles: ObstacleKind[]
  pickup: PickupKind
  horizon: HorizonKind
  ground: GroundKind
  scenery: SceneryKind[][]
  waves: [WavePalette, WavePalette, WavePalette]
  stars: boolean[]
}

export type GameWorld = {
  id: string
  subjectId: GameSubjectId
  subjectName: string
  title: string
  /** Uputa na početku leta. */
  hint: string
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

/** Izgled svijeta: letjelica, prepreke, predmet za skupljanje, okoliš po valovima, obzor i tlo. */
type Look = {
  craft: CraftKind
  obstacles: ObstacleKind[]
  pickup: PickupKind
  /** Što se skuplja, u akuzativu: „skupljaj …”. */
  collect: string
  scenery: [SceneryKind, SceneryKind, SceneryKind]
  horizon: HorizonKind
  ground: GroundKind
}

function flightFor(color: Rgb, look: Look): FlightTheme {
  const [first, second, third] = look.scenery
  return {
    craft: { kind: look.craft, body: '#d9dee8', wing: '#8f9bb0', accent: '#ff6b2b' },
    obstacles: look.obstacles,
    pickup: look.pickup,
    horizon: look.horizon,
    ground: look.ground,
    scenery: [[first, second, first], [second, first, third], [third, second, third]],
    waves: wavesFor(color),
    stars: [true, true, false],
  }
}

const world = (subjectId: GameSubjectId, subjectName: string, title: string, id: string, color: Rgb, look: Look, conceptLabels: Record<string, string> = {}): GameWorld => ({
  id, subjectId, subjectName, title,
  hint: `Izbjegni prepreke i skupljaj ${look.collect}`,
  recipes: ['quick_review', 'mistake_review'],
  conceptLabels,
  flight: flightFor(color, look),
  nextActivity: { type: 'game', label: 'Ponovi pogreške', href: `/game?world=${id}&recipe=mistake_review` },
})

/** Samo predmeti s dovoljno ispitnih pitanja. Test to provjerava. */
export const GAME_WORLDS: GameWorld[] = [
  world('pov', 'Povijest', 'Zračna fronta', 'zracna-fronta', [255, 120, 50], { craft: 'fighter', obstacles: ['balloon', 'flak'], pickup: 'star', collect: 'zvijezde', scenery: ['tree', 'house', 'tower'], horizon: 'mountains', ground: 'fields' }),
  {
    ...world('hrv', 'Hrvatski', 'Matura City', 'matura-city', [255, 140, 70], { craft: 'paper', obstacles: ['ink', 'barrier'], pickup: 'letter', collect: 'slova', scenery: ['building', 'lamp', 'books'], horizon: 'city', ground: 'grid' }),
    recipes: ['quick_review', 'mistake_review', 'chapter_boost'],
    nextActivity: { type: 'discere', label: 'Nastavi klasično vježbanje', href: '/discere/hrvatski/simulator' },
  },
  world('mat', 'Matematika', 'Orbitalna misija', 'orbitalna-misija', [129, 140, 248], { craft: 'rocket', obstacles: ['asteroid', 'satellite'], pickup: 'star', collect: 'zvijezde', scenery: ['crater', 'dish', 'planet'], horizon: 'hills', ground: 'grid' }, {
    'mat.brojevi': 'Brojevi i postotci', 'mat.algebra': 'Algebarski izrazi', 'mat.funkcije': 'Funkcije', 'mat.eksplog': 'Eksponencijalne i logaritamske',
    'mat.trigonometrija': 'Trigonometrija', 'mat.geometrija': 'Geometrija', 'mat.analiticka': 'Analitička geometrija i vektori', 'mat.ostalo': 'Nizovi, statistika i ostalo',
  }),
  world('eng', 'Engleski', 'Transatlantik', 'transatlantik', [192, 132, 252], { craft: 'liner', obstacles: ['iceberg', 'buoy'], pickup: 'star', collect: 'zvijezde', scenery: ['lighthouse', 'sail', 'cloud'], horizon: 'sea', ground: 'water' }, { 'eng.rjecnik': 'Rječnik i gramatika u rečenici', 'eng.uporaba': 'Uporaba jezika' }),
  world('geo', 'Geografija', 'Oceanska ruta', 'oceanska-ruta', [60, 180, 200], { craft: 'sailboat', obstacles: ['rock', 'whirlpool'], pickup: 'pearl', collect: 'bisere', scenery: ['palm', 'sail', 'lighthouse'], horizon: 'islands', ground: 'water' }),
  world('bio', 'Biologija', 'Misija krvotok', 'misija-krvotok', [225, 70, 90], { craft: 'capsule', obstacles: ['virus', 'clot'], pickup: 'oxygen', collect: 'kisik', scenery: ['redcell', 'villus', 'whitecell'], horizon: 'cells', ground: 'flow' }),
  world('kem', 'Kemija', 'Reaktor', 'reaktor', [90, 210, 130], { craft: 'flask', obstacles: ['drum', 'flame'], pickup: 'atom', collect: 'atome', scenery: ['tank', 'pipes', 'tube'], horizon: 'city', ground: 'grid' }),
  world('fiz', 'Fizika', 'Ubrzanje', 'ubrzanje', [90, 140, 255], { craft: 'maglev', obstacles: ['magnet', 'coil'], pickup: 'bolt', collect: 'munje', scenery: ['pylon', 'pendulum', 'dish'], horizon: 'mountains', ground: 'grid' }),
  world('soc', 'Sociologija', 'Društveni let', 'drustveni-let', [255, 110, 90], { craft: 'airballoon', obstacles: ['wall', 'storm'], pickup: 'person', collect: 'suputnike', scenery: ['house', 'building', 'office'], horizon: 'city', ground: 'fields' }),
  world('psi', 'Psihologija', 'Tok misli', 'tok-misli', [175, 120, 255], { craft: 'thought', obstacles: ['storm', 'tangle'], pickup: 'bulb', collect: 'ideje', scenery: ['door', 'mirror', 'cloud'], horizon: 'hills', ground: 'flow' }),
  world('pig', 'Politika i gospodarstvo', 'Kampanja', 'kampanja', [80, 150, 240], { craft: 'bus', obstacles: ['barrier', 'papers'], pickup: 'coin', collect: 'kovanice', scenery: ['billboard', 'parliament', 'lamp'], horizon: 'city', ground: 'fields' }),
  world('fil', 'Filozofija', 'Iznad oblaka', 'iznad-oblaka', [215, 140, 240], { craft: 'owl', obstacles: ['storm', 'column'], pickup: 'bulb', collect: 'ideje', scenery: ['temple', 'cloud', 'olive'], horizon: 'clouds', ground: 'flow' }),
  world('inf', 'Informatika', 'Protok podataka', 'protok-podataka', [120, 130, 250], { craft: 'packet', obstacles: ['bug', 'firewall'], pickup: 'bit', collect: 'bitove', scenery: ['server', 'chip', 'dish'], horizon: 'city', ground: 'grid' }),
  world('eti', 'Etika', 'Kompas', 'kompas', [110, 225, 180], { craft: 'glider', obstacles: ['rock', 'storm'], pickup: 'compass', collect: 'kompase', scenery: ['signpost', 'tree', 'olive'], horizon: 'mountains', ground: 'fields' }),
  world('vje', 'Vjeronauk', 'Put', 'put', [250, 205, 100], { craft: 'dove', obstacles: ['thorns', 'rock'], pickup: 'candle', collect: 'svijeće', scenery: ['olive', 'chapel', 'tree'], horizon: 'hills', ground: 'fields' }),
  world('gla', 'Glazbena umjetnost', 'Ritam', 'ritam', [192, 132, 252], { craft: 'note', obstacles: ['speaker', 'cymbal'], pickup: 'tone', collect: 'note', scenery: ['metronome', 'piano', 'lamp'], horizon: 'equalizer', ground: 'flow' }),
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
