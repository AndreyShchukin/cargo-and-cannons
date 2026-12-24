import { describe, expect, it } from 'vitest'
import {
  BELL_AIR,
  DIVES,
  GALLEON_XP,
  LIFT_IDS,
  LIFTS,
  WRECK_NEAREST,
  WRECK_SITE_IDS,
  WRECK_SITES,
  WRECK_VOYAGE,
} from '../src/data/galleon.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { OPEN_PORT_IDS } from '../src/data/ports.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import {
  hearOfGalleon,
  isDivingOver,
  leftInWreck,
  liftedGold,
  liftFrom,
  liftRisk,
  lowerBell,
  NOTHING_LIFTED,
  sitesFrom,
  type Galleon,
} from '../src/engine/galleon.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { milesToLand } from '../src/engine/openSea.ts'
import { treasureRange } from '../src/engine/treasure.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import {
  diveHere,
  diverHere,
  dropGalleon,
  leaveGalleon,
  liftHere,
  moorHere,
  payDiverHere,
  raiseHere,
} from '../src/state/galleon.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const wreck = (seed = 1): Galleon => ({ seed, site: 'stVincent', dives: 0, raised: NOTHING_LIFTED })

/** A captain in Lisbon with a full purse, on a day the diver is in. */
const withDiver = (): GameState => {
  const game = createGame(1)
  const ready: GameState = {
    ...game,
    player: { ...game.player, gold: 5000 },
    quietUntil: 1e9,
    wonders: { seaDays: QUIET_SEA_DAYS },
  }
  for (let day = 1; day < 200; day++)
    if (diverHere({ ...ready, day }) !== undefined) return { ...ready, day }
  throw new Error('no diver')
}

const overWreck = (galleon: Galleon = wreck()): GameState => ({
  ...createGame(1),
  location: { kind: 'sea', at: WRECK_SITES[galleon.site].at },
  stores: { provisions: 500 },
  quietUntil: 1e9,
  wonders: { seaDays: 0, galleon },
})

const memory = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  } as unknown as Storage
}

describe('where the galleon lies', () => {
  it('lies in the water, not on a beach', () => {
    for (const id of WRECK_SITE_IDS) expect(milesToLand(WRECK_SITES[id].at), id).toBeGreaterThan(0)
  })

  it('can be reached from every port that hears of it', () => {
    for (const portId of OPEN_PORT_IDS)
      for (const id of sitesFrom(portId)) {
        const miles = findSeaPath(PORT_POSITIONS[portId], WRECK_SITES[id].at)?.distance ?? Infinity
        expect(miles).toBeGreaterThanOrEqual(WRECK_NEAREST)
        expect(miles).toBeLessThanOrEqual(WRECK_VOYAGE)
      }
    expect(sitesFrom('lisbon').length).toBeGreaterThan(3)
  })

  it('is not told of in ports the silver never passed', () => {
    expect(hearOfGalleon('nagasaki', 1)).toBeUndefined()
  })
})

describe('the old diver', () => {
  it('keeps silent until the seas have been quiet long enough', () => {
    const game = withDiver()
    expect(diverHere({ ...game, wonders: { seaDays: QUIET_SEA_DAYS - 1 } })).toBeUndefined()
  })

  it('puts the wreck on the chart for his price, and then has nothing more to tell', () => {
    const game = withDiver()
    const price = diverHere(game) ?? 0
    const paid = payDiverHere(game)
    if (!paid.ok) throw new Error(paid.error)
    expect(paid.state.player.gold).toBe(5000 - price)
    expect(paid.state.wonders?.galleon).toBeDefined()
    expect(diverHere(paid.state)).toBeUndefined()
  })

  it('gives nothing on credit', () => {
    const game = withDiver()
    const poor = { ...game, player: { ...game.player, gold: 1 } }
    expect(payDiverHere(poor)).toEqual({ ok: false, error: 'not-enough-gold' })
  })
})

