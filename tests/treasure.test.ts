import { describe, expect, it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { RELIC_IDS } from '../src/data/relics.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  LANDING_RANGE,
  LAYERS,
  PORT_CLEARANCE,
  QUIET_SEA_DAYS,
  SCRAP_LAND,
  TREASURE_VALUE,
  TREASURE_VOYAGE,
} from '../src/data/treasure.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { isAtSea, seaGrid } from '../src/engine/seaGrid.ts'
import {
  bearingsOf,
  bottleChance,
  digLayer,
  findMap,
  isDigOver,
  isDugOut,
  NO_WONDERS,
  surveyScrap,
  treasureRange,
  wonderDay,
  wonderSpoils,
  type Dig,
  type Digger,
  type TreasureMap,
} from '../src/engine/treasure.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { createGame, sailDay, setCourse, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  boardHere,
  digHere,
  dropMap,
  isOffTreasure,
  landHere,
  payPilotHere,
  pilotHere,
} from '../src/state/treasure.ts'
import { whereabouts } from '../src/ui/treasure/treasureText.ts'

const mapNear = (seed: number): TreasureMap => {
  const map = findMap(PORT_POSITIONS.lisbon, seed, 'bottle')
  if (!map) throw new Error('no shore near Lisbon')
  return map
}

const DIGGER: Digger = { level: 1, relics: [], holdSpace: 100, spareHands: 10, boarding: 1 }
const START: Dig = { party: 'few', days: 0, gold: 0, goods: [] }

const digAll = (map: TreasureMap, digger = DIGGER, start = START): Dig => {
  let dig = start
  while (!isDigOver(dig)) dig = digLayer(map, dig, digger)
  return dig
}

const worth = ({ gold, goods }: Dig): number =>
  gold + goods.reduce((sum, { goodId, quantity }) => sum + quantity * GOODS[goodId].basePrice, 0)

/** The chests nobody disturbs, out of many seeds. */
const quietDigs = (digger = DIGGER): Dig[] => {
  const map = mapNear(1)
  return Array.from({ length: 200 }, (_, seed) => digAll({ ...map, seed }, digger)).filter(
    (dig) => isDugOut(dig) && dig.ambush?.held !== false,
  )
}

/** At anchor off the cross with a map in hand. */
const offShore = (seed = 1): GameState => {
  const game = createGame(seed)
  const map = mapNear(seed)
  return { ...game, location: { kind: 'sea', at: map.offing }, wonders: { seaDays: 0, map } }
}

describe('where the cross stands', () => {
  it('is a lonely shore with both land and water on the scrap, within a fair voyage', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { cross, offing } = mapNear(seed)
      expect(isAtSea(seaGrid(), offing)).toBe(true)
      expect(isAtSea(seaGrid(), cross)).toBe(false)
      expect(distanceBetween(cross, offing)).toBeLessThan(LANDING_RANGE)
      for (const id of PORT_IDS)
        expect(distanceBetween(PORT_POSITIONS[id], offing)).toBeGreaterThanOrEqual(PORT_CLEARANCE)
      const { land } = surveyScrap(offing)
      expect(land).toBeGreaterThanOrEqual(SCRAP_LAND.min)
      expect(land).toBeLessThanOrEqual(SCRAP_LAND.max)
      expect(findSeaPath(PORT_POSITIONS.lisbon, offing)?.distance).toBeLessThanOrEqual(
        TREASURE_VOYAGE,
      )
    }
  })

  it('is the same for the same seed, and different for others', () => {
    expect(mapNear(4)).toEqual(mapNear(4))
    expect(mapNear(4).offing).not.toEqual(mapNear(5).offing)
  })

  it('is told by the nearest port and a compass direction, with miles once a pilot has helped', () => {
    const map = {
      ...mapNear(1),
      offing: { ...PORT_POSITIONS.lisbon, lon: PORT_POSITIONS.lisbon.lon - 3 },
    }
    expect(bearingsOf(map).portId).toBe('lisbon')
    expect(whereabouts(map)).toBe('на захід від Лісабона')
    expect(whereabouts({ ...map, hinted: true })).toMatch(/^на захід від Лісабона, миль за 1\d0$/)
  })
})

