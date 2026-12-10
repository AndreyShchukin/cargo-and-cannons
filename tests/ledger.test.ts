import { describe, expect, it } from 'vitest'
import { LEDGER_SIZE, record } from '../src/engine/ledger.ts'

describe('record', () => {
  it('skips sums that round to nothing', () => {
    expect(record([], 1, 'Продаж', 0.3)).toEqual([])
  })

  it('joins the same kind of money on the next day into one line', () => {
    const book = record(record([], 3, 'Платня', -12), 4, 'Платня', -12)
    expect(book).toEqual([{ fromDay: 3, toDay: 4, label: 'Платня', amount: -24 }])
  })

  it('starts a new line after a gap, a different label or an opposite sign', () => {
    let book = record([], 1, 'Платня', -5)
    book = record(book, 5, 'Платня', -5)
    book = record(book, 5, 'Продаж', 40)
    book = record(book, 5, 'Продаж', -10)
    expect(book.map((entry) => entry.amount)).toEqual([-5, -5, 40, -10])
  })

  it('keeps only the latest lines', () => {
    let book = record([], 0, 'a', 1)
    for (let day = 1; day < LEDGER_SIZE + 20; day++)
      book = record(book, day, day % 2 ? 'b' : 'a', 1)
    expect(book).toHaveLength(LEDGER_SIZE)
    expect(book.at(-1)?.toDay).toBe(LEDGER_SIZE + 19)
  })
})
