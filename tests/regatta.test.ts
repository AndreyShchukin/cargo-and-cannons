import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GOOD_IDS } from '../src/data/goods.ts'
import { RACE_DAYS, RACE_TRIES } from '../src/data/regatta.ts'
import { daysLeftInWeek, weekEnd, weekOf } from '../src/engine/regatta.ts'
import { START_PORTS, buyGoods, createGame, type GameState } from '../src/state/game.ts'
import {
  createRace,
  noteRaceAction,
  raceDaysLeft,
  raceStep,
  raceTerms,
  replayRace,
  shownDay,
  wealthOf,
  type RaceAction,
} from '../src/state/regatta.ts'
import {
  REGATTA_KEY,
  nextAttempt,
  ranked,
  readBook,
  saveRace,
  triesLeft,
} from '../src/state/regattaBook.ts'
import { SAVE_KEY, saveGame, type SaveStorage } from '../src/state/save.ts'
import { letterHere } from '../src/state/island.ts'
import { RaceDialog, RacePlaque } from '../src/ui/regatta/RacePlaque.tsx'
import { WealthChart } from '../src/ui/regatta/RegattaParts.tsx'

const WEEK = 2973

const run = (state: GameState, actions: readonly RaceAction[]): GameState =>
  actions.reduce((reached, action) => {
    const next = raceStep(reached, action)
    if (!next) throw new Error(`not allowed: ${JSON.stringify(action)}`)
    return next
  }, state)

/** Sails on until she is in port again or the race is over. */
const sailOn = (state: GameState): GameState => {
  let reached = state
  while (reached.voyage && !reached.regatta?.isOver)
    reached = raceStep(reached, { kind: 'sail' }) ?? reached
  return reached
}

const waitDays = (state: GameState, days: number): GameState =>
  run(state, Array.from({ length: days }, () => ({ kind: 'wait' as const })))

