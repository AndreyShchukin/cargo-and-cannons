import {
  CONVOY_ADVANCE_DAYS,
  CONVOY_CAPTAIN_NAMES,
  CONVOY_CAPTAINS,
  CONVOY_LOG_LENGTH,
  CONVOY_PORT_DAYS,
  CONVOY_PROFIT_SHARE,
  CONVOY_UNPAID_DAYS,
  DEFAULT_SELL_MARGIN,
  MAX_CONVOYS,
  type ConvoySkill,
} from '../data/convoys.ts'
import { SAILOR_WAGE } from '../data/crew.ts'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { setStock, unitPrice, type MarketState } from './market.ts'
import { findSeaPath } from './navigation.ts'
import { createRng } from './rng.ts'
import { createShip, dailyUpkeep, tradeInValue, type OwnedShip, type Yard } from './shipyard.ts'
import { TRADE_SPREAD, quoteBuy, quoteSell, type CargoLot, type Player } from './trade.ts'
import { courseFix, isCourseDone, sailCourse, startCourse, type Course } from './voyage.ts'

/** What the captain does in one port of the route: buy one good, up to a price. */
export type RouteStop = {
  port: PortId
  buy?: { good: GoodId; maxPrice: number }
}

/**
 * The round the ship sails, stop after stop and back to the first. In every
 * port the captain sells what he carries if it fetches the margin over what
 * he paid, then buys that port's good.
 */
export type ConvoyRoute = { stops: readonly RouteStop[]; sellMargin: number }

export type ConvoyCaptain = { name: string; skill: ConvoySkill }

export type ConvoyDeal = { goodId: GoodId; units: number; ducats: number }

/** Why a call in port went worse than it might. */
export type ConvoyNote = 'no-gold' | 'unpaid' | 'quit' | 'no-path'

export type ConvoyLogEntry = {
  day: number
  port?: PortId
  sold: readonly ConvoyDeal[]
  bought: readonly ConvoyDeal[]
  /** Ducats the sales brought over what the goods had cost, after the captain's share. */
  profit: number
  note?: ConvoyNote
}

export type ConvoyCargo = Partial<Record<GoodId, CargoLot>>

/** One of the player's ships sailing under a hired captain. */
export type Convoy = {
  id: string
  /** The ship's name, painted on her stern. */
  name: string
  ship: OwnedShip
  captain?: ConvoyCaptain
  sailors: number
  cargo: ConvoyCargo
  /** Where she is at dawn. */
  at: GeoPoint
  /** The port she lies in; undefined at sea. */
  port?: PortId
  course?: Course
  /** Days she still lies in port loading and unloading. */
  restDays: number
  route?: ConvoyRoute
  /** Index of the stop she is bound for, or lying at. */
  next: number
  /** Days in a row her people went unpaid. */
  unpaid: number
  log: readonly ConvoyLogEntry[]
  /** Ducats she has brought in, all told: profits less wages and upkeep. */
  earned: number
  /** Day the player bought her. */
  since: number
}

export type Convoys = readonly Convoy[]

export type ConvoyError =
  | 'too-many'
  | 'not-in-stock'
  | 'not-enough-gold'
  | 'no-ship-here'
  | 'nobody-here'
  | 'has-captain'
  | 'cargo-aboard'

export const convoysOf = (convoys: Convoys | undefined): Convoys => convoys ?? []

/** A convoy ship lying in this port without a captain, waiting for one. */
export const idleConvoyIn = (convoys: Convoys | undefined, portId: PortId): Convoy | undefined =>
  convoysOf(convoys).find((convoy) => convoy.port === portId && !convoy.captain)

/** Hands a captain takes aboard: the least the ship sails with. */
export const convoyCrew = (type: ShipTypeId): number => SHIP_TYPES[type].crew.min

/** Ducats a convoy costs a day: the captain, his men and the ship's upkeep. */
export const convoyDailyCost = (convoy: Convoy): number => {
  const upkeep = dailyUpkeep(convoy.ship.type)
  if (!convoy.captain) return upkeep
  return CONVOY_CAPTAINS[convoy.captain.skill].wage + convoy.sailors * SAILOR_WAGE + upkeep
}

/** Miles a day she makes: her best speed, as far as her captain gets it out of her. */
export const convoySpeed = (convoy: Convoy): number =>
  convoy.captain
    ? Math.round(SHIP_TYPES[convoy.ship.type].speed * CONVOY_CAPTAINS[convoy.captain.skill].pace)
    : 0

export const convoyLoad = (cargo: ConvoyCargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + (cargo[goodId]?.quantity ?? 0), 0)

const nextId = (convoys: Convoys): string => {
  const taken = new Set(convoys.map(({ id }) => id))
  let n = 1
  while (taken.has(`c${n}`)) n++
  return `c${n}`
}