describe('how rarely a map turns up', () => {
  it('never while the seas are quiet, nor while one is in hand', () => {
    expect(bottleChance({ seaDays: QUIET_SEA_DAYS - 1 })).toBe(0)
    expect(bottleChance({ seaDays: QUIET_SEA_DAYS, map: mapNear(1) })).toBe(0)
    expect(bottleChance({ seaDays: QUIET_SEA_DAYS + 100 })).toBeGreaterThan(
      bottleChance({ seaDays: QUIET_SEA_DAYS }),
    )
    const holding = { seaDays: 3, map: mapNear(1) }
    expect(wonderDay(holding, { at: PORT_POSITIONS.lisbon, seed: 1, salvaged: true })).toBe(holding)
    expect(wonderSpoils(NO_WONDERS, { at: PORT_POSITIONS.lisbon, seed: 1 })).toBe(NO_WONDERS)
  })

  it('once in some two hundred to four hundred days under way', () => {
    let days = 0
    const runs = 60
    for (let run = 0; run < runs; run++) {
      let wonders = NO_WONDERS
      while (!wonders.map) {
        days++
        wonders = wonderDay(wonders, {
          at: PORT_POSITIONS.lisbon,
          seed: days * 7919,
          salvaged: false,
        })
      }
    }
    expect(days / runs).toBeGreaterThan(200)
    expect(days / runs).toBeLessThan(400)
  }, 20_000)
})

describe('digging', () => {
  it('brings up what a chest holds for the captain’s level, and a relic at the bottom', () => {
    for (const { level, min, max } of TREASURE_VALUE) {
      const digs = quietDigs({ ...DIGGER, level })
      expect(digs.length).toBeGreaterThan(50)
      for (const dig of digs) {
        expect(worth(dig)).toBeGreaterThanOrEqual(min - 2)
        expect(worth(dig)).toBeLessThanOrEqual(max + 2)
        expect(RELIC_IDS).toContain(dig.relic)
      }
    }
    expect(treasureRange(19)).toEqual(treasureRange(10))
  })

  it('gives gold for goods with no room in the hold', () => {
    const full = quietDigs({ ...DIGGER, holdSpace: 0 })
    expect(full.every(({ goods }) => goods.length === 0)).toBe(true)
    const lean = quietDigs()
    const average = (digs: Dig[]) => digs.reduce((sum, dig) => sum + worth(dig), 0) / digs.length
    expect(average(full) / average(lean)).toBeCloseTo(1, 1)
  })

  it('may bring up a relic the captain has, but a new one more often', () => {
    const half = RELIC_IDS.slice(0, 5)
    const digs = quietDigs({ ...DIGGER, relics: half })
    const again = digs.filter(({ relic }) => relic && half.includes(relic)).length / digs.length
    expect(again).toBeGreaterThan(0.12)
    expect(again).toBeLessThan(0.4)
    expect(quietDigs({ ...DIGGER, relics: RELIC_IDS }).every(({ relic }) => relic)).toBe(true)
  })

  it('a big party meets more ambushes but beats off more of them', () => {
    const map = mapNear(1)
    const tally = (party: Dig['party']) => {
      const digs = Array.from({ length: 1500 }, (_, seed) =>
        digAll({ ...map, seed }, DIGGER, { ...START, party }),
      )
      return digs.filter(({ ambush }) => ambush?.held === false).length / digs.length
    }
    // Most chests come home either way, and half the crew loses fewer of them.
    expect(tally('few')).toBeGreaterThan(tally('many'))
    expect(tally('few')).toBeLessThan(0.3)
    expect(tally('many')).toBeGreaterThan(0.05)
  })
})

