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
  lead: string
  /** Naslov uvodnog zaslona runde. */
  roundTitle: string
  briefing: string
  classicTitle: string
  startLabel: string
  recipes: GameRecipe[]
  topics: Array<{ id: string; title: string; description: string }>
  returnMistakes: boolean
  /** Čitljivi nazivi koncepata na zaslonu rezultata. */
  conceptLabels: Record<string, string>
  /** Bez teme svijet koristi raniji prikaz grada. */
  flight: FlightTheme | null
  nextActivity: { type: string; label: string; href: string }
}

export const GAME_WORLDS: GameWorld[] = [
  {
    id: 'zracna-fronta',
    subjectId: 'pov',
    subjectName: 'Povijest',
    title: 'Zračna fronta',
    lead: 'Izbjegavaj prepreke, pročitaj pitanje u miru i proleti kroz vrata s točnim odgovorom.',
    roundTitle: 'Zračna fronta',
    briefing: 'Tri vala, svaki brži od prethodnog. Pred svakim pitanjem let se smiri i čeka dok ne pročitaš. Netočno pitanje vratit će se u istoj rundi.',
    classicTitle: 'Zračna fronta: kviz',
    startLabel: 'Polijeći',
    recipes: ['quick_review', 'mistake_review'],
    topics: [
      { id: 'drugi_svjetski_rat', title: 'Drugi svjetski rat', description: '1939. – 1945.' },
      { id: 'hladni_rat', title: 'Hladni rat', description: '1945. – 1991.' },
    ],
    returnMistakes: true,
    conceptLabels: {
      'pov.rat_europa': 'Ratovanje u Europi',
      'pov.rat_pacifik': 'Rat na Pacifiku',
      'pov.rat_okupacija': 'Okupacija, NDH i Italija',
      'pov.rat_diplomacija': 'Vođe i konferencije',
      'pov.hladni_berlin': 'Podijeljeni Berlin i Europa',
      'pov.hladni_blokovi': 'Blokovi i savezi',
      'pov.hladni_krize': 'Krize i ratovi',
      'pov.hladni_istok': 'Istočni blok i raspad SSSR-a',
      'pov.hladni_popustanje': 'Popuštanje i svemirska utrka',
    },
    flight: {
      craft: { kind: 'fighter', body: '#d9dee8', wing: '#8f9bb0', accent: '#ff6b2b' },
      obstacles: ['balloon', 'flak'],
      scenery: [['tree', 'house', 'tree'], ['tree', 'hangar', 'tower'], ['house', 'tower', 'tree']],
      waves: [
        { name: 'Sumrak', sky: ['#0b1026', '#3a2350', '#ff6b2b'], glow: '255,140,60', ridges: ['#3b2340', '#22162d'], ground: ['#3a2130', '#0d0a14'], stripe: '255,190,120' },
        { name: 'Noć', sky: ['#04060f', '#0c1733', '#2b4170'], glow: '150,180,240', ridges: ['#16223f', '#0d152a'], ground: ['#14203a', '#05070f'], stripe: '150,185,255' },
        { name: 'Zora', sky: ['#17204a', '#8a4460', '#f5c842'], glow: '255,214,110', ridges: ['#5a3350', '#331f3a'], ground: ['#54303c', '#120c16'], stripe: '255,220,150' },
      ],
      stars: [true, true, false],
    },
    nextActivity: { type: 'game', label: 'Ponovi pogreške', href: '/game?world=zracna-fronta&recipe=mistake_review' },
  },
  {
    id: 'matura-city',
    subjectId: 'hrv',
    subjectName: 'Hrvatski',
    title: 'Matura City',
    lead: 'Kratke runde iz provjerenih Discere pitanja. Rezultat ovisi samo o znanju, ne o brzini ili motorici.',
    roundTitle: 'Hrvatski Runner',
    briefing: 'Odgovor se zaključava prije animacije i akcija ne mijenja obrazovni rezultat.',
    classicTitle: 'Hrvatski kviz',
    startLabel: 'Kreni',
    recipes: ['quick_review', 'mistake_review', 'chapter_boost'],
    topics: [],
    returnMistakes: false,
    conceptLabels: {},
    flight: null,
    nextActivity: { type: 'discere', label: 'Nastavi klasično vježbanje', href: '/discere/hrvatski/simulator' },
  },
]

export function getWorldForSubject(subjectId: unknown) {
  return GAME_WORLDS.find((world) => world.subjectId === subjectId) ?? null
}

/** Poveznice iz hrvatske skripte i simulatora nemaju svijet, ali imaju vrstu runde. */
export function resolveWorld(params: { world?: string; recipe?: string; chapter?: string }) {
  const named = GAME_WORLDS.find((world) => world.id === params.world)
  if (named) return named
  if (params.recipe || params.chapter) return getWorldForSubject('hrv')!
  return GAME_WORLDS[0]
}
