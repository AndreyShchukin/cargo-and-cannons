import { describe, expect, it } from 'vitest'
import {
  GALLEON_XP,
  WRECK_NEAREST,
  WRECK_SITE_IDS,
  WRECK_SITES,
  WRECK_VOYAGE,
} from '../src/data/galleon.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { OPEN_PORT_IDS } from '../src/data/ports.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import {
  diveSetup,
  diveUnseen,
  endDive,
  hearOfGalleon,
  isDivingOver,
  leftInWreck,
  loadsGold,
  lowerBell,
  sitesFrom,
  type Galleon,
} from '../src/engine/galleon.ts'
import { loadsOf } from '../src/engine/diving.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { milesToLand } from '../src/engine/openSea.ts'
import { treasureRange } from '../src/engine/treasure.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import {
  diveHere,
  diverHere,
  dropGalleon,
  finishDive,
  leaveGalleon,
  moorHere,
  payDiverHere,
} from '../src/state/galleon.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const wreck = (seed = 1): Galleon => ({
  seed,
  site: 'stVincent',
  dives: 0,
  raised: [],
  chain: 1,
})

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
  it('brings on deck what lay in it, and the chain as worn as it is', () => {
    const up = endDive(
      lowerBell({ ...wreck(), dives: 1, raised: ['cabin-0'] }),
      { stowed: ['chest-1', 'guns-0'], chain: 0.6, end: 'raised' },
      5,
    )
    expect(up).toMatchObject({ dives: 2, chain: 0.6, raised: ['cabin-0', 'chest-1', 'guns-0'] })
    expect(up.isBelow).toBeUndefined()
    expect(leftInWreck(up)).toHaveLength(7)
    expect(diveSetup(up)).toMatchObject({ dive: 2, chain: 0.6 })
  })

  it('takes only what lay in it when the chain parts', () => {
    const outcome = { stowed: ['chest-1'], chain: 0, end: 'parted', drowned: true } as const
    const parted = endDive(lowerBell({ ...wreck(), raised: ['cabin-0'] }), outcome, 5)
    expect(parted.raised).toEqual(['cabin-0'])
    expect(parted.parted).toEqual({ lost: ['chest-1'], drowned: 1 })
    expect(isDivingOver(parted)).toBe(true)
    // The last hands the ship needs are never taken.
    expect(endDive(lowerBell(wreck()), outcome, 0).parted?.drowned).toBe(0)
  })

  it('is not let down to an empty wreck', () => {
    const emptied: Galleon = { ...wreck(), dives: 1, raised: loadsOf(1).map(({ id }) => id) }
    expect(isDivingOver(emptied)).toBe(true)
    expect(lowerBell(emptied)).toBe(emptied)
  })

  it('still brings something where the dive cannot be shown', () => {
    const down = lowerBell(wreck())
    expect(endDive(down, diveUnseen(down), 5).raised).toHaveLength(3)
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
    const up = finishDive(down.state, { stowed: ['chest-0'], chain: 0.8, end: 'raised' })
    const galleon = up.wonders?.galleon
    if (!galleon) throw new Error('no galleon')
    expect(galleon.raised).toEqual(['chest-0'])
    const left = leaveGalleon(up)
    expect(left.player.gold - up.player.gold).toBe(loadsGold(galleon, galleon.raised, 1))
    expect(left.career.xp - up.career.xp).toBeGreaterThan(0)
    expect(left.career.xp - up.career.xp).toBeLessThan(GALLEON_XP)
    expect(left.wonders).toEqual({ seaDays: 0 })
  })

  it('is worth about a chest of treasure when cleared to the last', () => {
    const { min, max } = treasureRange(10)
    const gold = loadsGold(
      wreck(),
      loadsOf(1).map(({ id }) => id),
      10,
    )
    expect(gold).toBeGreaterThan(min)
    expect(gold).toBeLessThan(max * 1.2)
  })

  it('costs a sailor when a diver is drowned', () => {
    const down = diveHere(moorHere(overWreck()))
    if (!down) throw new Error('no dive')
    const crewed = { ...down.state, crew: { ...down.state.crew, sailors: 30 } }
    const after = finishDive(crewed, { stowed: [], chain: 0, end: 'parted', drowned: true })
    expect(after.crew.sailors).toBe(29)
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
