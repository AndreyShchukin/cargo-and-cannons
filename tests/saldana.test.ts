import { describe, expect, it } from 'vitest'
import { ISLAND_POSITION } from '../src/data/island.ts'
import {
  BRIG_DISTANCE,
  BRIG_ROUND_DAYS,
  FALSE_COURSE_DAYS,
  FALSE_COURSE_STANDING,
  FALSE_TRAILS,
  NOTICED_WOOD,
  PAGE_PUZZLE_DAYS,
  SEARCH_RINGS,
  SPY_LOSS,
  TRACE_DAYS,
  TRUE_COURSE_STANDING,
} from '../src/data/saldana.ts'
import { standingWith } from '../src/engine/reputation.ts'
import {
  advanceSaldana,
  brigAt,
  createSaldana,
  daysToPage,
  daysToTrace,
  ringOf,
  withAnswer,
  withClue,
  type Saldana,
  type Trace,
} from '../src/engine/saldana.ts'
import { advanceSecrecy, createSecrecy, merchantOn, type Secrecy } from '../src/engine/secrecy.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import {
  advanceVillage,
  createFreePort,
  createTown,
  createVillage,
  saldanaOf,
  secrecyOf,
  type Village,
} from '../src/engine/village.ts'
import { createIsland } from '../src/engine/island.ts'
import { advanceDay, buyGoods, createGame, type GameState } from '../src/state/game.ts'
import { letterHere, readLetter } from '../src/state/island.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import {
  answerSaldana,
  expelSpy,
  isMeetingHere,
  layFalseTrail,
  saldanaNow,
  spyBerth,
} from '../src/state/saldana.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const built = { given: {}, builtOn: 5 }
const TODAY = 700

const trace = (day: number, kind: Trace['kind'] = 'wood'): Trace => ({
  day,
  kind,
  portId: 'lisbon',
})

const KINDS = ['wood', 'merchant', 'fleet', 'light', 'settlers'] as const

/** So many traces in his map, the last one found today. */
const withTraces = (count: number, change: Partial<Saldana> = {}): Saldana => ({
  ...createSaldana(TODAY),
  traces: KINDS.slice(0, count).map((kind, i) => trace(TODAY - (count - 1 - i) * 50, kind)),
  lettersRead: count,
  ...change,
})

const hidden = (level = 100, change: Partial<Secrecy> = {}): Secrecy => ({
  ...createSecrecy('stay'),
  level,
  merchantOn: 1e6,
  crowdOn: 1e6,
  ...change,
})

const portVillage = (saldana: Saldana | undefined, secrecy = hidden()): Village => {
  const { saldana: _fresh, ...port } = createFreePort(600)
  return {
    ...createVillage('Туманна пристань', 100, 600),
    sites: { market: built, tavern: built, workshop: built },
    boat: { day: 120, choice: 'stay' },
    town: {
      ...createTown(300),
      sites: { hospital: built, shipyard: built, lighthouse: built },
      secrecy: { ...secrecy, lamp: secrecy.lamp ?? { state: 'dark', since: TODAY } },
      raiders: { calmUntil: 1e6 },
      port: { ...port, ...(saldana && { saldana }) },
    },
  }
}

const withPort = (
  saldana: Saldana | undefined,
  where: 'island' | 'seville' = 'island',
  secrecy = hidden(),
): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  return {
    ...start,
    day: TODAY,
    quietUntil: 1e9,
    fleet: [],
    location:
      where === 'island'
        ? { kind: 'sea', at: ISLAND_POSITION }
        : { kind: 'port', portId: 'seville' },
    player: { ...start.player, gold: 20_000 },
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
      village: portVillage(saldana, secrecy),
    },
  }
}

const saldanaIn = (state: GameState): Saldana => {
  const saldana = saldanaNow(state)
  if (!saldana) throw new Error('no port')
  return saldana
}

const afterDays = (state: GameState, days: number): GameState => {
  let next = state
  for (let i = 0; i < days; i++) next = advanceDay(next)
  return next
}

const reloaded = (state: GameState): GameState | undefined => {
  const kept = new Map<string, string>()
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
  saveGame(storage, state)
  return loadGame(storage)
}

