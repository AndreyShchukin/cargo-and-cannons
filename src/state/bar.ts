import {
  DAMP_KEEPS,
  LOT_PRICE,
  REACH_DAYS,
  TIP_MARGIN_DAYS,
  TIP_PRICE,
  WAGER_GAIN,
  WAGER_MIN_DAYS,
  WAGER_SPARE_DAYS,
} from '../data/bar.ts'
import type { GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, tradedGoods, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import {
  comingShortage,
  lotOf,
  NO_BAR_BOOK,
  seatOn,
  shuffledPorts,
  stakeFor,
  stockAfter,
  type BarBook,
  type Tip,
  type Wager,
} from '../engine/bar.ts'
import { levelOf, upkeepFactorOf, wageFactorOf } from '../engine/career.ts'
import { dailyWages } from '../engine/crew.ts'
import { seaMiles } from '../engine/passengers.ts'
import { isHostile } from '../engine/reputation.ts'
import { dailyUpkeep } from '../engine/shipyard.ts'
import {
  GLUT_FACTOR,
  isGlut,
  SHORTAGE_FACTOR,
  shortagesNow,
  townSize,
  townTarget,
  type Shortage,
} from '../engine/towns.ts'
import {
  addToLot,
  freeHoldSpace,
  maxBuyable,
  quoteBuy,
  quoteSell,
  quoteSellAt,
} from '../engine/trade.ts'
import { travelDays } from '../engine/travel.ts'
import {
  dockedPort,
  planVoyage,
  sailingSpeed,
  termsIn,
  toPort,
  tradeRightHere,
  type GameState,
} from './game.ts'

/** The bar as the captain deals with it: news worth a voyage, and the guest with business. */

export const barBookOf = (state: GameState): BarBook => state.bar ?? NO_BAR_BOOK

/** Days to a port by the measured sea miles: cheap enough to ask of every port at once. */
export const daysTo = (state: GameState, from: PortId, to: PortId): number | undefined => {
  const miles = seaMiles(from, to)
  return miles === undefined ? undefined : travelDays(miles, sailingSpeed(state))
}

/** What the ship costs under way; warehouses and convoys cost the same wherever she is. */
const costPerDay = ({ crew, career, ship }: GameState): number =>
  dailyWages(crew, wageFactorOf(career)) + dailyUpkeep(ship.type, upkeepFactorOf(career))

/** Ports the captain is let into and may trade in openly. */
const isWelcome = (state: GameState, portId: PortId): boolean =>
  !isHostile(state.reputation, PORT_STATE[portId]) &&
  tradeRightHere(state, portId) !== 'smuggling'

/** A load with its reckoning: all of it a forecast, for prices move while the ship sails. */
export type Load = { goodId: GoodId; units: number; cost: number; revenue: number; net: number }

/** Tries loads from an eighth of the most she can take up to all: big ones spoil their own price. */
const bestUnits = (
  most: number,
  reckon: (units: number) => Omit<Load, 'goodId' | 'units'>,
): Omit<Load, 'goodId'> | undefined => {
  let best: Omit<Load, 'goodId'> | undefined
  let tried = 0
  for (let share = 1; share <= 8; share++) {
    const units = Math.floor((most * share) / 8)
    if (units <= tried) continue
    tried = units
    const load = { units, ...reckon(units) }
    if (load.net > (best?.net ?? 0)) best = load
  }
  return best
}

/** The best load of one good from here to a market with `stock` of it left. */
const loadFor = (
  state: GameState,
  from: PortId,
  to: { portId: PortId; stock: number; days: number },
  goodId: GoodId,
): Load | undefined => {
  if (!tradedGoods(from).includes(goodId)) return undefined
  const { market, player } = state
  const terms = termsIn(state, from)
  const expenses = costPerDay(state) * to.days
  const purse = { ...player, gold: Math.max(0, player.gold - expenses) }
  const most = maxBuyable(market, purse, from, goodId, terms)
  const stocks = { ...market[to.portId], [goodId]: to.stock }
  const best = bestUnits(most, (units) => {
    const cost = quoteBuy(market, from, goodId, units, terms)
    const revenue = quoteSellAt(stocks, to.portId, goodId, units, termsIn(state, to.portId))
    return { cost, revenue, net: Math.floor(revenue - cost - expenses) }
  })
  return best && { goodId, ...best }
}

/** The best load to fetch from a glutted market and sell back here. */
const loadBack = (
  state: GameState,
  home: PortId,
  from: { portId: PortId; stock: number; days: number },
  goodId: GoodId,
): Load | undefined => {
  if (!tradedGoods(home).includes(goodId)) return undefined
  const { market, player } = state
  const terms = termsIn(state, from.portId)
  const expenses = costPerDay(state) * from.days * 2
  const purse = { ...player, gold: Math.max(0, player.gold - expenses) }
  const there = {
    ...market,
    [from.portId]: { ...market[from.portId], [goodId]: from.stock },
  }
  const most = maxBuyable(there, purse, from.portId, goodId, terms)
  const best = bestUnits(most, (units) => {
    const cost = quoteBuy(there, from.portId, goodId, units, terms)
    const revenue = quoteSell(market, home, goodId, units, termsIn(state, home))
    return { cost, revenue, net: Math.floor(revenue - cost - expenses) }
  })
  return best && { goodId, ...best }
}

/** A piece of news with what it means for this captain. */
export type News = {
  portId: PortId
  event: Shortage
  days: number | undefined
  /** Whether the ship can be there before it is over. */
  isInTime: boolean
  /** What to carry there, or for a glut what to bring back; absent when nothing pays. */
  load?: Load
}

const stockThen = (state: GameState, portId: PortId, event: Shortage, days: number): number => {
  const usual = townTarget(portId, event.good, townSize(state.towns, portId))
  const target = usual * (isGlut(event) ? GLUT_FACTOR : SHORTAGE_FACTOR)
  return stockAfter(state.market[portId][event.good], target, days)
}

/** Everything going on in the world's towns, the most paying day of sailing first. */
export const newsHere = (state: GameState): News[] => {
  const here = dockedPort(state)
  if (!here) return []
  return shortagesNow(state.towns, state.day)
    .filter(({ portId }) => portId !== here)
    .map(({ portId, shortage: event }): News => {
      const days = daysTo(state, here, portId)
      const isInTime = days !== undefined && state.day + days < event.until
      const isWorth = isInTime && days <= REACH_DAYS && isWelcome(state, portId)
      if (!isWorth || !isWelcome(state, here)) return { portId, event, days, isInTime }
      const there = { portId, days, stock: stockThen(state, portId, event, days) }
      const load = (isGlut(event) ? loadBack : loadFor)(state, here, there, event.good)
      return { portId, event, days, isInTime, ...(load && { load }) }
    })
    .sort((a, b) => worthOf(b) - worthOf(a) || (a.days ?? 1e9) - (b.days ?? 1e9))
}

const worthOf = ({ load, event, days }: News): number =>
  load && days ? load.net / (isGlut(event) ? days * 2 : days) : 0

/** The best load to a port whose prices the captain heard today. */
export const loadToHeard = (state: GameState, to: PortId): Load | undefined => {
  const here = dockedPort(state)
  const seen = state.seenMarkets[to]
  const days = here && daysTo(state, here, to)
  if (!here || !days || seen?.day !== state.day) return undefined
  return tradedGoods(here).reduce<Load | undefined>((best, goodId) => {
    const load = loadFor(state, here, { portId: to, stock: seen.stocks[goodId], days }, goodId)
    return load && load.net > (best?.net ?? 0) ? load : best
  }, undefined)
}

/** A run that pays in ordinary times. */
export type UsualRun = { portId: PortId; goodId: GoodId; days: number }

/**
 * What the keeper falls back on when no news pays: the trade that usually goes
 * well from here, judged by ordinary stocks. Exact prices are the sailors' to sell.
 */
export const usualRun = (state: GameState): UsualRun | undefined => {
  const here = dockedPort(state)
  if (!here || !isWelcome(state, here)) return undefined
  let best: (UsualRun & { perDay: number }) | undefined
  for (const portId of portsWithin(state, here)) {
    const days = daysTo(state, here, portId) ?? REACH_DAYS
    for (const goodId of tradedGoods(here)) {
      const stock = townTarget(portId, goodId, townSize(state.towns, portId))
      const load = loadFor(state, here, { portId, stock, days }, goodId)
      const perDay = (load?.net ?? 0) / days
      if (perDay > (best?.perDay ?? 0)) best = { portId, goodId, days, perDay }
    }
  }
  return best && { portId: best.portId, goodId: best.goodId, days: best.days }
}

// --- the guest with business ---

export type TipOffer = { kind: 'tip'; price: number; tip: Tip; days: number; isSoldHere: boolean }
export type WagerOffer = { kind: 'wager'; price: number; wager: Wager; days: number }
export type LotOffer = {
  kind: 'lot'
  price: number
  goodId: GoodId
  units: number
  isDamp: boolean
  /** What the market here would ask for as much. */
  marketPrice: number
  /** A port near enough that pays more than the lot costs, voyage and all. */
  outlet?: { portId: PortId; days: number; revenue: number }
}
type Offer = TipOffer | WagerOffer | LotOffer
export type BarOffer = Offer & { id: string; until: number }

const portsWithin = (state: GameState, here: PortId, least = 1): PortId[] =>
  OPEN_PORT_IDS.filter((portId) => {
    if (portId === here) return false
    const days = daysTo(state, here, portId)
    return (
      days !== undefined && days >= least && days <= REACH_DAYS && isWelcome(state, portId)
    )
  })

const tipOffer = (state: GameState, here: PortId, seed: number): TipOffer | undefined => {
  const known = barBookOf(state).tips
  const offers = shuffledPorts(portsWithin(state, here), seed).flatMap((portId): TipOffer[] => {
    const tip = comingShortage(state.towns, portId, state.day)
    const days = daysTo(state, here, portId)
    if (!tip || days === undefined) return []
    const isKnown = known.some((each) => each.portId === portId && each.from === tip.from)
    if (isKnown || state.day + days + TIP_MARGIN_DAYS > tip.until) return []
    const isSoldHere = tradedGoods(here).includes(tip.goodId)
    return [{ kind: 'tip', price: TIP_PRICE, tip, days, isSoldHere }]
  })
  return offers.find(({ isSoldHere }) => isSoldHere) ?? offers[0]
}

const wagerOffer = (state: GameState, here: PortId, seed: number): WagerOffer | undefined => {
  if (openWager(state)) return undefined
  const [portId] = shuffledPorts(portsWithin(state, here, WAGER_MIN_DAYS), seed)
  const days = portId && planVoyage(state, toPort(portId))?.days
  if (!days) return undefined
  const stake = stakeFor(levelOf(state.career))
  const wager = {
    portId,
    by: state.day + days + WAGER_SPARE_DAYS,
    stake,
    win: Math.round(stake * (1 + WAGER_GAIN)),
  }
  return { kind: 'wager', price: stake, wager, days }
}

const lotOffer = (state: GameState, here: PortId, seed: number): LotOffer | undefined => {
  const lot = isWelcome(state, here) && lotOf(here, seed, levelOf(state.career))
  if (!lot) return undefined
  const { goodId, units } = lot
  const terms = termsIn(state, here)
  const { market } = state
  if (market[here][goodId] < units) return undefined
  const marketPrice = quoteBuy(market, here, goodId, units, terms)
  const price = Math.ceil(marketPrice * LOT_PRICE)
  const outlets = portsWithin(state, here).flatMap((portId) => {
    const days = daysTo(state, here, portId)
    if (days === undefined) return []
    const revenue = quoteSell(market, portId, goodId, units, termsIn(state, portId))
    return [{ portId, days, revenue, net: revenue - price - costPerDay(state) * days }]
  })
  const best = outlets.sort((a, b) => b.net / b.days - a.net / a.days)[0]
  return {
    kind: 'lot',
    price,
    marketPrice,
    ...lot,
    ...(best &&
      best.net > 0 && {
        outlet: { portId: best.portId, days: best.days, revenue: best.revenue },
      }),
  }
}

/** What today's guest in this port offers, if one sits here and has not been dealt with. */
export const barOffer = (state: GameState): BarOffer | undefined => {
  const here = dockedPort(state)
  const seat = here && seatOn(here, state.day)
  if (!here || !seat || barBookOf(state).taken.includes(seat.id)) return undefined
  const { id, until, kinds, seed } = seat
  for (const kind of kinds) {
    const offer =
      kind === 'tip'
        ? tipOffer(state, here, seed)
        : kind === 'wager'
          ? wagerOffer(state, here, seed)
          : lotOffer(state, here, seed)
    if (offer) return { ...offer, id, until }
  }
  return undefined
}

export type BarError = 'no-offer' | 'not-enough-gold' | 'not-enough-hold-space'

/** Offers remembered as taken: a seat lasts three days, so a few are plenty. */
const TAKEN_KEPT = 12

/** Takes the guest's offer: pays him, and gets the word, the bet or the goods. */
export const takeBarOffer = (
  state: GameState,
): { ok: true; state: GameState; offer: BarOffer; received?: number } | { ok: false; error: BarError } => {
  const offer = barOffer(state)
  if (!offer) return { ok: false, error: 'no-offer' }
  const { player } = state
  if (player.gold < offer.price) return { ok: false, error: 'not-enough-gold' }
  const book = barBookOf(state)
  const taken = [...book.taken, offer.id].slice(-TAKEN_KEPT)
  const paid = { ...player, gold: player.gold - offer.price }
  switch (offer.kind) {
    case 'tip': {
      const tips = [...openTips(state), offer.tip]
      return { ok: true, offer, state: { ...state, player: paid, bar: { ...book, taken, tips } } }
    }
    case 'wager': {
      const bar = { ...book, taken, wager: offer.wager }
      return { ok: true, offer, state: { ...state, player: paid, bar } }
    }
    case 'lot': {
      if (freeHoldSpace(player) < offer.units) return { ok: false, error: 'not-enough-hold-space' }
      const { goodId, isDamp } = offer
      const received = isDamp ? Math.ceil(offer.units * DAMP_KEEPS) : offer.units
      const lot = addToLot(player.cargo[goodId], received, offer.price)
      const cargo = { ...player.cargo, [goodId]: lot }
      const next = { ...state, player: { ...paid, cargo }, bar: { ...book, taken } }
      return { ok: true, offer, received, state: next }
    }
  }
}

/** Words paid for that are still worth something. */
export const openTips = (state: GameState): Tip[] =>
  barBookOf(state).tips.filter(({ until }) => state.day < until)

/** The bet still running: once its day is past, the stake is gone. */
export const openWager = (state: GameState): Wager | undefined => {
  const { wager } = barBookOf(state)
  return wager && state.day <= wager.by ? wager : undefined
}

/** The bet this very tavern owes the captain for. */
export const wagerWonHere = (state: GameState): Wager | undefined => {
  const wager = openWager(state)
  return wager && dockedPort(state) === wager.portId ? wager : undefined
}

export const collectWager = (state: GameState): GameState => {
  const wager = wagerWonHere(state)
  if (!wager) return state
  const { wager: _paid, ...bar } = barBookOf(state)
  return { ...state, bar, player: { ...state.player, gold: state.player.gold + wager.win } }
}
