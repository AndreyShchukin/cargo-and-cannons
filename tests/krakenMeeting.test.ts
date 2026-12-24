import { describe, expect, it } from 'vitest'
import {
  BROKEN_MAST_SPEED,
  KRAKEN_CARGO_SHARE,
  KRAKEN_LEVEL,
  KRAKEN_WORTH,
  KRAKEN_XP,
} from '../src/data/kraken.ts'
import { KRAKEN_RELIC, RELIC_IDS } from '../src/data/relics.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { isKrakenWater, omenChance, pulledOutOf } from '../src/engine/krakenMeeting.ts'
import { rollRelic } from '../src/engine/relics.ts'
import { createRng } from '../src/engine/rng.ts'
import { NO_WONDERS, treasureRange } from '../src/engine/treasure.ts'
import {
  createGame,
  milesToday,
  sailDay,
  sailTo,
  setCourse,
  type GameState,
} from '../src/state/game.ts'
import {
  finishKraken,
  holdCourse,
  krakenSetupHere,
  leaveKraken,
  turnFromKraken,
} from '../src/state/kraken.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'

const MID_OCEAN = { lat: 35, lon: -40 }
const WEST = { kind: 'sea' as const, at: { lat: 32, lon: -60 } }

/** A captain of level 12 on a fluyt with 12 guns, deep in the Atlantic, the seas long quiet. */
const inOcean = (seed = 1, days = 5000): GameState => {
  const game = createGame(seed)
  const type = 'fluyt'
  const afloat: GameState = {
    ...game,
    career: { ...game.career, xp: xpForLevel(12) },
    ship: { type, hull: SHIP_TYPES[type].hull, cannons: 12 },
    shipSpeed: 100,
    crew: { sailors: 36 },
    stores: { provisions: 5000 },
    player: {
      ...game.player,
      cargo: { ...game.player.cargo, wine: { ...game.player.cargo.wine, quantity: 40 } },
    },
    location: { kind: 'sea', at: MID_OCEAN },
    quietUntil: 1e9,
    wonders: { seaDays: days },
  }
  const course = setCourse(afloat, WEST)
  if (!course.ok) throw new Error(course.error)
  return course.state
}

/** Sails on until the water darkens. */
const omened = (seed = 1): GameState => {
  let game = inOcean(seed)
  for (let day = 0; day < 8 && !game.wonders?.kraken; day++) game = sailDay(game).state
  if (game.wonders?.kraken?.stage !== 'omen') throw new Error('no omen')
  return game
}

const atGrips = (): GameState => {
  const game = sailDay(holdCourse(omened())).state
  if (game.wonders?.kraken?.stage !== 'fight') throw new Error('no fight')
  return game
}

describe('where and when the Kraken stirs', () => {
  it('keeps to the open ocean and the Norwegian Sea', () => {
    expect(isKrakenWater(MID_OCEAN)).toBe(true)
    expect(isKrakenWater({ lat: 66, lon: 2 })).toBe(true)
    expect(isKrakenWater({ lat: 54, lon: 3 })).toBe(false)
    expect(isKrakenWater({ lat: 38, lon: 5 })).toBe(false)
    expect(isKrakenWater({ lat: 38, lon: -10 })).toBe(false)
  })

  it('needs quiet seas, a seasoned captain, guns, and no other wonder in hand', () => {
    const prey = { at: MID_OCEAN, level: KRAKEN_LEVEL, cannons: 8 }
    const due = { seaDays: QUIET_SEA_DAYS }
    expect(omenChance(due, prey)).toBeGreaterThan(0)
    expect(omenChance({ seaDays: 400 }, prey)).toBeGreaterThan(omenChance(due, prey))
    expect(omenChance({ seaDays: QUIET_SEA_DAYS - 1 }, prey)).toBe(0)
    expect(omenChance(due, { ...prey, level: KRAKEN_LEVEL - 1 })).toBe(0)
    expect(omenChance(due, { ...prey, cannons: 0 })).toBe(0)
    expect(omenChance(due, { ...prey, at: { lat: 38, lon: 5 } })).toBe(0)
  })

  it('leaves the rest of the world as it was', () => {
    const quiet = sailDay(inOcean(1, 0)).state
    const due = sailDay(inOcean(1)).state
    expect(due.rngState).toBe(quiet.rngState)
    expect(due.fleet).toEqual(quiet.fleet)
  })
})

