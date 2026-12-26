import { describe, expect, it } from 'vitest'
import { ISLAND_POSITION } from '../src/data/island.ts'
import {
  BELL_WARNING_DAYS,
  CASKET_GOLD,
  CLEARING_DAYS,
  CLEARING_NEED,
  DRAUGHT_REPAIR_SHARE,
  OVEN_SAVING,
  PAGE_XP,
  QUARTER_PLACE_IDS,
  type QuarterPlaceId,
} from '../src/data/oldQuarter.ts'
import { RAID_WARNING_DAYS } from '../src/data/raiders.ts'
import { TOWN_REPAIR_SHARE } from '../src/data/town.ts'
import { createIsland, dailyGrain } from '../src/engine/island.ts'
import {
  clearingNow,
  createOldQuarter,
  isCleared,
  isInLine,
  isUnexplored,
  nextToClear,
  type OldQuarter,
} from '../src/engine/oldQuarter.ts'
import {
  createFreePort,
  createTown,
  createVillage,
  raidWarningOf,
  type Village,
} from '../src/engine/village.ts'
import { advanceDay, createGame, type GameState } from '../src/state/game.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import {
  giveQuarterWood,
  pagesToRead,
  quarterNow,
  readPage,
  takeFind,
  takePage,
} from '../src/state/oldQuarter.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import { yardShare } from '../src/state/village.ts'
import {
  DOOR,
  isSeen,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  THING_IDS,
  THINGS,
  withinRoom,
} from '../src/ui/island/lanternRules.ts'

const built = { given: {}, builtOn: 5 }
const TODAY = 700

const villageWith = (quarter: OldQuarter | undefined, hasSchool = true): Village => ({
  ...createVillage('Туманна пристань', 100, 600),
  sites: { market: built, tavern: built, workshop: built },
  boat: { day: 120, choice: 'stay' },
  town: {
    ...createTown(300),
    sites: { hospital: built, shipyard: built, lighthouse: built },
    raiders: { calmUntil: 1e6 },
    port: {
      ...createFreePort(600),
      sites: { school: hasSchool ? built : { given: {} }, bank: built, fort: built },
      ...(quarter && { quarter }),
    },
  },
})

const withPort = (quarter?: OldQuarter, wood = 100, hasSchool = true): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  const { cargo } = start.player
  return {
    ...start,
    day: TODAY,
    quietUntil: 1e9,
    fleet: [],
    location: { kind: 'sea', at: ISLAND_POSITION },
    player: { ...start.player, cargo: { ...cargo, wood: { quantity: wood, averageCost: 20 } } },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: TODAY,
      grain: 300,
      letterRead: true,
      nameLetterRead: true,
      townLetterRead: true,
      portLetterRead: true,
      winter: { endedOn: 93, hungryDays: 0 },
      sites: { well: built, store: built, garden: built },
      village: villageWith(quarter, hasSchool),
    },
  }
}

const cleared = (...places: QuarterPlaceId[]): OldQuarter => {
  const quarter = createOldQuarter()
  return {
    ...quarter,
    sites: { ...quarter.sites, ...Object.fromEntries(places.map((place) => [place, built])) },
  }
}

const quarterIn = (state: GameState): OldQuarter => {
  const quarter = quarterNow(state)
  if (!quarter) throw new Error('no port')
  return quarter
}

const villageIn = (state: GameState): Village => {
  const village = state.island?.village
  if (!village) throw new Error('no village')
  return village
}

const afterDays = (state: GameState, days: number): GameState => {
  let next = state
  for (let i = 0; i < days; i++) next = advanceDay(next)
  return next
}

describe('clearing the old quarter', () => {
  it('stands in ruins in a port saved before it', () => {
    const quarter = quarterIn(withPort())
    expect(QUARTER_PLACE_IDS.some((place) => isCleared(quarter, place))).toBe(false)
    expect(nextToClear(quarter)).toBe('belfry')
  })

  it('takes wood in parts and starts once all of it is there', () => {
    const part = giveQuarterWood(withPort(undefined, 15), 'dock')
    expect(part.player.cargo.wood.quantity).toBe(0)
    expect(quarterIn(part).sites.dock.given.wood).toBe(15)
    expect(clearingNow(quarterIn(part))).toBeUndefined()
    expect(nextToClear(quarterIn(part))).toBe('dock')
    const { player } = part
    const more = { ...player.cargo, wood: { quantity: 60, averageCost: 20 } }
    const full = giveQuarterWood({ ...part, player: { ...player, cargo: more } }, 'dock')
    expect(full.player.cargo.wood.quantity).toBe(60 - (CLEARING_NEED.units - 15))
    expect(clearingNow(quarterIn(full))).toBe('dock')
  })

  it('lets wood lie ready by other houses, and clears them one after another', () => {
    const both = giveQuarterWood(giveQuarterWood(withPort(), 'bakery'), 'belfry')
    expect(both.player.cargo.wood.quantity).toBe(100 - 2 * CLEARING_NEED.units)
    expect(clearingNow(quarterIn(both))).toBe('bakery')
    expect(isInLine(quarterIn(both), 'belfry')).toBe(true)
    const next = quarterIn(afterDays(both, CLEARING_DAYS))
    expect(isCleared(next, 'bakery')).toBe(true)
    expect(clearingNow(next)).toBe('belfry')
    const last = quarterIn(afterDays(both, 2 * CLEARING_DAYS))
    expect(isCleared(last, 'belfry')).toBe(true)
    expect(clearingNow(last)).toBeUndefined()
  })

  it('asks for the wood of all the houses that lack it', () => {
    const busy = giveQuarterWood(withPort(undefined, 40), 'belfry')
    const tasks = islandTasks(busy)
    const task = tasks.find(({ kind }) => kind === 'quarter')
    expect(task && 'loads' in task && task.loads[0]?.units).toBe(4 * CLEARING_NEED.units)
    expect(tasks.map(({ kind }) => kind)).toContain('clearing')
  })

  it('opens the house after ten days', () => {
    const started = giveQuarterWood(withPort(), 'belfry')
    expect(isCleared(quarterIn(afterDays(started, CLEARING_DAYS - 1)), 'belfry')).toBe(false)
    const open = quarterIn(afterDays(started, CLEARING_DAYS))
    expect(isCleared(open, 'belfry')).toBe(true)
    expect(isUnexplored(open, 'belfry')).toBe(true)
  })

  it('takes nothing away from the island', () => {
    const away: GameState = { ...withPort(), location: { kind: 'port', portId: 'lisbon' } }
    expect(giveQuarterWood(away, 'belfry')).toBe(away)
  })
})

