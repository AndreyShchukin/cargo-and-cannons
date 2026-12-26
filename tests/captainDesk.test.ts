import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Errand } from '../src/engine/errands.ts'
import type { LedgerEntry } from '../src/engine/ledger.ts'
import type { Passage } from '../src/engine/passengers.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { CaptainDesk } from '../src/ui/desk/CaptainDesk.tsx'
import {
  bookPage,
  bookTotals,
  coinColumns,
  errandPort,
  leanOf,
  LINES_ON_PAGE,
  sumsOf,
  type DeskSpot,
} from '../src/ui/desk/deskView.ts'

const line = (day: number, amount: number): LedgerEntry => ({
  fromDay: day,
  toDay: day,
  label: `Запис ${day}`,
  amount,
})

const LEDGER = Array.from({ length: 14 }, (_, index) =>
  line(index + 1, index % 2 === 0 ? 100 : -30),
)

const LETTER: Errand = {
  kind: 'dispatch',
  id: 'genoa-9',
  from: 'genoa',
  to: 'antwerp',
  reward: 420,
  dueDay: 30,
}
const SUPPLY: Errand = {
  kind: 'supply',
  id: 'lisbon-13',
  from: 'lisbon',
  goodId: 'cloth',
  quantity: 15,
  reward: 900,
  dueDay: 30,
}
const PARTY: Passage = { id: 'genoa-7-0', to: 'venice', count: 3, fare: 300, dueDay: 30 }

const withPromises = (day = 1): GameState => {
  const game = createGame(1)
  return {
    ...game,
    day,
    ledger: LEDGER,
    player: { ...game.player, errands: [LETTER, SUPPLY], passengers: [PARTY] },
  }
}

const show = (game: GameState, initialSpot: DeskSpot): string =>
  renderToStaticMarkup(createElement(CaptainDesk, { game, initialSpot, onGoTo: () => {} }))

describe('the account book', () => {
  it('opens at the newest lines and turns back to the oldest', () => {
    const first = bookPage(LEDGER, 'all', 0)
    expect(first.pages).toBe(3)
    expect(first.lines).toHaveLength(LINES_ON_PAGE)
    expect(first.lines[0]?.fromDay).toBe(14)
    expect(bookPage(LEDGER, 'all', 2).lines.at(-1)?.fromDay).toBe(1)
  })

  it('keeps to one side, and to a page there is', () => {
    const spent = bookPage(LEDGER, 'out', 9)
    expect(spent.lines.every(({ amount }) => amount < 0)).toBe(true)
    expect(spent.page).toBe(spent.pages - 1)
    expect(bookPage([], 'in', 3)).toEqual({ lines: [], page: 0, pages: 1 })
  })

  it('adds up both sides', () => {
    expect(bookTotals(LEDGER)).toEqual({ income: 700, spent: 210 })
  })
})

describe('the scales and the coins', () => {
  it('lean to where there is more money', () => {
    expect(leanOf(100, 0)).toBe(-1)
    expect(leanOf(50, 150)).toBeGreaterThan(0)
    expect(leanOf(0, 0)).toBe(0)
  })

  it('pile up with the sum, up to three columns', () => {
    const coins = (amount: number) => coinColumns(amount).reduce((sum, each) => sum + each, 0)
    expect(coins(0)).toBe(0)
    expect(coins(5000)).toBeGreaterThan(coins(50))
    expect(coinColumns(1e9)).toEqual([6, 6, 6])
  })
})

describe('the money', () => {
  it('names the towns whose clerks hold rent, and the debt', () => {
    const game = createGame(1)
    const sums = sumsOf({
      ...game,
      estate: {
        ...game.estate,
        holdings: { venice: { houses: 1, hasManor: false, till: 90 } },
      },
    })
    expect(sums.map(({ label }) => label)).toEqual(['Гаманець', 'Вклад у банку', 'Міські каси'])
    expect(sums.at(-1)?.note).toContain('Венеція 90')
  })
})

describe('the table', () => {
  it('has every paper and party on it', () => {
    const table = show(withPromises(), { kind: 'bag' })
    expect(table).toContain('Доручень 2 з 2')
    expect(table).toContain('Лист, до Антверпена')
    expect(table).toContain('Замовлення, Сукно, 15')
    expect(table).toContain('Венеція, пасажири')
  })

  it('reads a paper with its pay and its course', () => {
    const letter = show(withPromises(), { kind: 'errand', id: LETTER.id })
    expect(letter).toContain('запечатаний лист')
    expect(letter).toContain('420')
    expect(letter).toContain('Прокласти курс')
    expect(show(withPromises(), { kind: 'errand', id: SUPPLY.id })).toContain('У трюмі 0 з 15')
  })

  it('takes a late party’s fine off the fare', () => {
    const party = show(withPromises(32), { kind: 'party', id: PARTY.id })
    expect(party).toContain('запізнення 2 дні')
    expect(party).toContain('240')
  })

  it('falls back to the bag once the paper is gone', () => {
    expect(show(withPromises(), { kind: 'errand', id: 'gone' })).toContain('Сумка з дорученнями')
  })

  it('sends no one to a port for a pirate', () => {
    expect(errandPort(LETTER)).toBe('antwerp')
    expect(errandPort(SUPPLY)).toBe('lisbon')
    expect(
      errandPort({
        kind: 'hunt',
        id: 'x',
        from: 'genoa',
        target: 'sale-rover',
        reward: 1,
        dueDay: 9,
      }),
    ).toBeUndefined()
  })

  it('says so when the book is empty', () => {
    expect(show(createGame(1), { kind: 'book' })).toContain('Поки жодного запису')
  })
})
