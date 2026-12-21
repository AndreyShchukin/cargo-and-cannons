import { describe, expect, it } from 'vitest'
import {
  EARLY_REPAY_FEE,
  GRACE_DAYS,
  LATE_LOAN_MARKUP,
  MIN_LOAN,
  SEASON_DAYS,
} from '../src/data/bank.ts'
import { WORKSHOPS } from '../src/data/workshops.ts'
import {
  advanceBank,
  contractsAllowed,
  createBank,
  offeredRate,
  payoutOf,
  seasonRates,
  signDeposit,
  signLoan,
  type Customer,
  type LoanContract,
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
import {
  borrowHere,
  createGame,
  depositHere,
  hearRumour,
  passDay,
  signDepositHere,
  type GameState,
} from '../src/state/game.ts'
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
    expect(part.bank).toEqual({ ...createBank(), deposit: 900, depositPort: 'goa' })
    expect(withdrawalFee(part.bank, 'goa', 900)).toBe(0)
    expect(withdrawalFee(local.bank, 'lisbon', 800)).toBe(8)
  })

  it('earns nothing in safekeeping', () => {
    let bank: Bank = { ...createBank(), deposit: 1000, depositPort: 'genoa' }
    for (let day = 1; day <= 365; day++) bank = advanceBank(bank, day).bank
    expect(drawable(bank)).toBe(1000)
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

const plain: Customer = { standing: 0, level: 1, usurer: 0 }

const run = (bank: Bank, from: number, to: number) => {
  let next = bank
  const days = []
  for (let day = from; day <= to; day++) {
    const today = advanceBank(next, day)
    next = today.bank
    days.push({ day, ...today })
  }
  return { bank: next, days }
}

/** A bank and season with no moratorium, so payouts come on time. */
const quietSeason = (port: 'amsterdam' | 'genoa', from: number): number => {
  let day = from
  while (seasonRates(port, day).isMoratorium) day += SEASON_DAYS
  return day
}

describe('rates', () => {
  it('differ between banks and seasons, within the planned bounds', () => {
    const seen = new Set<string>()
    for (const port of ['lisbon', 'amsterdam', 'genoa', 'goa'] as const)
      for (let season = 0; season < 8; season++) {
        const rates = seasonRates(port, season * SEASON_DAYS)
        expect(rates.deposit).toBeGreaterThanOrEqual(0.025)
        expect(rates.deposit).toBeLessThanOrEqual(0.1)
        expect(rates.loan).toBeGreaterThanOrEqual(0.08)
        expect(rates.loan).toBeLessThanOrEqual(0.24)
        seen.add(rates.deposit.toFixed(4))
      }
    expect(seen.size).toBeGreaterThan(20)
    expect(seasonRates('genoa', 5).loan).toBeLessThan(seasonRates('goa', 5).loan)
  })

  it('are personal: friends, usurers and titles do better, late payers worse', () => {
    const at = (customer: Customer, kind: 'deposit' | 'loan', bank = createBank()) =>
      offeredRate(bank, customer, kind, 'lisbon', kind === 'deposit' ? 180 : 120, 10)
    expect(at({ ...plain, standing: 50 }, 'loan')).toBeLessThan(at(plain, 'loan'))
    expect(at({ ...plain, standing: -50 }, 'loan')).toBeGreaterThan(at(plain, 'loan'))
    expect(at({ ...plain, level: 30 }, 'loan')).toBeLessThan(at(plain, 'loan'))
    expect(at({ ...plain, usurer: 3 }, 'deposit')).toBeCloseTo(at(plain, 'deposit') * 2)
    const late = { ...createBank(), lateUntil: 100 }
    expect(at(plain, 'loan', late)).toBeCloseTo(at(plain, 'loan') + LATE_LOAN_MARKUP)
  })

  it('pay more for a longer deposit', () => {
    const rate = (days: number) => offeredRate(createBank(), plain, 'deposit', 'lisbon', days, 0)
    expect(rate(365)).toBeGreaterThan(rate(180))
    expect(rate(180)).toBeGreaterThan(rate(90))
  })
})

describe('deposit contract', () => {
  it('locks the money and pays it out with interest into safekeeping at its bank', () => {
    const start = quietSeason('amsterdam', 0)
    // Signed so it ends in a season without a moratorium too.
    const signed = ok(signDeposit(createBank(), rich, plain, 'amsterdam', 1000, 90, start))
    expect(signed.player.gold).toBe(4000)
    expect(drawable(signed.bank)).toBe(0)
    const [contract] = signed.bank.contracts
    if (contract?.kind !== 'deposit') throw new Error('no contract')
    const paid = payoutOf(contract)
    expect(paid).toBe(Math.round(1000 * (1 + (contract.rate * 90) / 365)))
    const end = contract.ends
    const before = run(signed.bank, start + 1, end - 1)
    expect(before.bank.contracts).toHaveLength(1)
    const after = run(before.bank, end, end + 200)
    expect(after.bank.contracts).toHaveLength(0)
    expect(drawable(after.bank)).toBe(paid)
    expect(after.bank.depositPort).toBe('amsterdam')
  })

  it('holds a matured deposit through a moratorium until the next season', () => {
    let day = 0
    while (!seasonRates('havana', day).isMoratorium) day += SEASON_DAYS
    const bank: Bank = {
      ...createBank(),
      nextId: 2,
      contracts: [
        {
          id: 1,
          kind: 'deposit',
          port: 'havana',
          principal: 500,
          rate: 0.1,
          signed: day - 90,
          ends: day,
        },
      ],
    }
    const today = advanceBank(bank, day)
    expect(today.held).toHaveLength(1)
    expect(today.bank.contracts).toHaveLength(1)
    const later = run(today.bank, day + 1, day + SEASON_DAYS)
    expect(later.bank.contracts).toHaveLength(0)
    expect(later.days.find((each) => each.matured.length > 0)?.matured[0]?.isLate).toBe(true)
    expect(signDeposit(createBank(), rich, plain, 'havana', 500, 90, day)).toEqual({
      ok: false,
      error: 'moratorium',
    })
  })

  it('refuses too little, an unknown term, or too many contracts', () => {
    expect(signDeposit(createBank(), rich, plain, 'genoa', 50, 90, 0)).toEqual({
      ok: false,
      error: 'too-small',
    })
    expect(signDeposit(createBank(), rich, plain, 'genoa', 500, 100, 0)).toEqual({
      ok: false,
      error: 'bad-term',
    })
    let bank = createBank()
    let player = rich
    const day = quietSeason('amsterdam', 0)
    for (let i = 0; i < contractsAllowed(1); i++) {
      const next = ok(signDeposit(bank, player, plain, 'amsterdam', 100, 90, day))
      bank = next.bank
      player = next.player
    }
    expect(signDeposit(bank, player, plain, 'amsterdam', 100, 90, day)).toEqual({
      ok: false,
      error: 'too-many',
    })
    expect(contractsAllowed(40)).toBe(contractsAllowed(1) + 2)
  })
})

const loanOf = (bank: Bank): LoanContract => {
  const loan = bank.contracts.find((contract) => contract.kind === 'loan')
  if (loan?.kind !== 'loan') throw new Error('no loan')
  return loan
}

describe('loan contract', () => {
  it('lends up to the limit and grows at its own rate', () => {
    const lent = ok(signLoan(createBank(), rich, plain, 'genoa', 1000, 60, 10, 1500))
    expect(lent.player.gold).toBe(6000)
    const loan = loanOf(lent.bank)
    expect(loan.ends).toBe(70)
    const grown = run(lent.bank, 11, 40).bank
    expect(loanDue(grown)).toBe(Math.ceil(1000 * (1 + loan.rate / 365) ** 30))
  })

  it('grows faster once late, and every bank remembers', () => {
    const lent = ok(signLoan(createBank(), rich, plain, 'genoa', 1000, 60, 0, 1500)).bank
    const { bank, days } = run(lent, 1, 90)
    expect(days.find((each) => each.overdue.length > 0)?.day).toBe(61)
    expect(bank.lateUntil).toBeGreaterThan(200)
    const onTime = Math.ceil(1000 * (1 + loanOf(lent).rate / 365) ** 90)
    expect(loanDue(bank)).toBeGreaterThan(onTime + 15)
  })

  it('refuses too much or too little, and lets several loans add up to the limit', () => {
    expect(signLoan(createBank(), rich, plain, 'genoa', 2000, 60, 1, 1000)).toEqual({
      ok: false,
      error: 'over-limit',
    })
    expect(signLoan(createBank(), rich, plain, 'genoa', MIN_LOAN - 1, 60, 1, 1000)).toEqual({
      ok: false,
      error: 'too-small',
    })
    const first = ok(signLoan(createBank(), rich, plain, 'genoa', 500, 60, 1, 1000))
    const second = ok(signLoan(first.bank, first.player, plain, 'lisbon', 300, 120, 1, 500))
    expect(loanDue(second.bank)).toBe(800)
  })

  it('is paid back in parts, early with a small fee, and then closed', () => {
    const lent = ok(signLoan(createBank(), rich, plain, 'genoa', 1000, 60, 0, 2000))
    const id = loanOf(lent.bank).id
    const part = ok(repay(lent.bank, rich, id, 400, 10))
    expect(part.player.gold).toBe(rich.gold - 400 - Math.ceil(400 * EARLY_REPAY_FEE))
    expect(loanDue(part.bank)).toBe(600)
    const late = ok(repay(part.bank, part.player, id, 10_000, 60))
    expect(late.bank.contracts).toHaveLength(0)
    expect(late.player.gold).toBe(part.player.gold - 600)
    expect(repay(late.bank, rich, id, 10, 60)).toEqual({ ok: false, error: 'no-loan' })
  })

  it('comes to collection only after the grace days', () => {
    const bank = ok(signLoan(createBank(), rich, plain, 'genoa', 100, 60, 30, 1000)).bank
    expect(isInDefault(bank, 90 + GRACE_DAYS)).toBe(false)
    expect(isInDefault(bank, 91 + GRACE_DAYS)).toBe(true)
  })
})

const overdueLoan = (owed: number): LoanContract => ({
  id: 7,
  kind: 'loan',
  port: 'genoa',
  principal: owed,
  rate: 0.1,
  signed: -60,
  ends: 0,
  owed,
})

describe('debt collection', () => {
  const collectDay = GRACE_DAYS + 1
  const holdings = (owed = 1500) => {
    const warehouse = { ...emptyCargo(), brandy: { quantity: 100, averageCost: 30 } }
    return {
      bank: { ...createBank(), deposit: 200, contracts: [overdueLoan(owed)] } as Bank,
      player: { ...createPlayer(), gold: 300 },
      estate: { workshops: ['distillery'] as const, warehouses: { gdansk: warehouse } },
      ship: { ...createShip('caravel'), cannons: 4 },
    }
  }

  it('lends half of what the player owns, less what is owed already', () => {
    const h = holdings()
    const free = { ...h, bank: { ...createBank(), deposit: 200 } }
    expect(loanLimit(free)).toBe(Math.floor(assetsWorth(free) / 2))
    expect(loanLimit(h)).toBe(Math.max(0, Math.floor(assetsWorth(h) / 2) - 1500))
  })

  it('counts money locked in deposit contracts as owned', () => {
    const h = holdings()
    const locked = {
      ...h,
      bank: {
        ...createBank(),
        contracts: [
          {
            id: 1,
            kind: 'deposit' as const,
            port: 'genoa' as const,
            principal: 1000,
            rate: 0.05,
            signed: 0,
            ends: 90,
          },
        ],
      },
    }
    expect(assetsWorth(locked)).toBe(assetsWorth({ ...h, bank: createBank() }) + 1000)
  })

  it('takes safekeeping, the purse, then goods, and stops when paid', () => {
    const { holdings: after, seizure } = collectDebt(holdings(), collectDay)
    expect(seizure.deposit).toBe(200)
    expect(seizure.purse).toBe(300)
    // 1000 left at 22.5 a barrel of brandy: 45 barrels, a little change.
    expect(seizure.goods).toEqual([{ from: 'gdansk', goodId: 'brandy', quantity: 45 }])
    expect(after.estate.warehouses.gdansk?.brandy.quantity).toBe(55)
    expect(seizure.workshops).toEqual([])
    expect(seizure.ship).toBeUndefined()
    expect(after.bank.contracts).toEqual([])
    expect(after.player.gold).toBe(Math.round(45 * 22.5 - 1000))
  })

  it('breaks deposit contracts before touching the purse', () => {
    const h = holdings(800)
    const locked = {
      ...h,
      bank: {
        ...h.bank,
        contracts: [
          ...h.bank.contracts,
          {
            id: 2,
            kind: 'deposit' as const,
            port: 'genoa' as const,
            principal: 1000,
            rate: 0.05,
            signed: 0,
            ends: 300,
          },
        ],
      },
    }
    const { holdings: after, seizure } = collectDebt(locked, collectDay)
    expect(seizure.contracts).toBe(1000)
    expect(seizure.purse).toBe(0)
    expect(after.bank.contracts).toEqual([])
    expect(after.player.gold).toBe(300 + 1000 - 600)
  })

  it('sells the workshop and then the ship, never leaving the player shipless', () => {
    const { holdings: after, seizure } = collectDebt(
      { ...holdings(20_000), bank: { ...createBank(), contracts: [overdueLoan(20_000)] } },
      collectDay,
    )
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
    expect(put.ok && put.state.bank.seen.genoa).toBe(put.ok && put.state.day)
  })

  it('signs a deposit contract here at the rate on the board', () => {
    const signed = signDepositHere(inGenoa(), 200, 180)
    if (!signed.ok) {
      expect(signed.error).toBe('moratorium')
      return
    }
    expect(signed.state.bank.contracts[0]?.ends).toBe(signed.state.day + 180)
  })

  it('collects a long-overdue loan when the player waits in port', () => {
    const lent = borrowHere(inGenoa(), 200, 60)
    if (!lent.ok) throw new Error(lent.error)
    let state = lent.state
    let seizedDay: number | undefined
    for (let i = 0; i < 60 + GRACE_DAYS + 2 && seizedDay === undefined; i++) {
      const day = passDay(state)
      state = day.state
      if (day.seized) seizedDay = state.day
    }
    expect(seizedDay).toBe(1 + 60 + GRACE_DAYS + 1)
    expect(state.bank.contracts).toEqual([])
  })

  it('hears a money town’s rates from its sailors in the tavern', () => {
    const state = { ...inGenoa(), player: { ...inGenoa().player, gold: 1000 } }
    for (let day = state.day; day < state.day + 30; day++) {
      const today = { ...state, day }
      const port = ['lisbon', 'seville', 'venice', 'antwerp'].find((each) => {
        const heard = hearRumour(today, each as 'lisbon')
        return heard.ok
      })
      if (!port) continue
      const heard = hearRumour(today, port as 'lisbon')
      expect(heard.ok && heard.state.bank.seen[port as 'lisbon']).toBe(day)
      return
    }
  })

  it('opens old saves with an empty account', () => {
    const { bank: _none, ...old } = createGame(1)
    const data = new Map([[SAVE_KEY, JSON.stringify({ ...old, version: 13 })]])
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: () => undefined,
      removeItem: () => undefined,
    }
    expect(loadGame(storage)?.bank).toEqual(createBank())
  })

  it('turns an old open loan into a loan contract and keeps the deposit in safekeeping', () => {
    const { bank: _bank, ...game } = createGame(1, { startPort: 'genoa' })
    const old = {
      ...game,
      day: 40,
      bank: { deposit: 750, depositPort: 'genoa', loan: { owed: 1234.5, dueDay: 100 } },
    }
    const data = new Map([[SAVE_KEY, JSON.stringify({ ...old, version: 34 })]])
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: () => undefined,
      removeItem: () => undefined,
    }
    const bank = loadGame(storage)?.bank
    expect(bank?.deposit).toBe(750)
    expect(bank?.contracts).toEqual([
      {
        id: 1,
        kind: 'loan',
        port: 'genoa',
        principal: 1235,
        rate: 0.12,
        signed: 10,
        ends: 100,
        owed: 1234.5,
      },
    ])
    expect(bank?.nextId).toBe(2)
  })
})