describe('the hunt in the game', () => {
  it('lets the boats in only off the marked shore, with the anchor down', () => {
    const game = offShore()
    expect(isOffTreasure(game)).toBe(true)
    expect(landHere(game, 'few').wonders?.dig).toBeDefined()
    const inPort = { ...createGame(1), wonders: game.wonders! }
    expect(landHere(inPort, 'few')).toBe(inPort)
    const far = { ...game, location: { kind: 'sea' as const, at: { lat: 30, lon: -30 } } }
    expect(landHere(far, 'few')).toBe(far)
  })

  it('spends a day of the world and of food on each layer, then stows everything', () => {
    let game = landHere(offShore(), 'many')
    const before = game
    while (game.wonders?.dig && !isDigOver(game.wonders.dig)) {
      const day = digHere(game)
      expect(day?.state.day).toBe(game.day + 1)
      game = day!.state
    }
    expect(game.stores.provisions).toBeLessThan(before.stores.provisions)
    expect(game.crew.sailors).toBeGreaterThanOrEqual(SHIP_TYPES[game.ship.type].crew.min)
    const dig = game.wonders!.dig!
    expect(digHere(game)).toBeUndefined()
    const home = boardHere(game)
    expect(home.player.gold).toBe(game.player.gold + dig.gold)
    for (const { goodId, quantity } of dig.goods)
      expect(home.player.cargo[goodId].quantity).toBe(quantity)
    if (dig.relic) expect(home.career.relics).toEqual([dig.relic])
    expect(home.career.xp).toBeGreaterThan(game.career.xp)
    expect(home.wonders).toEqual(NO_WONDERS)
    expect(dig.days).toBeLessThanOrEqual(LAYERS.length)
  })

  it('leaves the rest in the ground for good when the party goes back early', () => {
    const left = boardHere(landHere(offShore(), 'few'))
    expect(left.wonders).toEqual(NO_WONDERS)
    expect(dropMap(offShore()).wonders).toEqual(NO_WONDERS)
  })

  it('has a pilot who tells the distance once, for money', () => {
    const game = { ...createGame(1), wonders: { seaDays: 0, map: mapNear(1) } }
    const offer = pilotHere(game)
    expect(offer?.kind).toBe('hint')
    const paid = payPilotHere(game)
    if (!paid.ok) throw new Error(paid.error)
    expect(paid.state.player.gold).toBe(game.player.gold - offer!.price)
    expect(paid.state.wonders?.map?.hinted).toBe(true)
    expect(pilotHere(paid.state)).toBeUndefined()
    const poor = { ...game, player: { ...game.player, gold: 0 } }
    expect(payPilotHere(poor)).toEqual({ ok: false, error: 'not-enough-gold' })
  })

  it('has a pilot with a map to sell on some days, once the seas have been quiet long enough', () => {
    const game = { ...createGame(1), wonders: { seaDays: QUIET_SEA_DAYS } }
    const days = Array.from({ length: 300 }, (_, day) => ({ ...game, day })).filter(pilotHere)
    expect(days.length).toBeGreaterThan(15)
    expect(days.length).toBeLessThan(65)
    expect(pilotHere({ ...days[0]!, wonders: NO_WONDERS })).toBeUndefined()
    const bought = payPilotHere(days[0]!)
    expect(bought.ok && bought.state.wonders?.map?.source).toBe('pilot')
  })

  it('counts days under way without touching the rest of the world', () => {
    const start = createGame(5)
    const course = setCourse(start, { kind: 'port', portId: 'madeira' })
    if (!course.ok) throw new Error(course.error)
    const quiet = sailDay(course.state).state
    expect(quiet.wonders).toEqual({ seaDays: 1 })
    const due = sailDay({ ...course.state, wonders: { seaDays: 5000 } }).state
    expect(due.rngState).toBe(quiet.rngState)
    expect(due.fleet).toEqual(quiet.fleet)
  })
})

describe('the save', () => {
  const store = () => {
    const items = new Map<string, string>()
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
  }

  it('keeps the map, the dig and the relics', () => {
    const storage = store()
    const landed = landHere(offShore(), 'few')
    const game = {
      ...landed,
      career: { ...landed.career, relics: ['pistol' as const] },
      spareRelics: ['pistol' as const],
    }
    expect(saveGame(storage, game)).toBe(true)
    expect(loadGame(storage)).toEqual(game)
  })

  it('turns down a relic or a map it does not know', () => {
    const storage = store()
    const game = offShore()
    for (const broken of [
      { ...game, career: { ...game.career, relics: ['excalibur'] } },
      { ...game, wonders: { seaDays: 0, map: { seed: 1 } } },
      { ...game, wonders: { seaDays: 'many' } },
      { ...game, spareRelics: ['excalibur'] },
    ]) {
      storage.setItem(SAVE_KEY, JSON.stringify(broken))
      expect(loadGame(storage)).toBeUndefined()
    }
  })
})