export type BuyConvoyShipOrder = {
  convoys: Convoys | undefined
  player: Player
  yard: Yard
  portId: PortId
  type: ShipTypeId
  name: string
  day: number
}

export type BuyConvoyShipResult =
  | { ok: true; convoys: Convoys; player: Player; yard: Yard; convoy: Convoy }
  | { ok: false; error: ConvoyError }

/** Buys a second ship off the yard at full price; she waits in port for a captain. */
export const buyConvoyShip = (order: BuyConvoyShipOrder): BuyConvoyShipResult => {
  const { player, yard, portId, type, name, day } = order
  const convoys = convoysOf(order.convoys)
  if (convoys.length >= MAX_CONVOYS) return { ok: false, error: 'too-many' }
  const index = yard.stock.indexOf(type)
  if (index < 0) return { ok: false, error: 'not-in-stock' }
  const price = SHIP_TYPES[type].price
  if (player.gold < price) return { ok: false, error: 'not-enough-gold' }
  const convoy: Convoy = {
    id: nextId(convoys),
    name,
    ship: { ...createShip(type), cannons: 0 },
    sailors: 0,
    cargo: {},
    at: PORT_POSITIONS[portId],
    port: portId,
    restDays: 0,
    next: 0,
    unpaid: 0,
    log: [],
    earned: 0,
    since: day,
  }
  return {
    ok: true,
    convoys: [...convoys, convoy],
    player: { ...player, gold: player.gold - price },
    yard: { ...yard, stock: yard.stock.filter((_, i) => i !== index) },
    convoy,
  }
}

/** The captain waiting in this tavern today; the same day always seats the same man. */
export const convoyCaptainInTavern = (
  portId: PortId,
  day: number,
  convoys?: Convoys,
): ConvoyCaptain => {
  const random = createRng(day * 6007 + PORT_IDS.indexOf(portId) * 88_811 + 401)
  const roll = random()
  const skill: ConvoySkill = roll < 0.45 ? 1 : roll < 0.85 ? 2 : 3
  const names = CONVOY_CAPTAIN_NAMES[portId]
  const pick = Math.floor(random() * names.length)
  // a man already captaining one of the player's ships is not in the tavern
  const taken = new Set(convoysOf(convoys).map((convoy) => convoy.captain?.name))
  const name = [...names.slice(pick), ...names.slice(0, pick)].find((n) => !taken.has(n))
  return { name: name ?? names[pick] ?? names[0], skill }
}

export const captainAdvance = (skill: ConvoySkill): number =>
  CONVOY_CAPTAINS[skill].wage * CONVOY_ADVANCE_DAYS

const replace = (convoys: Convoys, convoy: Convoy): Convoys =>
  convoys.map((other) => (other.id === convoy.id ? convoy : other))

export type HireCaptainResult =
  | { ok: true; convoys: Convoys; player: Player; convoy: Convoy }
  | { ok: false; error: ConvoyError }

/** Hires today's captain for the idle ship in this port; he signs on her crew himself. */
export const hireConvoyCaptain = (
  convoys: Convoys | undefined,
  player: Player,
  portId: PortId,
  day: number,
): HireCaptainResult => {
  const idle = idleConvoyIn(convoys, portId)
  if (!idle) return { ok: false, error: 'no-ship-here' }
  const captain = convoyCaptainInTavern(portId, day, convoys)
  const advance = captainAdvance(captain.skill) + convoyCrew(idle.ship.type) * SAILOR_HIRE_COST
  if (player.gold < advance) return { ok: false, error: 'not-enough-gold' }
  const convoy: Convoy = {
    ...idle,
    captain,
    sailors: convoyCrew(idle.ship.type),
    unpaid: 0,
  }
  return {
    ok: true,
    convoys: replace(convoysOf(convoys), convoy),
    player: { ...player, gold: player.gold - advance },
    convoy,
  }
}

/** What signing on one sailor for a convoy costs, as in any tavern. */
export const SAILOR_HIRE_COST = 5

/** The stop index to start from: the port she lies in, if it is on the route. */
const startIndex = (convoy: Convoy, route: ConvoyRoute): number => {
  const here = route.stops.findIndex(({ port }) => port === convoy.port)
  return here >= 0 ? here : 0
}

/** Gives the captain a new route; she starts with the stop she lies in, if it is one. */
export const setConvoyRoute = (
  convoys: Convoys | undefined,
  id: string,
  route: ConvoyRoute | undefined,
): Convoys =>
  convoysOf(convoys).map((convoy) => {
    if (convoy.id !== id) return convoy
    if (!route) {
      const { route: _dropped, ...rest } = convoy
      return { ...rest, next: 0 }
    }
    return { ...convoy, route, next: startIndex(convoy, route) }
  })

