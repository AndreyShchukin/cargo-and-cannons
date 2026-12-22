import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import { PORT_IDS, pricingAt, type PortId } from '../data/ports.ts'
import { MANORS, manorYield } from '../data/realEstate.ts'
import {
  STEWARD_ADVANCE_DAYS,
  STEWARD_BANK_FEE,
  STEWARD_CHANCE,
  STEWARD_COMMISSION,
  STEWARD_DAILY_LIMIT,
  STEWARD_HEAP_DAYS,
  STEWARD_SELL_LIMIT,
  STEWARD_NAMES,
  STEWARDS,
  type StewardSkill,
} from '../data/stewards.ts'
import { workshopGoods, workshopsIn } from '../data/workshops.ts'
import type { Bank } from './bank.ts'
import { setStock, type MarketState } from './market.ts'
import { ownedWorkshop, ownsWorkshop, warehouseCapacityIn, type Estate } from './production.ts'
import { holdingIn } from './realEstate.ts'
import { createRng } from './rng.ts'
import {
  addToLot,
  quoteBuy,
  quoteSell,
  removeFromLot,
  totalUnits,
  type Cargo,
  type Player,
} from './trade.ts'

/** What a steward does with one good: keep it stocked, or sell what is over. */
export type StandingOrder = {
  mode: 'buy' | 'sell'
  /** Buy: the most he pays for a unit. Sell: the least he takes. */
  price: number
  /** Buy: units to keep in the warehouse. Sell: units never sold. */
  keep: number
}

export type Deal = { goodId: GoodId; units: number; ducats: number }

/** What a steward did on his last working day, for the player's report. */
export type StewardReport = {
  day: number
  bought: Deal[]
  sold: Deal[]
  /** Ducats sent to the player's bank account after the fee. */
  sent: number
  wage: number
}

export type Steward = {
  name: string
  skill: StewardSkill
  orders: Partial<Record<GoodId, StandingOrder>>
  /** Whether rent and takings go to the bank, or wait in the town's till. */
  toBank: boolean
  last?: StewardReport
}

export type Stewards = Partial<Record<PortId, Steward>>

export type StewardCandidate = { name: string; skill: StewardSkill }

export type StewardError = 'nobody-here' | 'already-hired' | 'nothing-to-manage' | 'not-enough-gold'

export type StewardResult =
  | { ok: true; estate: Estate; player: Player }
  | { ok: false; error: StewardError }

export const stewardIn = (estate: Estate, portId: PortId): Steward | undefined =>
  estate.stewards?.[portId]

const withSteward = (estate: Estate, portId: PortId, steward: Steward | undefined): Estate => {
  const stewards = { ...estate.stewards }
  if (steward) stewards[portId] = steward
  else delete stewards[portId]
  return { ...estate, stewards }
}

/** The steward looking for a post in this tavern today, if any. */
export const stewardInTavern = (portId: PortId, day: number): StewardCandidate | undefined => {
  const random = createRng(day * 7919 + PORT_IDS.indexOf(portId) * 104_729 + 911)
  if (random() >= STEWARD_CHANCE) return undefined
  const roll = random()
  const skill: StewardSkill = roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3
  const names: readonly string[] = STEWARD_NAMES[portId]
  const name = names[Math.floor(random() * names.length)] ?? names[0] ?? 'Писар'
  return { name, skill }
}

export const stewardAdvance = (skill: StewardSkill): number =>
  STEWARDS[skill].wage * STEWARD_ADVANCE_DAYS

/** A steward needs something to look after: a warehouse or a house in town. */
export const hasSomethingToManage = (estate: Estate, portId: PortId): boolean =>
  estate.warehouses[portId] !== undefined || holdingIn(estate, portId).houses > 0

/** Price of the next unit bought here now, rounded for an order form. */
export const unitBuyPrice = (market: MarketState, portId: PortId, goodId: GoodId): number =>
  quoteBuy(market, portId, goodId, 1)

/** Price the next unit sold here fetches now. */
export const unitSellPrice = (market: MarketState, portId: PortId, goodId: GoodId): number =>
  quoteSell(market, portId, goodId, 1)

