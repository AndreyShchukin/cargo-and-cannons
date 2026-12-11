import { describe, expect, it } from 'vitest'
import { SHIP_ARMS } from '../src/data/battle.ts'
import { NPCS, REPLACEMENT_DAYS } from '../src/data/fleet.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  battleSpoils,
  goodsTaken,
  startBattle,
  stowSpoils,
  type Battle,
  type BattleEnd,
} from '../src/engine/battle.ts'
import {
  advanceFleet,
  isGone,
  isOutOfSight,
  rollLoad,
  sinkShip,
  type Fleet,
  type NpcShip,
} from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { createPlayer } from '../src/engine/trade.ts'
import { createGame, finishLiveBattle, type GameState } from '../src/state/game.ts'

const won = (foe: 'anna' | 'sale-rover' | 'armada', end: BattleEnd): Battle => ({
  ...startBattle(foe, createRng(1)),
  end,
})

describe('a beaten ship', () => {
  const pirate: NpcShip = { id: 'sale-rover', at: { lat: 34, lon: -8 }, restDays: 0 }

  it('is off the sea until a new one replaces her', () => {
    const sunk = sinkShip({ ...pirate, chase: { target: 'player', days: 1 } }, createRng(2))
    expect(isGone(sunk)).toBe(true)
    expect(isOutOfSight(sunk)).toBe(true)
    expect(sunk.chase).toBeUndefined()
    const { min, max } = REPLACEMENT_DAYS.pirate
    expect(sunk.restDays).toBeGreaterThanOrEqual(min)
    expect(sunk.restDays).toBeLessThanOrEqual(max)
    const rng = createRng(3)
    let fleet: Fleet = [sunk]
    for (let day = 1; day < sunk.restDays; day++) fleet = advanceFleet(fleet, rng)
    expect(fleet[0] && isGone(fleet[0])).toBe(true)
    fleet = advanceFleet(fleet, rng)
    expect(fleet[0] && isGone(fleet[0])).toBe(false)
  })

  it('a merchant comes back in her home port', () => {
    const anna: NpcShip = { id: 'anna', at: { lat: 45, lon: -10 }, restDays: 0, load: 1 }
    const sunk = { ...sinkShip(anna, createRng(1)), restDays: 1 }
    const [back] = advanceFleet([sunk], createRng(1))
    const spec = NPCS.anna
    expect(spec.kind === 'trader' && back?.at).toEqual(
      spec.kind === 'trader' && PORT_POSITIONS[spec.homePort],
    )
  })

  it('vanishes from the map once the battle is won', () => {
    const game = createGame(6)
    const state: GameState = {
      ...game,
      encounter: { foe: 'sale-rover', battle: startBattle('sale-rover', createRng(1)) },
    }
    const done = finishLiveBattle(state, {
      end: 'captured',
      hull: state.ship.hull,
      sailors: state.crew.sailors,
      chargesUsed: 0,
      enemy: { hull: 40, cannons: 6, sailors: 0, rigging: 1 },
      seconds: 80,
    })
    if (!done.ok) throw new Error(done.error)
    const foe = done.state.fleet.find(({ id }) => id === 'sale-rover')
    expect(foe && isGone(foe)).toBe(true)
  })
})

describe('merchants’ cargo', () => {
  it('runs from an empty hold to a full one', () => {
    const rng = createRng(4)
    const loads = Array.from({ length: 200 }, () => rollLoad(rng))
    expect(loads).toContain(0)
    expect(loads).toContain(1)
    expect(loads.some((load) => load > 0 && load < 1)).toBe(true)
  })

  it('a full merchant gives up her whole hold, an empty one only gold', () => {
    const full = battleSpoils(won('anna', 'captured'), createRng(1), 1, 1)
    expect(goodsTaken(full)).toBe(SHIP_TYPES[NPCS.anna.type].hold)
    expect(full.gold).toBeGreaterThan(SHIP_ARMS.anna.purse.min)
    const empty = battleSpoils(won('anna', 'captured'), createRng(1), 1, 0)
    expect(empty.emptyHold).toBe(true)
    expect(empty.goods).toBeUndefined()
  })

  it('sunk, she gives only what floats', () => {
    const sunk = battleSpoils(won('anna', 'sunk'), createRng(1), 1, 1)
    expect(goodsTaken(sunk)).toBeLessThan(SHIP_TYPES[NPCS.anna.type].hold / 5)
  })

  it('only what fits goes in the hold, the dearest first', () => {
    const spoils = battleSpoils(won('anna', 'captured'), createRng(1), 1, 1)
    const player = { ...createPlayer(), holdCapacity: 10 }
    const game = createGame(1)
    const stowed = stowSpoils(spoils, player, game.stores, game.ship)
    expect(goodsTaken(stowed)).toBe(10)
    expect(stowed.leftBehind).toBe(goodsTaken(spoils) - 10)
  })
})

describe('pirates and warships', () => {
  it('give gold, food, medicine and charges when taken', () => {
    for (const foe of ['sale-rover', 'armada'] as const) {
      const spoils = battleSpoils(won(foe, 'captured'), createRng(2))
      expect(spoils.gold).toBeGreaterThan(SHIP_ARMS[foe].purse.min)
      expect(spoils.provisions).toBeGreaterThan(0)
      expect(spoils.medicine).toBeGreaterThan(0)
      expect(spoils.charges).toBeGreaterThan(0)
      expect(spoils.goods).toBeUndefined()
    }
  })

  it('the store room takes only what it has room for', () => {
    const game = createGame(1)
    const spoils = battleSpoils(won('armada', 'captured'), createRng(2))
    const stowed = stowSpoils(spoils, game.player, { ...game.stores, medicine: 99 }, game.ship)
    expect(stowed.medicine).toBe(0)
    expect(stowed.provisions).toBeLessThanOrEqual(spoils.provisions ?? 0)
  })
})
