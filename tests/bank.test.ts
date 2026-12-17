import { describe, expect, it } from 'vitest'
import { GRACE_DAYS, LOAN_DAYS, MIN_LOAN } from '../src/data/bank.ts'
import { WORKSHOPS } from '../src/data/workshops.ts'
import {
  accrueInterest,
  borrow,
  createBank,
  drawable,
  isInDefault,
  loanDue,
  putIn,
  repay,
  takeOut,
  withdrawalFee,
  type Bank,
  type BankResult,
} from '../src/engine/bank.ts'
import { assetsWorth, collectDebt, loanLimit } from '../src/engine/debt.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { createPlayer, emptyCargo } from '../src/engine/trade.ts'
import { borrowHere, createGame, depositHere, passDay, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'

const ok = (result: BankResult) => {
  if (!result.ok) throw new Error(result.error)
  return result
}

const rich = { ...createPlayer(), gold: 5000 }

describe('deposit', () => {
  it('moves money from the purse to the account and back', () => {
    const put = ok(putIn(createBank(), rich, 'genoa', 1000))
    expect(put.player.gold).toBe(4000)
    expect(put.bank.deposit).toBe(1000)
    const back = ok(takeOut(put.bank, put.player, 'genoa', 1000))
    expect(back.player.gold).toBe(5000)
    expect(back.bank.deposit).toBe(0)
  })

  it('charges a bill of exchange in another town', () => {
    const put = ok(putIn(createBank(), rich, 'genoa', 1000))
    const back = ok(takeOut(put.bank, put.player, 'antwerp', 1000))
    expect(back.player.gold).toBe(4990)
  })

  it('keeps the overseas fee after a one-ducat local deposit, including after reload', () => {
    const original = ok(putIn(createBank(), rich, 'lisbon', 900))
    const mixed = ok(putIn(original.bank, original.player, 'havana', 1))
    const bank = JSON.parse(JSON.stringify(mixed.bank)) as Bank
    expect(withdrawalFee(bank, 'havana', 901)).toBe(27)
    expect(withdrawalFee(bank, 'havana', 1)).toBe(0)
    const all = ok(takeOut(bank, mixed.player, 'havana', 901))
    expect(all.player.gold).toBe(rich.gold - 27)
    expect(all.bank).toEqual(createBank())
  })

  it('draws local, regional and overseas deposits in order without moving the remainder', () => {
    const overseas = ok(putIn(createBank(), rich, 'goa', 1000))
    const regional = ok(putIn(overseas.bank, overseas.player, 'genoa', 500))
    const local = ok(putIn(regional.bank, regional.player, 'lisbon', 200))
    expect(withdrawalFee(local.bank, 'lisbon', 800)).toBe(8)
    const part = ok(takeOut(local.bank, local.player, 'lisbon', 800))
    expect(part.player.gold).toBe(local.player.gold + 792)
    expect(part.bank).toEqual({ deposit: 900, depositPort: 'goa' })
    expect(withdrawalFee(part.bank, 'goa', 900)).toBe(0)
    expect(withdrawalFee(local.bank, 'lisbon', 800)).toBe(8)
  })

  it('keeps mixed balances proportional as interest accrues', () => {
    const mixed = ok(putIn({ deposit: 900, depositPort: 'lisbon' }, rich, 'havana', 900))
    let bank = mixed.bank
    for (let day = 1; day <= 365; day++) bank = accrueInterest(bank, day)
    expect(withdrawalFee(bank, 'lisbon', 950)).toBe(0)
    expect(withdrawalFee(bank, 'havana', 950)).toBe(0)
    expect(withdrawalFee(bank, 'havana', drawable(bank))).toBe(29)
  })

  it('grows about 6% in a year at sea', () => {
    let bank: Bank = { deposit: 1000 }
    for (let day = 1; day <= 365; day++) bank = accrueInterest(bank, day)
    expect(drawable(bank)).toBeGreaterThanOrEqual(1060)
    expect(drawable(bank)).toBeLessThanOrEqual(1062)
  })

  it('refuses more than there is', () => {
    expect(putIn(createBank(), rich, 'genoa', 6000)).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
    expect(takeOut(createBank(), rich, 'genoa', 1)).toEqual({
      ok: false,
      error: 'not-enough-deposit',
    })
    expect(putIn(createBank(), rich, 'genoa', 1.5)).toEqual({ ok: false, error: 'invalid-amount' })
  })
})

describe('loan', () => {
  it('lends up to the limit for 90 days and grows 1% a month', () => {
    const lent = ok(borrow(createBank(), rich, 1000, 1500, 10))
    expect(lent.player.gold).toBe(6000)
    expect(lent.bank.loan).toEqual({ owed: 1000, dueDay: 10 + LOAN_DAYS })
    let bank = lent.bank
    for (let day = 11; day <= 40; day++) bank = accrueInterest(bank, day)
    expect(loanDue(bank)).toBe(1011)
  })

  it('grows faster once late', () => {
    let bank: Bank = { deposit: 0, loan: { owed: 1000, dueDay: 0 } }
    for (let day = 1; day <= 30; day++) bank = accrueInterest(bank, day)
    expect(loanDue(bank)).toBeGreaterThan(1029)
  })

  it('refuses a second loan, too much, or too little', () => {
    const lent = ok(borrow(createBank(), rich, 500, 1000, 1)).bank
    expect(borrow(lent, rich, 200, 1000, 1)).toEqual({ ok: false, error: 'loan-open' })
    expect(borrow(createBank(), rich, 2000, 1000, 1)).toEqual({ ok: false, error: 'over-limit' })
    expect(borrow(createBank(), rich, MIN_LOAN - 1, 1000, 1)).toEqual({
      ok: false,
      error: 'too-small',
    })
  })

  it('is paid back in parts and then closed', () => {
    const bank: Bank = { deposit: 0, loan: { owed: 1000, dueDay: 90 } }
    const part = ok(repay(bank, rich, 400))
    expect(loanDue(part.bank)).toBe(600)
    const rest = ok(repay(part.bank, part.player, 10_000))
    expect(rest.bank.loan).toBeUndefined()
    expect(rest.player.gold).toBe(4000)
  })

  it('comes to collection only after the grace days', () => {
    const bank: Bank = { deposit: 0, loan: { owed: 100, dueDay: 90 } }
    expect(isInDefault(bank, 90 + GRACE_DAYS)).toBe(false)
    expect(isInDefault(bank, 91 + GRACE_DAYS)).toBe(true)
  })
})

describe('debt collection', () => {
  const holdings = () => {
    const warehouse = { ...emptyCargo(), brandy: { quantity: 100, averageCost: 30 } }
    return {
      bank: { deposit: 200, loan: { owed: 1500, dueDay: 0 } } as Bank,
      player: { ...createPlayer(), gold: 300 },
      estate: { workshops: ['distillery'] as const, warehouses: { gdansk: warehouse } },
      ship: { ...createShip('caravel'), cannons: 4 },
    }
  }

  it('lends half of what the player owns', () => {
    const h = holdings()
    expect(loanLimit({ ...h, bank: { deposit: 200 } })).toBe(
      Math.floor(assetsWorth({ ...h, bank: { deposit: 200 } }) / 2),
    )
    expect(loanLimit(h)).toBe(0)
  })

  it('takes the deposit, the purse, then goods, and stops when paid', () => {
    const { holdings: after, seizure } = collectDebt(holdings())
    expect(seizure.deposit).toBe(200)
    expect(seizure.purse).toBe(300)
    // 1000 left at 22.5 a barrel of brandy: 45 barrels, a little change.
    expect(seizure.goods).toEqual([{ from: 'gdansk', goodId: 'brandy', quantity: 45 }])
    expect(after.estate.warehouses.gdansk?.brandy.quantity).toBe(55)
    expect(seizure.workshops).toEqual([])
    expect(seizure.ship).toBeUndefined()
    expect(after.bank.loan).toBeUndefined()
    expect(after.player.gold).toBe(Math.round(45 * 22.5 - 1000))
  })

  it('sells the workshop and then the ship, never leaving the player shipless', () => {
    const h = holdings()
    const big = { ...h, bank: { deposit: 0, loan: { owed: 20_000, dueDay: 0 } } }
    const { holdings: after, seizure } = collectDebt(big)
    expect(seizure.workshops).toEqual(['distillery'])
    expect(seizure.ship?.type).toBe('caravel')
    expect(after.ship).toEqual(createShip())
    expect(after.player.holdCapacity).toBe(100)
    expect(after.estate.workshops).toEqual([])
    expect(seizure.forgiven).toBeGreaterThan(0)
    expect(seizure.debt).toBe(20_000)
    expect(WORKSHOPS.distillery.price).toBeGreaterThan(0)
  })
})

describe('bank in the game', () => {
  const inGenoa = (): GameState => ({
    ...createGame(5, { startPort: 'genoa' }),
    quietUntil: 1e9,
  })

  it('works only in ports with a bank', () => {
    const madeira = createGame(5, { startPort: 'madeira' })
    expect(depositHere(madeira, 100)).toEqual({ ok: false, error: 'no-bank' })
    const put = depositHere(inGenoa(), 100)
    expect(put.ok && put.state.bank.deposit).toBe(100)
  })

  it('collects a long-overdue loan when the player waits in port', () => {
    const lent = borrowHere(inGenoa(), 200)
    if (!lent.ok) throw new Error(lent.error)
    let state = lent.state
    let seizedDay: number | undefined
    for (let i = 0; i < LOAN_DAYS + GRACE_DAYS + 2 && seizedDay === undefined; i++) {
      const day = passDay(state)
      state = day.state
      if (day.seized) seizedDay = state.day
    }
    expect(seizedDay).toBe(1 + LOAN_DAYS + GRACE_DAYS + 1)
    expect(state.bank.loan).toBeUndefined()
  })

  it('opens old saves with an empty account', () => {
    const { bank: _none, ...old } = createGame(1)
    const data = new Map([[SAVE_KEY, JSON.stringify({ ...old, version: 13 })]])
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: () => undefined,
      removeItem: () => undefined,
    }
    expect(loadGame(storage)?.bank).toEqual({ deposit: 0 })
  })
})
