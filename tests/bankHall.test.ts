import { describe, expect, it } from 'vitest'
import { MIN_DEPOSIT, MIN_LOAN } from '../src/data/bank.ts'
import { createBank, payoutOf, signDeposit, type Customer } from '../src/engine/bank.ts'
import { createPlayer } from '../src/engine/trade.ts'
import { createGame } from '../src/state/game.ts'
import { formatRate, rateReasons } from '../src/ui/bankText.ts'
import { blockerOf, returnedOf, type Blocking } from '../src/ui/bank/deskRules.ts'
import { spotNotes } from '../src/ui/bank/spotNotes.ts'

const ready: Blocking = {
  kind: 'deposit',
  amount: 1000,
  most: 5000,
  purse: 5000,
  limit: 3000,
  isShut: false,
  isFull: false,
}

describe('banker desk rules', () => {
  it('lets a fitting contract be sealed', () => {
    expect(blockerOf(ready)).toBeUndefined()
    expect(blockerOf({ ...ready, kind: 'loan', amount: 2000 })).toBeUndefined()
  })

  it('says why the seal cannot be pressed', () => {
    expect(blockerOf({ ...ready, isFull: true })).toMatch(/Більше договорів/)
    expect(blockerOf({ ...ready, isShut: true })).toMatch(/мораторій/)
    expect(blockerOf({ ...ready, amount: MIN_DEPOSIT - 1 })).toMatch(/Набери суму/)
    expect(blockerOf({ ...ready, amount: 6000 })).toMatch(/гаманці/)
    expect(blockerOf({ ...ready, kind: 'loan', limit: MIN_LOAN - 1 })).toMatch(/Майна замало/)
    expect(blockerOf({ ...ready, kind: 'loan', amount: 4000 })).toMatch(/найбільше/)
  })

  it('a moratorium does not stop a loan', () => {
    expect(blockerOf({ ...ready, kind: 'loan', isShut: true })).toBeUndefined()
  })

  it('shows the same payout the bank will pay on a deposit', () => {
    const customer: Customer = { standing: 0, level: 1, usurer: 0 }
    const signed = signDeposit(
      createBank(),
      { ...createPlayer(), gold: 5000 },
      customer,
      'genoa',
      1000,
      180,
      0,
    )
    if (!signed.ok) throw new Error(signed.error)
    const contract = signed.bank.contracts[0]
    if (contract?.kind !== 'deposit') throw new Error('no deposit')
    expect(returnedOf('deposit', 1000, contract.rate, 180)).toBe(payoutOf(contract))
  })

  it('a loan grows a little faster than simple interest', () => {
    expect(returnedOf('loan', 1000, 0.1, 365)).toBeGreaterThan(1100)
    expect(returnedOf('loan', 1000, 0.1, 365)).toBeLessThan(1110)
  })
})

describe('bank hall notes', () => {
  it('names a note for each place', () => {
    const game = createGame(5, { startPort: 'genoa' })
    const notes = spotNotes(game, 'genoa')
    expect(notes.board).toMatch(/вклад до .*% · позика від .*%/)
    expect(notes.chest).toMatch(/^0 з 3/)
    expect(notes.vault).toMatch(/0%/)
  })

  it('explains the rates on the board', () => {
    const customer: Customer = { standing: 0, level: 25, usurer: 2 }
    const reasons = rateReasons({ ...createBank(), lateUntil: 50 }, customer, 'genoa', 10)
    expect(reasons[0]).toMatch(/^сезон/)
    expect(reasons).toContain(`звання: −${formatRate(0.01)} на позику`)
    expect(reasons.some((reason) => reason.startsWith('«Лихвар» 2'))).toBe(true)
    expect(reasons.some((reason) => reason.startsWith('запізнення'))).toBe(true)
  })
})