const memory = (): SaveStorage & { items: Map<string, string> } => {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

const finished = (attempt: number, gold: number, week = WEEK): GameState => {
  const race = createRace(week, attempt)
  const over = raceStep(
    { ...race, player: { ...race.player, gold } },
    { kind: 'finish' },
  )
  if (!over) throw new Error('a race can always be ended')
  return over
}

describe('the regatta week', () => {
  it('runs from Monday to Sunday by UTC', () => {
    const monday = Date.UTC(2026, 11, 21)
    const sunday = Date.UTC(2026, 11, 27, 23, 59, 59)
    expect(weekOf(monday)).toBe(WEEK)
    expect(weekOf(sunday)).toBe(WEEK)
    expect(weekOf(monday - 1)).toBe(WEEK - 1)
    expect(weekEnd(WEEK)).toBe(sunday + 1000)
    expect(daysLeftInWeek(monday)).toBe(7)
    expect(daysLeftInWeek(sunday)).toBe(1)
  })

  it('gives every home port its turn, and news from another port', () => {
    const terms = START_PORTS.map((_, i) => raceTerms(WEEK + i))
    expect(new Set(terms.map(({ startPort }) => startPort)).size).toBe(START_PORTS.length)
    for (const { startPort, news } of terms) expect(news.portId).not.toBe(startPort)
  })
})

describe('a race', () => {
  it('starts alike for everyone but for the names', () => {
    const { captain: _a, ...one } = createRace(WEEK, 1, { captainName: 'Олена', shipName: 'Чайка' })
    const { captain: _b, ...other } = createRace(WEEK)
    expect(one).toEqual(other)
  })

  it('keeps prices the same whatever the captain did and however luck fell', () => {
    const start = createRace(WEEK)
    const idle = waitDays(start, 5)
    const busy = waitDays(
      run({ ...start, rngState: 12345 }, [{ kind: 'hire-sailors', quantity: 1 }]),
      5,
    )
    const { startPort } = raceTerms(WEEK)
    for (const portId of START_PORTS.filter((id) => id !== startPort))
      expect(busy.market[portId]).toEqual(idle.market[portId])
  })

  it('ends after its last day, and takes no more commands', () => {
    const start = createRace(WEEK)
    const last = waitDays(start, RACE_DAYS - 1)
    expect(last.regatta?.isOver).toBeUndefined()
    expect(raceDaysLeft(last.regatta!, last.day)).toBe(1)
    expect(shownDay(last, last.day)).toBe(RACE_DAYS)
    const over = waitDays(last, 1)
    expect(over.regatta?.isOver).toBe(true)
    expect(over.regatta?.wealth).toHaveLength(RACE_DAYS + 1)
    expect(raceStep(over, { kind: 'wait' })).toBeUndefined()
  })

  it('comes to the same state when sailed again from its list of commands', () => {
    const start = createRace(WEEK)
    const { startPort, news } = raceTerms(WEEK)
    const goodId = GOOD_IDS.find((id) => buyGoods(start, id, 5).ok)!
    const under = run(start, [
      { kind: 'fill-stores' },
      { kind: 'buy', goodId, quantity: 5 },
      { kind: 'steer', destination: { kind: 'port', portId: news.portId }, hour: 0 },
      { kind: 'sail' },
      { kind: 'anchor', hour: 0.4 },
      { kind: 'steer', destination: { kind: 'port', portId: startPort }, hour: 0.6 },
      { kind: 'sail' },
      { kind: 'steer', destination: { kind: 'port', portId: news.portId }, hour: 0.3 },
    ])
    const arrived = sailOn(under)
    expect(arrived.location).toEqual({ kind: 'port', portId: news.portId })
    const sold = run(arrived, [{ kind: 'sell', goodId, quantity: 5 }, { kind: 'wait' }])
    const again = replayRace(WEEK, sold.regatta!.journal)
    expect(again).toEqual(sold)
    expect(wealthOf(again!)).toBe(sold.regatta!.wealth.at(-1))
  })

  it('refuses a list with a command the rules do not allow', () => {
    expect(replayRace(WEEK, [{ kind: 'buy', goodId: 'grain', quantity: 100_000 }])).toBeUndefined()
    expect(replayRace(WEEK, [{ kind: 'sail' }])).toBeUndefined()
  })

  it('never lets time run back within a day', () => {
    const under = run(createRace(WEEK), [
      {
        kind: 'steer',
        destination: { kind: 'port', portId: raceTerms(WEEK).news.portId },
        hour: 0,
      },
      { kind: 'sail' },
      { kind: 'anchor', hour: 0.7 },
    ])
    const { startPort } = raceTerms(WEEK)
    const back = run(under, [
      { kind: 'steer', destination: { kind: 'port', portId: startPort }, hour: 0.1 },
    ])
    expect(back.regatta?.hour).toBe(0.7)
  })

  it('teaches the captain nothing and meets no pirates, wrecks or letters', () => {
    const start = createRace(WEEK)
    let state = run(start, [
      {
        kind: 'steer',
        destination: { kind: 'port', portId: raceTerms(WEEK).news.portId },
        hour: 0,
      },
    ])
    while (state.voyage) {
      state = run(state, [{ kind: 'sail' }])
      expect(state.encounter).toBeUndefined()
      expect(state.wrecks ?? []).toEqual(start.wrecks ?? [])
    }
    expect(state.career).toEqual(start.career)
    expect(state.deeds).toBeUndefined()
    expect(letterHere(state)).toBeUndefined()
  })

  it('remembers the best cargo and where it came from', () => {
    const start = createRace(WEEK)
    const { startPort, news } = raceTerms(WEEK)
    const goodId = GOOD_IDS.find((id) => buyGoods(start, id, 5).ok)!
    const arrived = sailOn(
      run(start, [
        { kind: 'buy', goodId, quantity: 5 },
        { kind: 'steer', destination: { kind: 'port', portId: news.portId }, hour: 0 },
      ]),
    )
    // Sold dear by hand, in two parts: only the bookkeeping is under test.
    const dear = (state: GameState, gold: number): GameState =>
      noteRaceAction(
        state,
        { ...state, player: { ...state.player, gold: state.player.gold + gold } },
        { kind: 'sell', goodId, quantity: 1 },
      )
    const cost = arrived.player.cargo[goodId].averageCost
    const sold = dear(dear(arrived, 500), 300)
    expect(sold.regatta?.best).toMatchObject({ goodId, from: startPort, to: news.portId })
    expect(sold.regatta?.best?.profit).toBeCloseTo(800 - 2 * cost)
  })
})

describe('the regatta book', () => {
  it('counts tries, ranks them, and keeps a race under way', () => {
    const storage = memory()
    expect(nextAttempt(readBook(storage, WEEK))).toBe(1)
    const under = waitDays(createRace(WEEK), 2)
    expect(saveRace(storage, under)).toBe(true)
    const book = readBook(storage, WEEK)
    expect(book.run).toEqual(under)
    expect(nextAttempt(book)).toBeUndefined()
    expect(triesLeft(book)).toBe(RACE_TRIES - 1)

    for (const [i, gold] of [1500, 4000, 2500].entries()) {
      saveRace(storage, finished(i + 1, gold))
      // Written twice, as the screen may do, it still counts once.
      saveRace(storage, finished(i + 1, gold))
    }
    const full = readBook(storage, WEEK)
    expect(full.run).toBeUndefined()
    expect(ranked(full.attempts).map(({ attempt }) => attempt)).toEqual([2, 3, 1])
    expect(nextAttempt(full)).toBeUndefined()
    expect(triesLeft(full)).toBe(0)
  })

  it('turns to a new week, keeping only the best score of the old one', () => {
    const storage = memory()
    saveRace(storage, finished(1, 3000))
    saveRace(storage, createRace(WEEK, 2))
    const book = readBook(storage, WEEK + 1)
    expect(book).toMatchObject({ week: WEEK + 1, attempts: [], past: [{ week: WEEK, score: 3000 }] })
    expect(book.run).toBeUndefined()
  })

  it('does not let a race of an old week wipe out the new one', () => {
    const storage = memory()
    saveRace(storage, finished(1, 3000, WEEK + 1))
    saveRace(storage, finished(1, 9000))
    expect(readBook(storage, WEEK + 1).attempts).toMatchObject([{ score: 3000 }])
  })

  it('gives back the try of a race begun under older rules', () => {
    const storage = memory()
    saveRace(storage, { ...createRace(WEEK), version: 1 as GameState['version'] })
    expect(nextAttempt(readBook(storage, WEEK))).toBe(1)
  })

  it('survives a spoiled book, and never touches the main save', () => {
    const storage = memory()
    storage.setItem(REGATTA_KEY, '{broken')
    expect(readBook(storage, WEEK).attempts).toEqual([])
    saveGame(storage, createGame(7))
    const before = storage.items.get(SAVE_KEY)
    expect(before).toBeDefined()
    saveRace(storage, finished(1, 3000))
    expect(storage.items.get(SAVE_KEY)).toBe(before)
  })
})

describe('the race on the map', () => {
  const noop = () => {}
  const game = waitDays(createRace(WEEK), 3)
  const best = { attempt: 1, score: 9000, wealth: [1000, 1200, 1400, 1789] }

  it('shows the days left, the wealth and the best try on the same day', () => {
    const view = { best, onLeave: noop, onFinish: noop }
    const text = renderToStaticMarkup(
      createElement(RacePlaque, { game, race: game.regatta!, view, onOpen: noop }),
    ).replace(/\s/g, ' ')
    expect(text).toContain('ще 57 днів')
    expect(text).toContain('1 789')
  })

  it('offers the way back and the early end', () => {
    const view = { best: undefined, onLeave: noop, onFinish: noop }
    const html = renderToStaticMarkup(
      createElement(RaceDialog, { game, race: game.regatta!, view, onClose: noop }),
    )
    expect(html).toContain('Вийти в гавань')
    expect(html).toContain('Закінчити зараз')
  })

  it('keeps the captions of two lines that end together apart', () => {
    const even = Array.from({ length: RACE_DAYS + 1 }, (_, day) => 1000 + day * 50)
    const html = renderToStaticMarkup(
      createElement(WealthChart, {
        wealth: even,
        label: 'ця',
        other: { wealth: even, label: 'друга' },
      }),
    )
    const heights = [...html.matchAll(/font-weight="700" y="([\d.]+)"/g)].map(([, y]) => Number(y))
    expect(heights).toHaveLength(2)
    expect(Math.abs(heights[0]! - heights[1]!)).toBeGreaterThanOrEqual(15)
  })
})