/** Goods worth an order here: the workshops' input and output, the manor's harvest, what is stored. */
export const goodsToManage = (estate: Estate, portId: PortId): GoodId[] => {
  const owned = workshopsIn(portId).filter((workshop) => ownsWorkshop(estate, workshop.id))
  const manor = holdingIn(estate, portId).hasManor ? [MANORS[portId].good] : []
  const warehouse = estate.warehouses[portId]
  const stored = warehouse ? GOOD_IDS.filter((goodId) => warehouse[goodId].quantity > 0) : []
  return [...new Set([...owned.flatMap(workshopGoods), ...manor, ...stored])]
}

/** Share of a crafted good's base price a steward accepts when selling it by default. */
const SELL_FLOOR_SHARE = 0.6

/**
 * Share of the break-even input price a steward pays at most by default. His
 * commission and skim take over a quarter of each sale, so paying more would
 * work the shop at a loss.
 */
const BUY_MARGIN_SHARE = 0.6

/** Orders a new steward starts with: feed the workshops, sell what they and the land make. */
export const defaultOrders = (
  estate: Estate,
  market: MarketState,
  portId: PortId,
): Steward['orders'] => {
  const orders: Steward['orders'] = {}
  const capacity = warehouseCapacityIn(estate, portId)
  const owned = workshopsIn(portId).filter((workshop) => ownsWorkshop(estate, workshop.id))
  for (const base of owned) {
    const workshop = ownedWorkshop(estate, base.id)
    // A steward sells his workshop's output as long as it fetches a fair share of its worth.
    orders[workshop.output] = {
      mode: 'sell',
      price: Math.round(GOODS[workshop.output].basePrice * SELL_FLOOR_SHARE),
      keep: 0,
    }
  }
  const harvest = holdingIn(estate, portId).hasManor ? MANORS[portId].good : undefined
  for (const base of owned) {
    const workshop = ownedWorkshop(estate, base.id)
    // He pays for the inputs up to what still leaves the workshop a margin at
    // that floor, and shares both the money and the room between them.
    const usualPrice = (goodId: GoodId) =>
      GOODS[goodId].basePrice * pricingAt(portId, goodId).markup
    const usualCost = workshop.inputs.reduce((sum, i) => sum + usualPrice(i.goodId) * i.perOutput, 0)
    const units = workshop.inputs.reduce((sum, i) => sum + i.perOutput, 0)
    const breakEven = GOODS[workshop.output].basePrice * SELL_FLOOR_SHARE
    for (const { goodId, perOutput } of workshop.inputs) {
      const price = breakEven * (usualPrice(goodId) / usualCost)
      const tenDays = Math.ceil(workshop.outputPerDay * perOutput * 10)
      const room = Math.ceil(Math.floor(capacity / 2) * (perOutput / units))
      orders[goodId] = {
        mode: 'buy',
        price: Math.max(1, Math.floor(price * BUY_MARGIN_SHARE)),
        keep: Math.min(room, tenDays),
      }
    }
  }
  if (harvest && !owned.some((w) => w.inputs.some((input) => input.goodId === harvest))) {
    orders[harvest] = { mode: 'sell', price: unitSellPrice(market, portId, harvest), keep: 0 }
  }
  return orders
}

type HireOrder = {
  estate: Estate
  player: Player
  market: MarketState
  portId: PortId
  day: number
}

/** Hires today's steward in this tavern to run the player's holdings in this town. */
export const hireSteward = ({ estate, player, market, portId, day }: HireOrder): StewardResult => {
  const candidate = stewardInTavern(portId, day)
  if (!candidate) return { ok: false, error: 'nobody-here' }
  if (stewardIn(estate, portId)) return { ok: false, error: 'already-hired' }
  if (!hasSomethingToManage(estate, portId)) return { ok: false, error: 'nothing-to-manage' }
  const advance = stewardAdvance(candidate.skill)
  if (advance > player.gold) return { ok: false, error: 'not-enough-gold' }
  const steward: Steward = {
    ...candidate,
    orders: defaultOrders(estate, market, portId),
    toBank: true,
  }
  return {
    ok: true,
    estate: withSteward(estate, portId, steward),
    player: { ...player, gold: player.gold - advance },
  }
}

export const dismissSteward = (estate: Estate, portId: PortId): Estate =>
  withSteward(estate, portId, undefined)

/** Changes or removes the steward's order for one good. */
export const setStandingOrder = (
  estate: Estate,
  portId: PortId,
  goodId: GoodId,
  order: StandingOrder | undefined,
): Estate => {
  const steward = stewardIn(estate, portId)
  if (!steward) return estate
  const orders = { ...steward.orders }
  if (order) {
    orders[goodId] = {
      mode: order.mode,
      price: Math.max(1, Math.round(order.price)),
      keep: Math.max(0, Math.round(order.keep)),
    }
  } else delete orders[goodId]
  return withSteward(estate, portId, { ...steward, orders })
}