describe('the day of warning', () => {
  it('leads to the fight when the course is held', () => {
    const game = atGrips()
    expect(krakenSetupHere(game)?.ship.cannons).toBe(12)
    expect(krakenSetupHere(omened())).toBeUndefined()
  })

  it('can be turned from at no cost, and does not come back for a while', () => {
    const game = omened()
    const away = turnFromKraken(game)
    expect({ ...away, wonders: undefined }).toEqual({ ...game, wonders: undefined })
    expect(away.wonders?.kraken).toBeUndefined()
    expect(away.wonders?.seaDays).toBeLessThan(QUIET_SEA_DAYS)
  })

  it('is over when the ship changes course on the map', () => {
    const course = setCourse(holdCourse(omened()), {
      kind: 'sea',
      at: { lat: 48, lon: -30 },
    })
    if (!course.ok) throw new Error(course.error)
    expect(sailDay(course.state).state.wonders?.kraken).toBeUndefined()
  })

  it('stops a passage sailed at once, twice', () => {
    const first = sailTo(inOcean(), WEST)
    if (!first.ok) throw new Error(first.error)
    expect(first.state.wonders?.kraken?.stage).toBe('omen')
    const second = sailTo(holdCourse(first.state), WEST)
    if (!second.ok) throw new Error(second.error)
    expect(second.state.wonders?.kraken?.stage).toBe('fight')
  })
})

describe('what comes of the fight', () => {
  const left = { hull: 60, sailors: 30, chargesUsed: 50 }

  it('slain, pays twice a chest, with experience, fame and its eye', () => {
    const game = atGrips()
    const won = finishKraken(game, { end: 'slain', ...left })
    const gold = won.player.gold - game.player.gold
    const { min, max } = treasureRange(12)
    expect(gold).toBeGreaterThanOrEqual(min * KRAKEN_WORTH)
    expect(gold).toBeLessThanOrEqual(max * KRAKEN_WORTH)
    expect(won.career.xp).toBe(game.career.xp + KRAKEN_XP)
    expect(won.career.relics).toEqual([KRAKEN_RELIC])
    expect(won.career.krakens).toBe(1)
    expect(won.ship).toEqual({ ...game.ship, hull: 60 })
    expect(won.crew.sailors).toBe(33)
    expect(won.player.cargo).toEqual(game.player.cargo)
    expect(leaveKraken(won).wonders).toEqual(NO_WONDERS)
    // Settled by the meeting's own seed: fighting it again changes nothing.
    expect(finishKraken(game, { end: 'slain', ...left })).toEqual(won)
    expect(finishKraken(won, { end: 'slain', ...left })).toBe(won)
  })

  it('beaten, takes cargo and a mast but leaves her afloat until a port mends her', () => {
    const game = atGrips()
    const lost = finishKraken(game, { end: 'beaten', hull: 0, sailors: 8, chargesUsed: 0 })
    expect(lost.ship.hull).toBe(1)
    expect(lost.crew.sailors).toBe(8 + pulledOutOf(28))
    expect(lost.player.cargo.wine.quantity).toBe(40 * (1 - KRAKEN_CARGO_SHARE))
    expect(lost.player.gold).toBe(game.player.gold)
    expect(lost.career).toEqual(game.career)
    const whole = { ...lost, ship: { ...game.ship } }
    expect(milesToday(lost)).toBeCloseTo(milesToday(whole) * BROKEN_MAST_SPEED)
    const near = { ...leaveKraken(lost), crew: { sailors: 30 } }
    const home = sailTo(near, { kind: 'port', portId: 'madeira' })
    if (!home.ok) throw new Error(home.error)
    expect(home.state.location).toEqual({ kind: 'port', portId: 'madeira' })
    expect(home.state.ship.brokenMast).toBeUndefined()
  })

  it('escaped, brings nothing and takes nothing more', () => {
    const game = atGrips()
    const fled = finishKraken(game, { end: 'escaped', ...left })
    expect(fled.player).toEqual(game.player)
    expect(fled.ship.brokenMast).toBeUndefined()
    expect(leaveKraken(fled).wonders).toEqual(NO_WONDERS)
  })

  it('is the only way to its eye', () => {
    const rng = createRng(4)
    const dug = Array.from({ length: 2000 }, () => rollRelic(RELIC_IDS.slice(0, 10), rng))
    expect(dug).not.toContain(KRAKEN_RELIC)
  })
})

describe('the save', () => {
  it('keeps the meeting at every stage, and turns down a broken one', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const fight = atGrips()
    const over = finishKraken(fight, { end: 'beaten', hull: 10, sailors: 20, chargesUsed: 5 })
    for (const game of [holdCourse(omened()), fight, over]) {
      expect(saveGame(storage, game)).toBe(true)
      expect(loadGame(storage)).toEqual(game)
    }
    const broken = { ...fight, wonders: { seaDays: 0, kraken: { stage: 'over', seed: 1 } } }
    items.clear()
    storage.setItem(SAVE_KEY, JSON.stringify(broken))
    expect(loadGame(storage)).toBeUndefined()
  })
})