/** A route between two ports, buying at the first only; the player fills in the rest. */
export const simpleRoute = (from: PortId, to: PortId): ConvoyRoute => ({
  stops: [{ port: from }, { port: to }],
  sellMargin: DEFAULT_SELL_MARGIN,
})

export type SellConvoyResult =
  | { ok: true; convoys: Convoys; player: Player; ducats: number }
  | { ok: false; error: ConvoyError }

/** Sells an emptied convoy ship to the yard where she lies, at the trade-in price. */
export const sellConvoyShip = (
  convoys: Convoys | undefined,
  player: Player,
  id: string,
  portId: PortId,
): SellConvoyResult => {
  const convoy = convoysOf(convoys).find((other) => other.id === id)
  if (!convoy || convoy.port !== portId || convoy.course)
    return { ok: false, error: 'no-ship-here' }
  if (convoyLoad(convoy.cargo) > 0) return { ok: false, error: 'cargo-aboard' }
  const ducats = tradeInValue(convoy.ship)
  return {
    ok: true,
    convoys: convoysOf(convoys).filter((other) => other.id !== id),
    player: { ...player, gold: player.gold + ducats },
    ducats,
  }
}

/** Most units she can sell here before the price drops below `floor` a unit, after the spread. */
const unitsAbove = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  available: number,
  floor: number,
): number => {
  const stock = market[portId][goodId]
  let units = 0
  while (units < available && unitPrice(goodId, stock + units + 1) * (1 - TRADE_SPREAD) >= floor) {
    units++
  }
  return units
}

/** Most units she can buy here before the price climbs above `ceiling` a unit. */
const unitsBelow = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  wanted: number,
  ceiling: number,
): number => {
  const stock = market[portId][goodId]
  let units = 0
  while (
    units < wanted &&
    stock - units - 1 > 0 &&
    unitPrice(goodId, stock - units - 1) <= ceiling
  ) {
    units++
  }
  return units
}

type Call = {
  convoy: Convoy
  market: MarketState
  player: Player
  entry: ConvoyLogEntry
}

/** The captain's business in port: sell what pays, then buy the port's good. */
const tradeAt = (
  convoy: Convoy,
  stop: RouteStop,
  market: MarketState,
  player: Player,
  day: number,
): Call => {
  const portId = stop.port
  const skim = convoy.captain ? CONVOY_CAPTAINS[convoy.captain.skill].skim : 0
  const margin = convoy.route?.sellMargin ?? DEFAULT_SELL_MARGIN
  let cargo: ConvoyCargo = { ...convoy.cargo }
  let nextMarket = market
  let gold = player.gold
  let profit = 0
  const sold: ConvoyDeal[] = []
  for (const goodId of GOOD_IDS) {
    const lot = cargo[goodId]
    if (!lot || lot.quantity === 0 || goodId === stop.buy?.good) continue
    const floor = (lot.averageCost * (1 + margin)) / (1 - skim)
    const units = unitsAbove(nextMarket, portId, goodId, lot.quantity, floor)
    if (units === 0) continue
    const revenue = Math.floor(quoteSell(nextMarket, portId, goodId, units) * (1 - skim))
    const gain = revenue - units * lot.averageCost
    const share = Math.max(0, Math.round(gain * CONVOY_PROFIT_SHARE))
    gold += revenue - share
    profit += gain - share
    nextMarket = setStock(nextMarket, portId, goodId, nextMarket[portId][goodId] + units)
    const left = lot.quantity - units
    cargo = { ...cargo, [goodId]: { quantity: left, averageCost: left > 0 ? lot.averageCost : 0 } }
    sold.push({ goodId, units, ducats: revenue - share })
  }
  const bought: ConvoyDeal[] = []
  let note: ConvoyNote | undefined
  if (stop.buy) {
    const { good, maxPrice } = stop.buy
    const room = SHIP_TYPES[convoy.ship.type].hold - convoyLoad(cargo)
    let units = unitsBelow(nextMarket, portId, good, room, maxPrice / (1 + skim))
    const priceOf = (n: number): number =>
      Math.ceil(quoteBuy(nextMarket, portId, good, n) * (1 + skim))
    while (units > 0 && priceOf(units) > gold) units--
    if (units === 0 && room > 0 && gold < maxPrice) note = 'no-gold'
    if (units > 0) {
      const cost = priceOf(units)
      gold -= cost
      nextMarket = setStock(nextMarket, portId, good, nextMarket[portId][good] - units)
      const lot = cargo[good] ?? { quantity: 0, averageCost: 0 }
      const quantity = lot.quantity + units
      cargo = {
        ...cargo,
        [good]: { quantity, averageCost: (lot.quantity * lot.averageCost + cost) / quantity },
      }
      bought.push({ goodId: good, units, ducats: cost })
    }
  }
  return {
    convoy: { ...convoy, cargo, earned: convoy.earned + profit },
    market: nextMarket,
    player: { ...player, gold },
    entry: { day, port: portId, sold, bought, profit, ...(note && { note }) },
  }
}

