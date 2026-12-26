import { describe, expect, it } from 'vitest'
import { GAME_WORLDS } from '@/lib/game-mode/worlds'

describe('izgled svjetova', () => {
  it('svaki svijet ima vlastitu letjelicu i kombinaciju izgleda', () => {
    expect(new Set(GAME_WORLDS.map((world) => world.flight.craft.kind)).size).toBe(GAME_WORLDS.length)
    const looks = GAME_WORLDS.map(({ flight }) => JSON.stringify([flight.obstacles, flight.scenery, flight.waves[0].glow]))
    expect(new Set(looks).size).toBe(GAME_WORLDS.length)
  })

  it('svaki val ima okoliš, a svijet dvije različite prepreke', () => {
    GAME_WORLDS.forEach(({ flight, hint }) => {
      expect(flight.scenery).toHaveLength(3)
      expect(new Set(flight.obstacles).size).toBe(2)
      expect(hint).toMatch(/^Izbjegni prepreke i skupljaj \S/)
    })
  })
})