describe('the traces in his map', () => {
  it('come the sooner, the more the island is talked about', () => {
    for (const [level, days] of [
      [80, TRACE_DAYS.legend],
      [60, TRACE_DAYS.rumours],
      [30, TRACE_DAYS.sought],
      [10, TRACE_DAYS.known],
    ] as const) {
      const saldana = withClue(createSaldana(0), trace(1))
      expect(daysToTrace(saldana, hidden(level), 0)).toBe(days)
      expect(advanceSaldana(saldana, hidden(level), days - 1).traces).toHaveLength(0)
      expect(advanceSaldana(saldana, hidden(level), days).traces).toHaveLength(1)
    }
  })

  it('are never made up: with nothing to go on he waits', () => {
    expect(advanceSaldana(createSaldana(0), hidden(), 500).traces).toHaveLength(0)
  })

  it('come from what really happened, and rather from something new', () => {
    const secrecy = hidden(60, {
      log: [
        { day: 80, reason: 'merchant', change: -2 },
        { day: 90, reason: 'light', change: -1 },
        { day: 95, reason: 'watch', change: 1 },
      ],
    })
    const first = advanceSaldana(createSaldana(0), secrecy, 100)
    expect(first.traces[0]?.kind).toBe('light')
    const again = { ...first, traces: [trace(50, 'light')], since: 0 }
    expect(advanceSaldana(again, secrecy, 100).traces[1]?.kind).toBe('merchant')
  })

  it('close the circle, and after the fifth he waits', () => {
    expect(ringOf(createSaldana(0))).toBeUndefined()
    expect(SEARCH_RINGS.map((_, i) => ringOf(withTraces(i + 1)))).toEqual([...SEARCH_RINGS])
    const done = withClue(withTraces(5), trace(TODAY + 5))
    expect(advanceSaldana(done, hidden(0), TODAY + 900)).toBe(done)
    expect(daysToTrace(done, hidden(0), TODAY)).toBeUndefined()
  })

  it('a great purchase of wood is noticed, a small one is not', () => {
    const start = withPort(createSaldana(TODAY), 'seville')
    const at = (quantity: number) => {
      const result = buyGoods(
        { ...start, location: { kind: 'port', portId: 'bergen' } },
        'wood',
        quantity,
      )
      if (!result.ok) throw new Error(result.error)
      return saldanaIn(result.state).clue
    }
    expect(at(NOTICED_WOOD)).toEqual({ day: TODAY, kind: 'wood', portId: 'bergen' })
    expect(at(NOTICED_WOOD - 1)).toBeUndefined()
  })

  it('an older port starts with an empty map', () => {
    const village = advanceVillage(portVillage(undefined), TODAY, true)
    expect(saldanaOf(village)).toEqual(createSaldana(TODAY))
  })
})

describe('his letters', () => {
  it('come one with each trace, in any port, in their order', () => {
    const start = withPort(withTraces(2, { lettersRead: 0 }), 'seville')
    expect(letterHere(start)).toBe('saldana')
    const once = readLetter(start)
    expect(saldanaIn(once).lettersRead).toBe(1)
    expect(letterHere(once)).toBe('saldana')
    expect(letterHere(readLetter(once))).toBeUndefined()
    expect(letterHere(withPort(withTraces(1, { lettersRead: 0 })))).toBeUndefined()
  })
})

describe('false trails', () => {
  it('cost gold, send him away and work only once', () => {
    const start = withPort(withTraces(1))
    const sent = layFalseTrail(start, 'azores')
    const { days, price } = FALSE_TRAILS.azores
    expect(sent.player.gold).toBe(start.player.gold - price)
    expect(saldanaIn(sent).away).toEqual({ to: 'azores', until: TODAY + days })
    expect(layFalseTrail(sent, 'bermuda')).toBe(sent)
    const back = afterDays(sent, days)
    expect(saldanaIn(back).away).toBeUndefined()
    expect(layFalseTrail(back, 'azores')).toBe(back)
    expect(saldanaIn(layFalseTrail(back, 'bermuda')).away?.to).toBe('bermuda')
  })

  it('stop the search for as long as he is away', () => {
    const start = withPort(withTraces(1, { clue: trace(TODAY) }))
    const secrecy = hidden()
    const sent = saldanaIn(layFalseTrail(start, 'azores'))
    const until = TODAY + FALSE_TRAILS.azores.days
    expect(daysToTrace(sent, secrecy, TODAY)).toBeUndefined()
    expect(daysToTrace(advanceSaldana(sent, secrecy, until), secrecy, until)).toBe(
      TRACE_DAYS.legend,
    )
  })

  it('need a first pin, a map not yet done, gold and the island', () => {
    for (const state of [
      withPort(createSaldana(TODAY)),
      withPort(withTraces(5)),
      withPort(withTraces(1), 'seville'),
    ])
      expect(layFalseTrail(state, 'azores')).toBe(state)
    const poor = withPort(withTraces(1))
    const broke = { ...poor, player: { ...poor.player, gold: 10 } }
    expect(layFalseTrail(broke, 'azores')).toBe(broke)
  })
})

describe('the brig', () => {
  it('watches the sea from the third trace on, but not while he is away', () => {
    expect(brigAt(withTraces(2), TODAY)).toBeUndefined()
    expect(
      brigAt(withTraces(3, { away: { to: 'azores', until: TODAY + 9 } }), TODAY),
    ).toBeUndefined()
    for (let day = 0; day < BRIG_ROUND_DAYS; day++) {
      const at = brigAt(withTraces(3), day)
      expect(at && distanceBetween(at, ISLAND_POSITION)).toBeCloseTo(BRIG_DISTANCE, -1)
    }
  })

  it('tells of a captain she sees, once in ten days like any other ship', () => {
    const start = withPort(withTraces(3, { deal: { answer: 'none', day: TODAY } }))
    const at = brigAt(saldanaIn(start), TODAY)
    if (!at) throw new Error('no brig')
    const near: GameState = { ...start, location: { kind: 'sea', at } }
    const village = advanceDay(near).island?.village
    expect(village && secrecyOf(village)?.log).toContainEqual({
      day: TODAY + 1,
      reason: 'brig',
      change: -3,
    })
    const seen = advanceSecrecy(hidden(), { day: 10, foundedOn: 0, witness: 'brig' }).secrecy
    expect(advanceSecrecy(seen, { day: 11, foundedOn: 0, witness: 'sighted' }).secrecy.level).toBe(
      seen.level,
    )
  })
})