describe('what the lantern finds', () => {
  it('gives nothing in a house that is not cleared', () => {
    const state = withPort()
    expect(takePage(state, 'founder')).toBe(state)
    expect(takeFind(state, 'founder')).toBe(state)
  })

  it('pays the casket once', () => {
    const state = withPort(cleared('founder'))
    const paid = takeFind(state, 'founder')
    expect(paid.player.gold).toBe(state.player.gold + CASKET_GOLD)
    expect(takeFind(paid, 'founder')).toBe(paid)
  })

  it('leaves a house explored once both its things are taken', () => {
    const page = takePage(withPort(cleared('dock')), 'dock')
    expect(isUnexplored(quarterIn(page), 'dock')).toBe(true)
    expect(isUnexplored(quarterIn(takeFind(page, 'dock')), 'dock')).toBe(false)
  })

  it('rings the bell earlier, bakes with less grain and mends cheaper', () => {
    const before = withPort(cleared(...QUARTER_PLACE_IDS))
    expect(raidWarningOf(villageIn(before))).toBe(RAID_WARNING_DAYS)
    expect(yardShare(before)).toBe(TOWN_REPAIR_SHARE)
    const after = QUARTER_PLACE_IDS.reduce(takeFind, before)
    expect(raidWarningOf(villageIn(after))).toBe(BELL_WARNING_DAYS)
    expect(yardShare(after)).toBe(DRAUGHT_REPAIR_SHARE)
    if (!before.island || !after.island) throw new Error('no island')
    expect(dailyGrain(after.island) / dailyGrain(before.island)).toBeCloseTo(1 - OVEN_SAVING, 5)
  })
})

describe('the journal at school', () => {
  it('is read page by page for experience, each once', () => {
    const state = takePage(withPort(cleared('belfry')), 'belfry')
    expect(pagesToRead(state)).toEqual(['belfry'])
    const read = readPage(state, 'belfry')
    expect(read.career.xp).toBe(state.career.xp + PAGE_XP)
    expect(pagesToRead(read)).toEqual([])
    expect(readPage(read, 'belfry')).toBe(read)
    expect(readPage(read, 'pilot')).toBe(read)
  })

  it('waits for the school', () => {
    const state = takePage(withPort(cleared('belfry'), 0, false), 'belfry')
    expect(readPage(state, 'belfry')).toBe(state)
  })
})

describe('the quarter among the tasks and in the save', () => {
  it('sends the captain in with the lantern, then to school', () => {
    const open = withPort(cleared('pilot'))
    expect(islandTasks(open).map(({ kind }) => kind)).toContain('explore')
    const found = takeFind(takePage(open, 'pilot'), 'pilot')
    const kinds = islandTasks(found).map(({ kind }) => kind)
    expect(kinds).toContain('page')
    expect(kinds).not.toContain('explore')
  })

  const reload = (state: GameState, spoil: (text: string) => string = (text) => text) => {
    const kept = new Map<string, string>()
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    }
    saveGame(storage, state)
    for (const [key, value] of kept) kept.set(key, spoil(value))
    return loadGame(storage)
  }

  it('is kept', () => {
    const state = readPage(takePage(withPort(cleared('belfry')), 'belfry'), 'belfry')
    const back = reload(state)
    expect(back && quarterNow(back)).toEqual(quarterNow(state))
  })

  it('starts over when damaged, and the port stays', () => {
    const state = takePage(withPort(cleared('belfry')), 'belfry')
    const back = reload(state, (text) => text.replace('"pages":{"belfry":700}', '"pages":7'))
    expect(back?.island?.village?.town?.port).toBeDefined()
    expect(back && quarterNow(back)).toEqual(createOldQuarter())
  })
})

describe('the rooms', () => {
  it.each(QUARTER_PLACE_IDS)('%s hides everything from the door, inside the painting', (place) => {
    for (const thing of THING_IDS) {
      const at = THINGS[place][thing]
      expect(withinRoom(at)).toEqual(at)
      expect(isSeen(DOOR[place], at)).toBe(false)
      expect(isSeen({ x: at.x, y: at.y - 110 }, at)).toBe(true)
    }
  })

  it('keeps the lantern in the room', () => {
    expect(withinRoom({ x: -40, y: 9000 })).toEqual({ x: 0, y: ROOM_HEIGHT })
    expect(withinRoom({ x: 9000, y: -1 })).toEqual({ x: ROOM_WIDTH, y: 0 })
  })
})
