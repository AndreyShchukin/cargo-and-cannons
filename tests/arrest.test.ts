import { describe, expect, it } from 'vitest'
import { ARREST_FINE_DAYS } from '../src/data/battle.ts'
import { escortsOf, NAVY_STATE, NPC_IDS, NPCS, navyStateOf, type NpcId } from '../src/data/fleet.ts'
import { pursuePlayer, type Quarry } from '../src/engine/battle.ts'
import type { Fleet } from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import {
  arrestingCrowns,
  createGame,
  payOffEncounter,
  sailDay,
  setCourse,
  type GameState,
} from '../src/state/game.ts'

const shipAt = (id: NpcId, at: { lat: number; lon: number }): Fleet => [{ id, at, restDays: 0 }]

const quarry = (hostileTo: Quarry['hostileTo'] = []): Quarry => ({
  at: { lat: 38.5, lon: -11 },
  next: { lat: 39, lon: -11 },
  canBeSpotted: true,
  isWanted: false,
  hostileTo,
})

/** Dusk after dusk with the same quarry: whether the ship ever sets off after her. */
const everChases = (fleet: Fleet, hunted: Quarry): boolean => {
  const rng = createRng(3)
  return Array.from({ length: 20 }, () => pursuePlayer(fleet, hunted, rng).fleet[0]).some(
    (ship) => ship?.chase?.arrest === true,
  )
}

describe('squadrons sent to detain a captain in bad standing', () => {
  it('serve a real crown, and the silver fleet hunts no one', () => {
    for (const id of NPC_IDS) {
      if (NPCS[id].kind !== 'navy') expect(navyStateOf(id)).toBeUndefined()
    }
    expect(navyStateOf('flota-capitana')).toBeUndefined()
    expect(Object.keys(NAVY_STATE).length).toBeGreaterThanOrEqual(7)
  })

  it('a warship hunts the player only when her own crown wants her', () => {
    // The Spanish armada a hundred miles off.
    const fleet = shipAt('armada', { lat: 37.6, lon: -11.5 })
    expect(everChases(fleet, quarry(['spain']))).toBe(true)
    expect(everChases(fleet, quarry(['england']))).toBe(false)
    expect(everChases(fleet, quarry([]))).toBe(false)
  })

  it('pirates never come to detain anyone', () => {
    expect(everChases(shipAt('sale-rover', { lat: 38.2, lon: -11 }), quarry(['spain']))).toBe(false)
  })

  it('a squadron that comes alongside says it came to arrest', () => {
    const fleet: Fleet = [
      { id: 'armada', at: { lat: 38.55, lon: -11 }, restDays: 0, chase: { target: 'player', days: 1, arrest: true } },
    ]
    const caught = pursuePlayer(fleet, quarry(['spain']), createRng(1))
    expect(caught.caught).toBe('armada')
    expect(caught.arrest).toBe(true)
  })

  it('gives up once the captain is no longer wanted by the crown', () => {
    const fleet: Fleet = [
      { id: 'armada', at: { lat: 38, lon: -11 }, restDays: 0, chase: { target: 'player', days: 1, arrest: true } },
    ]
    const after = pursuePlayer(fleet, quarry([]), createRng(1))
    expect(after.fleet[0]?.chase).toBeUndefined()
  })

  it('crowns below the hostile mark send them, unless she paid the fine lately', () => {
    const game: GameState = { ...createGame(4), reputation: { spain: -40, england: -10, venice: 30 } }
    expect(arrestingCrowns(game)).toEqual(['spain'])
    expect(arrestingCrowns({ ...game, arrestFreeUntil: game.day + 5 })).toEqual([])
  })
})

describe('meeting the squadron', () => {
  const caughtBySpain = (): GameState => {
    // Seed 4: the armada lies off Cape St Vincent on the way from Lisbon to Seville.
    const set = setCourse(createGame(4), { kind: 'port', portId: 'seville' })
    if (!set.ok) throw new Error(set.error)
    let game: GameState = { ...set.state, quietUntil: 1e9, reputation: { spain: -40 } }
    for (let day = 0; day < 40 && game.voyage && !game.encounter; day++) game = sailDay(game).state
    return game
  }

  it('comes in full: the warship and both her escorts, to arrest', () => {
    const game = caughtBySpain()
    expect(game.encounter?.arrest).toBe(true)
    expect(NPCS[game.encounter?.foe ?? 'anna'].kind).toBe('navy')
    expect(navyStateOf(game.encounter?.foe ?? 'anna')).toBe('spain')
    expect(game.encounter?.escorts).toEqual(escortsOf(game.encounter?.foe ?? 'anna'))
    expect(game.encounter?.inspection).toBeUndefined()
  })

  it('paying the fine buys a month of peace but not a better name', () => {
    const game = caughtBySpain()
    const paid = payOffEncounter(game)
    if (!paid.ok) throw new Error(paid.error)
    expect(paid.state.arrestFreeUntil).toBe(game.day + ARREST_FINE_DAYS)
    expect(paid.state.reputation.spain).toBe(-40)
    expect(arrestingCrowns(paid.state)).toEqual([])
  })
})