describe('his merchant', () => {
  const spying = (): GameState =>
    withPort(
      withTraces(4, { spyOn: TODAY - 3 }),
      'island',
      hidden(40, { merchant: merchantOn(TODAY - 3) }),
    )

  it('is the first to come after the fourth trace', () => {
    const secrecy = hidden(40, { merchantOn: TODAY - 100 })
    const village = advanceVillage(portVillage(withTraces(4), secrecy), TODAY + 1, true)
    expect(saldanaOf(village)?.spyOn).toBe(TODAY + 1)
    const earlier = advanceVillage(portVillage(withTraces(3), secrecy), TODAY + 1, true)
    expect(saldanaOf(earlier)?.spyOn).toBeUndefined()
  })

  it('costs the secret when he sails off by himself, and nothing when sent away', () => {
    const start = spying()
    expect(spyBerth(start)).toBe('merchant')
    const reasons = (state: GameState) => {
      const village = afterDays(state, 12).island?.village
      return village && secrecyOf(village)?.log.filter(({ reason }) => reason === 'spy')
    }
    expect(reasons(start)?.map(({ change }) => change)).toEqual([-SPY_LOSS])
    const sent = expelSpy(start)
    expect(spyBerth(sent)).toBeUndefined()
    expect(reasons(sent)).toEqual([])
  })
})

describe('the table in Seville', () => {
  it('waits from the third trace on, until he has his answer', () => {
    expect(isMeetingHere(withPort(withTraces(2), 'seville'))).toBe(false)
    const start = withPort(withTraces(3), 'seville')
    expect(isMeetingHere(start)).toBe(true)
    expect(islandTasks(start).some(({ kind }) => kind === 'meeting')).toBe(true)
    const done = answerSaldana(start, 'none')
    expect(isMeetingHere(done)).toBe(false)
    expect(answerSaldana(done, 'true')).toBe(done)
    expect(islandTasks(done).some(({ kind }) => kind === 'meeting')).toBe(false)
  })

  it('the true course gives him a trace and the captain a good name', () => {
    const start = withPort(withTraces(3), 'seville')
    const done = answerSaldana(start, 'true')
    expect(saldanaIn(done).traces.at(-1)?.kind).toBe('course')
    expect(standingWith(done.reputation, 'spain')).toBe(
      standingWith(start.reputation, 'spain') + TRUE_COURSE_STANDING,
    )
    expect(daysToPage(saldanaIn(done), TODAY)).toBe(0)
    expect(withAnswer(withTraces(5), 'true', TODAY).traces).toHaveLength(5)
  })

  it('the false course gives sixty quiet days, and then Spain finds out', () => {
    const start = withPort(withTraces(3), 'seville')
    const lied = answerSaldana(start, 'false')
    const before = standingWith(lied.reputation, 'spain')
    const almost = afterDays(lied, FALSE_COURSE_DAYS - 1)
    expect(saldanaIn(almost).traces).toHaveLength(3)
    expect(standingWith(almost.reputation, 'spain')).toBe(before)
    const out = afterDays(almost, 1)
    expect(standingWith(out.reputation, 'spain')).toBe(before + FALSE_COURSE_STANDING)
    expect(standingWith(afterDays(out, 1).reputation, 'spain')).toBe(before + FALSE_COURSE_STANDING)
  })

  it('without a deal Beatris reads the page by herself in ninety days', () => {
    const done = saldanaIn(answerSaldana(withPort(withTraces(3), 'seville'), 'none'))
    expect(daysToPage(done, TODAY)).toBe(PAGE_PUZZLE_DAYS)
    expect(daysToPage(done, TODAY + PAGE_PUZZLE_DAYS)).toBe(0)
  })
})

describe('the save', () => {
  it('keeps all of it, and refuses a broken map', () => {
    const full = withTraces(4, {
      clue: trace(TODAY),
      away: { to: 'course', until: TODAY + 20 },
      spent: ['azores', 'bermuda'],
      deal: { answer: 'false', day: TODAY },
      spyOn: 650,
    })
    const state = withPort(full)
    expect(reloaded(state)?.island).toEqual(state.island)
    const old = withPort(undefined)
    expect(reloaded(old)?.island).toEqual(old.island)
    const broken = withPort({ ...full, spent: ['atlantis' as 'azores'] })
    expect(reloaded(broken)?.island?.village?.town?.port).toBeUndefined()
  })
})
