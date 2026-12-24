import { describe, expect, it } from 'vitest'
import { PORT_IDS } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import { AMBERGRIS_PRICE, AMBERGRIS_TASTE, WHALE_CHANCE } from '../src/data/whale.ts'
import { ambergrisPrice, bestAmbergrisPort, whaleChance, whenItDives } from '../src/engine/whale.ts'
import { createGame, sailDay, sailTo, setCourse, type GameState } from '../src/state/game.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import {
  endWhale,
  finishLanding,
  landOnWhale,
  passWhale,
  sellAmbergrisHere,
} from '../src/state/whale.ts'

const MID_OCEAN = { lat: 35, lon: -40 }
const WEST = { kind: 'sea' as const, at: { lat: 32, lon: -60 } }

/** Deep in the Atlantic on a ship without guns, so that no Kraken comes, the seas long quiet. */
const inOcean = (seed = 1, days = 9000): GameState => {
  const game = createGame(seed)
  const type = 'fluyt'
  const course = setCourse(
    {
      ...game,
      ship: { type, hull: SHIP_TYPES[type].hull, cannons: 0 },
      shipSpeed: 100,
      crew: { sailors: 36 },
      stores: { provisions: 5000 },
      location: { kind: 'sea', at: MID_OCEAN },
      quietUntil: 1e9,
      wonders: { seaDays: days },
    },
    WEST,
  )
  if (!course.ok) throw new Error(course.error)
  return course.state
}

const sighted = (seed = 1): GameState => {
  let game = inOcean(seed)
  for (let day = 0; day < 9 && !game.wonders?.whale; day++) game = sailDay(game).state
  if (game.wonders?.whale?.stage !== 'sighted') throw new Error('no island')
  return game
}

describe('sighting the island', () => {
  it('comes only in the open ocean and after quiet seas', () => {
    expect(whaleChance({ seaDays: QUIET_SEA_DAYS }, MID_OCEAN)).toBe(WHALE_CHANCE)
    expect(whaleChance({ seaDays: QUIET_SEA_DAYS - 1 }, MID_OCEAN)).toBe(0)
    expect(whaleChance({ seaDays: 1000 }, { lat: 38.5, lon: -9.6 })).toBe(0)
  })

  it('stops a skipped passage', () => {
    const { voyage: _none, ...lying } = inOcean()
    const outcome = sailTo(lying as GameState, WEST)
    if (!outcome.ok) throw new Error(outcome.error)
    expect(outcome.state.wonders?.whale?.stage).toBe('sighted')
    expect(outcome.state.voyage).toBeDefined()
  })

  it('costs nothing to pass by', () => {
    const game = sighted()
    const past = passWhale(game)
    expect(past.wonders?.whale).toBeUndefined()
    expect(past.wonders?.seaDays).toBeLessThan(QUIET_SEA_DAYS)
    expect({ ...past, wonders: undefined }).toEqual({ ...game, wonders: undefined })
  })
})

describe('the landing', () => {
  it('takes half and never the last hands when it dives', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(whenItDives(seed, 100, 0)).toEqual({ pounds: 50, lost: 50, drowned: 0 })
    }
  })
})

describe('the whale on a voyage', () => {
  it('gives all the ambergris in the boat to those who left in time', () => {
    const ashore = landOnWhale(sighted())
    const back = finishLanding(ashore, { share: 0.5, dived: false })
    const all = finishLanding(ashore, { share: 1, dived: false })
    expect(back.ambergris).toBeGreaterThan(0)
    expect(all.ambergris).toBeGreaterThanOrEqual((back.ambergris ?? 0) * 2 - 1)
    expect(back.career.xp).toBeGreaterThan(ashore.career.xp)
    expect(endWhale(back).wonders).toEqual({ seaDays: 0 })
  })

  it('loses a part when it dives, and the ship sails on', () => {
    const game = finishLanding(landOnWhale(sighted()), { share: 0.6, dived: true })
    const whale = game.wonders?.whale
    if (whale?.stage !== 'over') throw new Error('not over')
    expect(whale.dived).toBe(true)
    expect(whale.lost).toBeGreaterThan(0)
    expect(game.ambergris).toBe(whale.pounds)
    expect(game.crew.sailors).toBe(36 - whale.drowned)
  })

  it('brings nothing to those who came back empty-handed', () => {
    const game = finishLanding(landOnWhale(sighted()), { share: 0, dived: false })
    expect(game.ambergris).toBeUndefined()
  })

  it('comes back from the save', () => {
    const kept = new Map<string, string>()
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    } as unknown as Storage
    const game = { ...landOnWhale(sighted()), ambergris: 12 }
    saveGame(storage, game)
    expect(loadGame(storage)?.wonders).toEqual(game.wonders)
    expect(loadGame(storage)?.ambergris).toBe(12)
  })
})

describe('selling ambergris', () => {
  it('fetches a steady price of its own in every port', () => {
    const prices = PORT_IDS.map(ambergrisPrice)
    expect(Math.min(...prices)).toBeGreaterThanOrEqual(
      Math.floor(AMBERGRIS_PRICE * AMBERGRIS_TASTE.min),
    )
    expect(Math.max(...prices)).toBeLessThanOrEqual(
      Math.ceil(AMBERGRIS_PRICE * AMBERGRIS_TASTE.max),
    )
    expect(new Set(prices).size).toBeGreaterThan(10)
    const best = bestAmbergrisPort(PORT_IDS)
    expect(best && ambergrisPrice(best)).toBe(Math.max(...prices))
  })

  it('is sold whole in port, and only once', () => {
    const game = { ...createGame(1), ambergris: 10 }
    const sold = sellAmbergrisHere(game)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.state.player.gold - game.player.gold).toBe(sold.total)
    expect(sellAmbergrisHere(sold.state)).toEqual({ ok: false, error: 'no-ambergris' })
  })
})