const withLog = (convoy: Convoy, entry: ConvoyLogEntry): Convoy => ({
  ...convoy,
  log: [...convoy.log, entry].slice(-CONVOY_LOG_LENGTH),
})

/** Wages and upkeep; three days unpaid and the captain takes his men ashore. */
const payConvoy = (
  convoy: Convoy,
  player: Player,
  day: number,
): { convoy: Convoy; player: Player } => {
  const due = convoyDailyCost(convoy)
  if (player.gold >= due) {
    return {
      convoy: { ...convoy, unpaid: 0, earned: convoy.earned - due },
      player: { ...player, gold: player.gold - due },
    }
  }
  if (!convoy.captain) return { convoy, player }
  const unpaid = convoy.unpaid + 1
  if (unpaid < CONVOY_UNPAID_DAYS) return { convoy: { ...convoy, unpaid }, player }
  const { captain: _gone, ...rest } = convoy
  const left = withLog({ ...rest, sailors: 0, unpaid: 0 }, quitEntry(day, convoy.port))
  return { convoy: left, player }
}

const quitEntry = (day: number, port: PortId | undefined): ConvoyLogEntry => ({
  day,
  ...(port && { port }),
  sold: [],
  bought: [],
  profit: 0,
  note: 'quit',
})

export type ConvoysDay = {
  convoys: Convoys
  market: MarketState
  player: Player
  /** Ships whose captain walked off unpaid today. */
  quit: string[]
}

/** One ship's day under her captain: lie in port, trade, or sail on and arrive. */
const convoyDay = (
  convoy: Convoy,
  market: MarketState,
  player: Player,
  day: number,
): Call | { convoy: Convoy; market: MarketState; player: Player } => {
  const { route } = convoy
  if (!convoy.captain || !route || route.stops.length < 2) return { convoy, market, player }
  if (convoy.restDays > 0)
    return { convoy: { ...convoy, restDays: convoy.restDays - 1 }, market, player }
  const stop = route.stops[convoy.next % route.stops.length]
  if (!stop) return { convoy, market, player }
  if (!convoy.course && convoy.port === stop.port) {
    const call = tradeAt(convoy, stop, market, player, day)
    const next = (convoy.next + 1) % route.stops.length
    return {
      ...call,
      convoy: withLog({ ...call.convoy, next, restDays: CONVOY_PORT_DAYS }, call.entry),
    }
  }
  const course =
    convoy.course ??
    (() => {
      const path = findSeaPath(convoy.at, PORT_POSITIONS[stop.port])
      return path && startCourse(path)
    })()
  if (!course) {
    return {
      convoy: withLog(convoy, { day, sold: [], bought: [], profit: 0, note: 'no-path' }),
      market,
      player,
    }
  }
  const sailed = sailCourse(course, convoySpeed(convoy))
  const at = courseFix(sailed).at
  if (!isCourseDone(sailed)) {
    const { port: _left, ...atSea } = convoy
    return { convoy: { ...atSea, course: sailed, at }, market, player }
  }
  // arrived: she trades the same day and lies a day to load
  const { course: _done, ...arrived } = convoy
  const docked: Convoy = { ...arrived, at: PORT_POSITIONS[stop.port], port: stop.port }
  const call = tradeAt(docked, stop, market, player, day)
  const next = (convoy.next + 1) % route.stops.length
  return {
    ...call,
    convoy: withLog({ ...call.convoy, next, restDays: CONVOY_PORT_DAYS }, call.entry),
  }
}

/** A day for every convoy: pay its people, then let each captain about his business. */
export const runConvoys = (
  convoys: Convoys | undefined,
  market: MarketState,
  player: Player,
  day: number,
): ConvoysDay => {
  let nextMarket = market
  let nextPlayer = player
  const quit: string[] = []
  const after = convoysOf(convoys).map((convoy) => {
    const paid = payConvoy(convoy, nextPlayer, day)
    nextPlayer = paid.player
    if (convoy.captain && !paid.convoy.captain) quit.push(convoy.id)
    const done = convoyDay(paid.convoy, nextMarket, nextPlayer, day)
    nextMarket = done.market
    nextPlayer = done.player
    return done.convoy
  })
  return { convoys: after, market: nextMarket, player: nextPlayer, quit }
}

/** Ducats she made over the last `days` days, from her log and her daily cost. */
export const recentProfit = (convoy: Convoy, today: number, days: number): number =>
  convoy.log
    .filter((entry) => entry.day > today - days)
    .reduce((sum, entry) => sum + entry.profit, 0)