export const setSendToBank = (estate: Estate, portId: PortId, toBank: boolean): Estate => {
  const steward = stewardIn(estate, portId)
  return steward ? withSteward(estate, portId, { ...steward, toBank }) : estate
}

/**
 * Most units of a good a steward sells here in a day. Buyers trust a clerk
 * with no more than STEWARD_SELL_LIMIT, but he always keeps up with what his
 * own workshops and land make in a day, so goods never pile up over the
 * stock he was told to keep while the price holds.
 */
export const stewardSellLimit = (
  estate: Estate,
  portId: PortId,
  goodId: GoodId,
  craftBonus = 0,
): number => {
  const crafted = workshopsIn(portId)
    .filter((base) => ownsWorkshop(estate, base.id))
    .map((base) => ownedWorkshop(estate, base.id))
    .filter((workshop) => workshop.output === goodId)
    .reduce((sum, w) => sum + Math.ceil(w.outputPerDay) + Math.floor(w.outputPerDay * craftBonus), 0)
  const holding = holdingIn(estate, portId)
  const harvest = holding.hasManor && MANORS[portId].good === goodId ? manorYield(portId) : 0
  return Math.max(STEWARD_SELL_LIMIT, crafted + harvest)
}

/**
 * Whether the workshops that need this input already have more unsold output
 * than the town takes. Feeding them then only locks money in the warehouse.
 */
const isHeapedUp = (
  estate: Estate,
  portId: PortId,
  goodId: GoodId,
  orders: Steward['orders'],
  warehouse: Cargo,
): boolean => {
  const fed = workshopsIn(portId)
    .filter((base) => ownsWorkshop(estate, base.id))
    .map((base) => ownedWorkshop(estate, base.id))
    .filter((workshop) => workshop.inputs.some((input) => input.goodId === goodId))
  return (
    fed.length > 0 &&
    fed.every(({ output, outputPerDay }) => {
      const order = orders[output]
      if (order?.mode !== 'sell') return false
      return warehouse[output].quantity - order.keep >= outputPerDay * STEWARD_HEAP_DAYS
    })
  )
}

/** Most units, up to `most`, whose last unit still costs no more than `price`. */
const unitsToBuy = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  most: number,
  price: number,
) => {
  let units = 0
  while (units < most) {
    const next =
      quoteBuy(market, portId, goodId, units + 1) - quoteBuy(market, portId, goodId, units)
    if (next > price) break
    units++
  }
  return units
}

/** Most units, up to `most`, whose last unit still fetches at least `price`. */
const unitsToSell = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  most: number,
  price: number,
) => {
  let units = 0
  while (units < most) {
    const next =
      quoteSell(market, portId, goodId, units + 1) - quoteSell(market, portId, goodId, units)
    if (next < price) break
    units++
  }
  return units
}

type Books = {
  market: MarketState
  warehouse: Cargo
  /** Money at the steward's hand: the town till. */
  cash: number
  /** The player's bank account, drawn on when the till runs short. */
  deposit: number
}

const sellOne = (
  books: Books,
  portId: PortId,
  goodId: GoodId,
  order: StandingOrder,
  skim: number,
  commission: number,
  limit: number,
  bonus = 1,
) => {
  const lot = books.warehouse[goodId]
  const most = Math.min(limit, lot.quantity - order.keep)
  const units = most > 0 ? unitsToSell(books.market, portId, goodId, most, order.price) : 0
  if (units === 0) return { books, deal: undefined }
  const takings = quoteSell(books.market, portId, goodId, units) * bonus
  const ducats = Math.floor(takings * (1 - skim - commission))
  return {
    books: {
      ...books,
      market: setStock(books.market, portId, goodId, books.market[portId][goodId] + units),
      warehouse: { ...books.warehouse, [goodId]: removeFromLot(lot, units) },
      cash: books.cash + ducats,
    },
    deal: { goodId, units, ducats },
  }
}

