import { describe, expect, it } from 'vitest'
import { WANTED_DAYS } from '../src/data/battle.ts'
import type { NpcId } from '../src/data/fleet.ts'
import { GOODS } from '../src/data/goods.ts'
import { battleSpoils, pursuePlayer, settleBattle, startBattle } from '../src/engine/battle.ts'
import type { Fleet, NpcShip } from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { createPlayer } from '../src/engine/trade.ts'
import {
  attackShip,
  createGame as newGame,
  isWanted,
  payOffEncounter,
  sailDay,
  setCourse,
  toPort,
  type GameState,
} from '../src/state/game.ts'

const createGame = (seed: number): GameState => ({ ...newGame(seed), quietUntil: 1e9 })

/** Off Lisbon, in open water. */
const OFFSHORE = { lat: 38.7, lon: -10.5 }

/** The game at anchor off Lisbon with one ship lying still a few miles to the west. */
const withShipNearby = (id: NpcId, miles = 40): GameState => {
  const game = createGame(2)
  const others = game.fleet.filter((ship) => ship.id !== id)
  const target: NpcShip = {
    id,
    at: { lat: OFFSHORE.lat, lon: OFFSHORE.lon - miles / 47 },
    restDays: 30,
  }
  // Everyone else rests far away, so only the chosen ship matters.
  const resting = others.map((ship) => {
    const { course: _none, chase: _no, ...still } = ship
    return { ...still, restDays: 99, at: { lat: 60, lon: 20 } }
  })
  return { ...game, location: { kind: 'sea', at: OFFSHORE }, fleet: [target, ...resting] }
}

const sailUntilFight = (start: GameState): GameState => {
  let state = start
  for (let day = 0; day < 10 && !state.encounter && state.chase; day++) state = sailDay(state).state
  return state
}

describe('attacking another ship', () => {
  it('gives chase and fights once the quarry is run down', () => {
    const attack = attackShip(withShipNearby('anna'), 'anna')
    if (!attack.ok) throw new Error(attack.error)
    expect(attack.state.chase).toEqual({ target: 'anna', days: 0 })
    const fought = sailUntilFight(attack.state)
    expect(fought.encounter?.foe).toBe('anna')
    expect(fought.encounter?.ourAttack).toBe(true)
    expect(fought.encounter?.battle).toBeDefined()
    expect(fought.chase).toBeUndefined()
    expect(fought.voyage).toBeUndefined()
  })

  it('makes the player wanted for attacking a merchant, but not a pirate', () => {
    const merchant = attackShip(withShipNearby('anna'), 'anna')
    const pirate = attackShip(withShipNearby('sale-rover'), 'sale-rover')
    if (!merchant.ok || !pirate.ok) throw new Error('no attack')
    const afterMerchant = sailUntilFight(merchant.state)
    expect(afterMerchant.wantedUntil).toBe(afterMerchant.day + WANTED_DAYS)
    expect(isWanted(afterMerchant)).toBe(true)
    expect(isWanted(sailUntilFight(pirate.state))).toBe(false)
  })

  it('cannot reach a merchant lying in harbour', () => {
    const game = createGame(2)
    const docked = game.fleet.map((ship) => {
      if (ship.id !== 'anna') return ship
      const { course: _none, ...still } = ship
      return { ...still, port: 'antwerp' as const }
    })
    const outcome = attackShip({ ...game, fleet: docked }, 'anna')
    expect(outcome).toEqual({ ok: false, error: 'in-harbour' })
  })

  it('stops when the player steers elsewhere', () => {
    const attack = attackShip(withShipNearby('anna'), 'anna')
    if (!attack.ok) throw new Error(attack.error)
    const turned = setCourse(attack.state, toPort('lisbon'))
    if (!turned.ok) throw new Error(turned.error)
    expect(turned.state.chase).toBeUndefined()
  })

  it('brings a captured merchant’s goods into the hold, as many as fit', () => {
    const rng = createRng(5)
    const battle = { ...startBattle('anna', rng), end: 'captured' as const }
    const spoils = battleSpoils(battle, rng, 1, 1)
    const dearest = [...(spoils.goods ?? [])].sort(
      (a, b) => GOODS[b.goodId].basePrice - GOODS[a.goodId].basePrice,
    )[0]
    if (!dearest) throw new Error('no goods')
    const player = createPlayer()
    const full = { ...player, holdCapacity: 5 }
    const settled = settleBattle(full, spoils)
    expect(settled.cargo[dearest.goodId].quantity).toBe(5)
    expect(settled.gold).toBe(player.gold + spoils.gold)
  })
})

describe('the navies', () => {
  const navyAt = (at: { lat: number; lon: number }): Fleet => [{ id: 'armada', at, restDays: 0 }]
  const quarry = (isWanted: boolean) => ({
    at: { lat: 38.5, lon: -11 },
    next: { lat: 39, lon: -11 },
    canBeSpotted: true,
    isWanted,
  })

  it('hunt only a wanted captain', () => {
    const fleet = navyAt({ lat: 38.2, lon: -11 })
    const rng = createRng(3)
    const wanted = Array.from({ length: 20 }, () => pursuePlayer(fleet, quarry(true), rng).fleet[0])
    expect(wanted.some((ship) => ship?.chase)).toBe(true)
    const honest = Array.from(
      { length: 20 },
      () => pursuePlayer(fleet, quarry(false), rng).fleet[0],
    )
    expect(honest.every((ship) => ship?.chase === undefined)).toBe(true)
  })

  it('let a wanted captain off for a fine', () => {
    const game = { ...createGame(2), wantedUntil: 40, encounter: { foe: 'armada' as const } }
    expect(isWanted(game)).toBe(true)
    const paid = payOffEncounter(game)
    if (!paid.ok) throw new Error(paid.error)
    expect(isWanted(paid.state)).toBe(false)
    expect(paid.state.player.gold).toBeLessThan(game.player.gold)
  })
})