describe('the bell', () => {
  it('holds only so much air', () => {
    let galleon = lowerBell({ ...wreck(), seed: 5 })
    let trips = 0
    while (galleon.dive && liftRisk(galleon, 'chests') !== undefined) {
      galleon = liftFrom(galleon, 'chests', 0)
      trips++
    }
    expect(trips).toBeLessThanOrEqual(BELL_AIR)
  })

  it('grows more dangerous with every trip and with bronze aboard', () => {
    const down = lowerBell(wreck())
    const first = liftRisk(down, 'chests') ?? 0
    const dive = { air: 3, trips: 1, lifted: { ...NOTHING_LIFTED, guns: 1 } }
    const later = liftRisk({ ...down, dive }, 'chests') ?? 0
    const lighter = liftRisk({ ...down, dive: { ...dive, lifted: NOTHING_LIFTED } }, 'chests') ?? 0
    expect(lighter).toBeGreaterThan(first)
    expect(later).toBeGreaterThan(lighter)
  })

  it('parts as often as the risk shown', () => {
    const dive = { air: 2, trips: 3, lifted: { ...NOTHING_LIFTED, guns: 1 } }
    const risk = liftRisk({ ...wreck(), dive }, 'guns') ?? 0
    const parted = Array.from({ length: 4000 }, (_, i) =>
      liftFrom({ ...wreck(i * 131), dive }, 'guns', 5),
    ).filter((galleon) => galleon.parted).length
    expect(parted / 4000).toBeCloseTo(risk, 1)
  })

  it('takes only what lay in it when the chain parts', () => {
    const dive = { air: 2, trips: 4, lifted: { chests: 2, guns: 1, cabin: 0 } }
    const raised = { chests: 3, guns: 0, cabin: 1 }
    const parted = Array.from({ length: 200 }, (_, i) =>
      liftFrom({ ...wreck(i * 17), dives: 1, raised, dive }, 'guns', 5),
    ).find((galleon) => galleon.parted)
    expect(parted?.raised).toEqual(raised)
    expect(parted?.parted?.lost).toEqual(dive.lifted)
    expect(parted && isDivingOver(parted)).toBe(true)
  })

  it('never takes more out of the wreck than lies in her', () => {
    const emptied: Galleon = { ...wreck(), dives: 1, raised: { chests: 6, guns: 3, cabin: 1 } }
    expect(isDivingOver(emptied)).toBe(true)
    expect(lowerBell(emptied)).toBe(emptied)
    expect(LIFT_IDS.every((id) => leftInWreck(emptied)[id] === 0)).toBe(true)
  })

  it('can bring up everything in the dives there are', () => {
    const air = LIFT_IDS.reduce((sum, id) => sum + LIFTS[id].air * LIFTS[id].count, 0)
    expect(air).toBeLessThanOrEqual(DIVES * BELL_AIR)
  })
})

describe('working the wreck on a voyage', () => {
  it('waits on the chart when the captain sails off before the first dive', () => {
    const moored = moorHere(overWreck())
    expect(moored.wonders?.galleon?.isMoored).toBe(true)
    expect(leaveGalleon(moored).wonders?.galleon).toEqual(wreck())
  })

  it('cannot be worked from afar', () => {
    const away = { ...overWreck(), location: { kind: 'sea' as const, at: { lat: 30, lon: -20 } } }
    expect(moorHere(away)).toBe(away)
  })

  it('takes a day for each dive and pays for what is on deck', () => {
    const moored = moorHere(overWreck())
    const down = diveHere(moored)
    if (!down) throw new Error('no dive')
    expect(down.state.day).toBe(moored.day + 1)
    const up = raiseHere(liftHere(down.state, 'chests'))
    const galleon = up.wonders?.galleon
    if (!galleon) throw new Error('no galleon')
    expect(galleon.raised.chests).toBe(1)
    const left = leaveGalleon(up)
    expect(left.player.gold - up.player.gold).toBe(liftedGold(galleon, galleon.raised, 1))
    expect(left.career.xp - up.career.xp).toBeGreaterThan(0)
    expect(left.career.xp - up.career.xp).toBeLessThan(GALLEON_XP)
    expect(left.wonders).toEqual({ seaDays: 0 })
  })

  it('is worth about a chest of treasure when cleared to the last', () => {
    const { min, max } = treasureRange(10)
    const gold = liftedGold(wreck(), { chests: 6, guns: 3, cabin: 1 }, 10)
    expect(gold).toBeGreaterThan(min)
    expect(gold).toBeLessThan(max * 1.2)
  })

  it('can be given up', () => {
    expect(dropGalleon(overWreck()).wonders).toEqual({ seaDays: 0 })
    const moored = moorHere(overWreck())
    expect(dropGalleon(moored)).toBe(moored)
  })

  it('comes back from the save with the bell on the bottom', () => {
    const down = diveHere(moorHere(overWreck()))
    if (!down) throw new Error('no dive')
    const storage = memory()
    saveGame(storage, down.state)
    expect(loadGame(storage)?.wonders).toEqual(down.state.wonders)
  })
})