const buyOne = (
  books: Books,
  portId: PortId,
  goodId: GoodId,
  order: StandingOrder,
  skim: number,
  room: number,
) => {
  const lot = books.warehouse[goodId]
  const most = Math.min(STEWARD_DAILY_LIMIT, order.keep - lot.quantity, room)
  let units = most > 0 ? unitsToBuy(books.market, portId, goodId, most, order.price) : 0
  const costOf = (n: number) => Math.ceil(quoteBuy(books.market, portId, goodId, n) * (1 + skim))
  while (units > 0 && costOf(units) > books.cash + books.deposit) units--
  if (units === 0) return { books, deal: undefined }
  const ducats = costOf(units)
  const fromTill = Math.min(books.cash, ducats)
  return {
    books: {
      ...books,
      market: setStock(books.market, portId, goodId, books.market[portId][goodId] - units),
      warehouse: { ...books.warehouse, [goodId]: addToLot(lot, units, ducats) },
      cash: books.cash - fromTill,
      deposit: books.deposit - (ducats - fromTill),
    },
    deal: { goodId, units, ducats },
  }
}

export type StewardsDay = {
  estate: Estate
  market: MarketState
  bank: Bank
  /** Towns whose steward walked out unpaid. */
  quit: PortId[]
}

/**
 * One working day for every steward: he takes his wage, sells and buys by the
 * player's orders, and sends the till to the bank if told to. Unpaid, he leaves.
 */
export const runStewards = (
  estate: Estate,
  market: MarketState,
  bank: Bank,
  day: number,
  /** Extra output a master craftsman gets, so the steward keeps up with it. */
  craftBonus = 0,
): StewardsDay => {
  if (!estate.stewards) return { estate, market, bank, quit: [] }
  let next = estate
  let books: Books = { market, warehouse: {} as Cargo, cash: 0, deposit: bank.deposit }
  const quit: PortId[] = []
  for (const portId of PORT_IDS) {
    const steward = estate.stewards[portId]
    if (!steward) continue
    const { wage, skim } = STEWARDS[steward.skill]
    const commission = estate.perks?.commission ?? STEWARD_COMMISSION
    const holding = holdingIn(next, portId)
    let cash = holding.till
    let deposit = books.deposit
    // He keeps a day's wage aside before buying anything.
    const fromCash = Math.min(cash, wage)
    const fromDeposit = Math.min(deposit, wage - fromCash)
    const warehouse = next.warehouses[portId]
    const bought: Deal[] = []
    const sold: Deal[] = []
    if (warehouse) {
      books = { ...books, warehouse, cash: cash - fromCash, deposit: deposit - fromDeposit }
      const capacity = warehouseCapacityIn(next, portId)
      for (const goodId of GOOD_IDS) {
        const order = steward.orders[goodId]
        if (order?.mode !== 'sell') continue
        const limit = stewardSellLimit(next, portId, goodId, craftBonus)
        const takings = estate.perks?.takings
        const done = sellOne(books, portId, goodId, order, skim, commission, limit, takings)
        books = done.books
        if (done.deal) sold.push(done.deal)
      }
      for (const goodId of GOOD_IDS) {
        const order = steward.orders[goodId]
        if (order?.mode !== 'buy') continue
        if (isHeapedUp(next, portId, goodId, steward.orders, books.warehouse)) continue
        const room = capacity - totalUnits(books.warehouse)
        const done = buyOne(books, portId, goodId, order, skim, room)
        books = done.books
        if (done.deal) bought.push(done.deal)
      }
      cash = books.cash + fromCash
      deposit = books.deposit + fromDeposit
      next = { ...next, warehouses: { ...next.warehouses, [portId]: books.warehouse } }
    }
    if (cash + deposit < wage) {
      quit.push(portId)
      next = withSteward(next, portId, undefined)
      books = { ...books, deposit }
      if (cash !== holding.till) {
        next = { ...next, holdings: { ...next.holdings, [portId]: { ...holding, till: cash } } }
      }
      continue
    }
    const fromTill = Math.min(cash, wage)
    cash -= fromTill
    deposit -= wage - fromTill
    let sent = 0
    if (steward.toBank && cash > 0) {
      sent = Math.floor(cash * (1 - STEWARD_BANK_FEE))
      deposit += sent
      cash = 0
    }
    books = { ...books, cash: 0, deposit }
    const last: StewardReport = { day, bought, sold, sent, wage }
    next = withSteward(next, portId, { ...steward, last })
    if (next.holdings?.[portId] || cash !== holding.till) {
      next = { ...next, holdings: { ...next.holdings, [portId]: { ...holding, till: cash } } }
    }
  }
  return { estate: next, market: books.market, bank: { ...bank, deposit: books.deposit }, quit }
}
