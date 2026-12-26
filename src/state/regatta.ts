import type { OfficerRole } from '../data/crew.ts'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { PORT_POSITIONS } from '../data/map.ts'
import { NEWS_DAYS, NEWS_REACH, RACE_DAYS, RACE_SHIPS } from '../data/regatta.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { STARTING_FOOD_DAYS, STARTING_MEDICINE } from '../data/supplies.ts'
import { createCrew, shipSpeedWith } from '../engine/crew.ts'
import { findSeaPath } from '../engine/navigation.ts'
import { weekSeed } from '../engine/regatta.ts'
import { createRng } from '../engine/rng.ts'
import { createShip } from '../engine/shipyard.ts'
import { storesFor } from '../engine/supplies.ts'
import { SHORTAGE_FACTOR, type Shortage } from '../engine/towns.ts'
import { fixAlong } from '../engine/voyage.ts'
import {
  START_PORTS,
  buyChargesHere,
  buyGoods,
  buyMedicineHere,
  buyProvisionsHere,
  createGame,
  dismissOfficerHere,
  dismissSailorsHere,
  dockedPort,
  dropAnchor,
  fillStoresHere,
  hearRumour,
  hireOfficerHere,
  hireSailorsHere,
  milesToday,
  passDay,
  repairHere,
  sailDay,
  sellGoods,
  setCourse,
  shipPosition,
  type GameState,
  type Location,
  type MidDay,
} from './game.ts'

/**
 * Everything a captain can do in a race. The race is these commands in order
 * and nothing else, so it can be sailed again from the list and must come to
 * the same score: that is how a table of results can trust it.
 */
export type RaceAction =
  | { kind: 'buy' | 'sell'; goodId: GoodId; quantity: number }
  | { kind: 'rumour'; about: PortId }
  | { kind: 'hire-sailors' | 'dismiss-sailors'; quantity: number }
  | { kind: 'hire' | 'dismiss'; role: OfficerRole }
  | { kind: 'provisions' | 'medicine' | 'charges'; quantity: number }
  | { kind: 'fill-stores' }
  /** The whole hull, or up to so many points of it. */
  | { kind: 'repair'; points?: number }
  /** A new course, `hour` (0–1) of the way through the day. */
  | { kind: 'steer'; destination: Location; hour: number }
  | { kind: 'anchor'; hour: number }
  /** A day waited out in port, or sailed. */
  | { kind: 'wait' | 'sail' }
  /** The captain ends the race before its last day. */
  | { kind: 'finish' }

/** What one cargo sold in one port brought, and where it had come from. */
export type BestDeal = { goodId: GoodId; from: PortId; to: PortId; profit: number }

export type Race = {
  week: number
  /** Which of the week's tries this is, from 1. */
  attempt: number
  /** The game's day on which the race began. */
  startDay: number
  /** The captain's wealth on each day of the race, the day of the start first. */
  wealth: readonly number[]
  journal: readonly RaceAction[]
  /** How far through the day the ship last changed course: time never runs back. */
  hour: number
  /** The port each good aboard was last bought in. */
  boughtIn: Partial<Record<GoodId, PortId>>
  /** Profit made so far on each good in the port she lies in. */
  soldHere: Partial<Record<GoodId, number>>
  best?: BestDeal
  isOver?: true
}

export type WeekNews = { portId: PortId; goodId: GoodId }

/** What everyone starts the week's race with. */
export type RaceTerms = {
  week: number
  startPort: PortId
  ship: ShipTypeId
  gold: number
  news: WeekNews
  startDay: number
}

const isGrownNearby = (goodId: GoodId, buyer: PortId): boolean =>
  START_PORTS.some(
    (portId) => portId !== buyer && (PORTS[portId].produces as readonly GoodId[]).includes(goodId),
  )

/** Goods a town eats that a race can bring it. */
const wantedIn = (portId: PortId): GoodId[] =>
  (PORTS[portId].consumes as readonly GoodId[]).filter((goodId) => isGrownNearby(goodId, portId))

const newsFor = (startPort: PortId, ship: ShipTypeId, random: () => number): WeekNews => {
  const { speed } = SHIP_TYPES[ship]
  const others = START_PORTS.filter((portId) => portId !== startPort && wantedIn(portId).length > 0)
  const near = others.filter((portId) => {
    const path = findSeaPath(PORT_POSITIONS[startPort], PORT_POSITIONS[portId])
    const days = path ? path.distance / speed : Infinity
    return days >= NEWS_REACH.min && days <= NEWS_REACH.max
  })
  const pick = <T>(list: readonly T[], fallback: T): T =>
    list[Math.floor(random() * list.length)] ?? fallback
  const portId = pick(near.length > 0 ? near : others, startPort)
  return { portId, goodId: pick(wantedIn(portId), 'grain') }
}

/** Goods a bad harvest makes scarce; the rest are held up by a blockade. */
const HARVESTED: readonly GoodId[] = ['grain', 'wine', 'sugar', 'oliveOil', 'tobacco']

export const newsCause = (goodId: GoodId): 'harvest' | 'blockade' =>
  HARVESTED.includes(goodId) ? 'harvest' : 'blockade'

/** Coprime with the number of ports, so every one has its week before any comes again. */
const PORT_STEP = 5
/** Races begin on different days of the game's calendar, so its taverns and harvests differ too. */
const CALENDAR_WEEKS = 97

const known = new Map<number, RaceTerms>()

/** The week's terms, the same wherever and whenever they are worked out. */
export const raceTerms = (week: number): RaceTerms => {
  const ready = known.get(week)
  if (ready) return ready
  const random = createRng(weekSeed(week))
  const startPort = START_PORTS[(week * PORT_STEP) % START_PORTS.length] ?? 'lisbon'
  const { type: ship, gold } = RACE_SHIPS[week % RACE_SHIPS.length] ?? {
    type: 'hoy' as const,
    gold: 1000,
  }
  const news = newsFor(startPort, ship, random)
  const startDay = 1 + (week % CALENDAR_WEEKS) * (RACE_DAYS + 1)
  const terms = { week, startPort, ship, gold, news, startDay }
  known.set(week, terms)
  return terms
}

/** Ducats in the purse and cargo at what it cost; the ship is the same for all and does not count. */
export const wealthOf = ({ player }: GameState): number =>
  Math.round(
    GOOD_IDS.reduce((sum, goodId) => {
      const { quantity, averageCost } = player.cargo[goodId]
      return sum + quantity * averageCost
    }, player.gold),
  )

export type RaceCaptain = { captainName?: string; shipName?: string }

/** A ship at the start of the week's race. */
export const createRace = (week: number, attempt = 1, names: RaceCaptain = {}): GameState => {
  const { startPort, ship: type, gold, news, startDay } = raceTerms(week)
  const { island: _none, ...game } = createGame(weekSeed(week), { ...names, startPort })
  const crew = createCrew(type)
  const shortage: Shortage = {
    good: news.goodId,
    until: startDay + NEWS_DAYS,
    cause: newsCause(news.goodId),
  }
  const stocks = game.market[news.portId]
  const start: GameState = {
    ...game,
    day: startDay,
    player: { ...game.player, gold, holdCapacity: SHIP_TYPES[type].hold },
    ship: createShip(type),
    crew,
    shipSpeed: shipSpeedWith(crew, type),
    stores: {
      ...storesFor(crew, type, STARTING_FOOD_DAYS),
      medicine: STARTING_MEDICINE,
      charges: 0,
    },
    towns: { ...game.towns, [news.portId]: { size: 1, shortage } } as NonNullable<
      GameState['towns']
    >,
    market: {
      ...game.market,
      [news.portId]: {
        ...stocks,
        [news.goodId]: Math.round(stocks[news.goodId] * SHORTAGE_FACTOR),
      },
    },
  }
  return {
    ...start,
    regatta: {
      week,
      attempt,
      startDay,
      wealth: [wealthOf(start)],
      journal: [],
      hour: 0,
      boughtIn: {},
      soldHere: {},
    },
  }
}

/** The day the player reads: in a race they are counted from its start. */
export const shownDay = ({ regatta }: GameState, day: number): number =>
  regatta ? day - regatta.startDay + 1 : day

export const raceDaysLeft = (race: Race, day: number): number =>
  Math.max(0, race.startDay + RACE_DAYS - day)

/** Where the ship is `hour` of the way through today, in the only way a race counts it. */
export const raceMidDay = (state: GameState, hour: number): MidDay => {
  const since = Math.min(1, Math.max(state.regatta?.hour ?? 0, hour))
  const miles = since * milesToday(state)
  const { voyage } = state
  return {
    at: voyage
      ? fixAlong(voyage.course.path, voyage.course.sailed + miles).at
      : shipPosition(state),
    milesToday: miles,
  }
}

const taken = (outcome: { ok: true; state: GameState } | { ok: false }): GameState | undefined =>
  outcome.ok ? outcome.state : undefined

/** The state a command leads to by the rules of the game, before the race takes note of it. */
const carriedOut = (state: GameState, action: RaceAction): GameState | undefined => {
  switch (action.kind) {
    case 'buy':
      return taken(buyGoods(state, action.goodId, action.quantity))
    case 'sell':
      return taken(sellGoods(state, action.goodId, action.quantity))
    case 'rumour':
      return taken(hearRumour(state, action.about))
    case 'hire-sailors':
      return taken(hireSailorsHere(state, action.quantity))
    case 'dismiss-sailors':
      return taken(dismissSailorsHere(state, action.quantity))
    case 'hire':
      return taken(hireOfficerHere(state, action.role))
    case 'dismiss':
      return taken(dismissOfficerHere(state, action.role))
    case 'provisions':
      return taken(buyProvisionsHere(state, action.quantity))
    case 'medicine':
      return taken(buyMedicineHere(state, action.quantity))
    case 'charges':
      return taken(buyChargesHere(state, action.quantity))
    case 'fill-stores':
      return taken(fillStoresHere(state))
    case 'repair':
      return taken(repairHere(state, action.points))
    case 'steer':
      return taken(setCourse(state, action.destination, raceMidDay(state, action.hour)))
    case 'anchor':
      return state.voyage ? dropAnchor(state, raceMidDay(state, action.hour)) : undefined
    case 'wait':
      return state.voyage ? undefined : passDay(state).state
    case 'sail':
      return state.voyage ? sailDay(state).state : undefined
    case 'finish':
      return state
  }
}

/** What the race remembers of a deal: where goods came from, and the best cargo so far. */
const noteDeal = (race: Race, before: GameState, reached: GameState, action: RaceAction): Race => {
  const portId = dockedPort(before)
  if (!portId) return race
  if (action.kind === 'buy')
    return { ...race, boughtIn: { ...race.boughtIn, [action.goodId]: portId } }
  if (action.kind !== 'sell') return race
  const { goodId, quantity } = action
  const cost = before.player.cargo[goodId].averageCost * quantity
  const profit =
    (race.soldHere[goodId] ?? 0) + reached.player.gold - before.player.gold - cost
  const sold = { ...race, soldHere: { ...race.soldHere, [goodId]: profit } }
  const from = race.boughtIn[goodId]
  if (!from || from === portId || profit <= (race.best?.profit ?? 0)) return sold
  return { ...sold, best: { goodId, from, to: portId, profit } }
}

/**
 * The race takes note of a command and what came of it. The captain learns
 * nothing on the way: no experience, no skills, no achievements.
 */
export const noteRaceAction = (
  before: GameState,
  reached: GameState,
  action: RaceAction,
): GameState => {
  const race = before.regatta
  if (!race || race.isOver) return before
  const { deeds: _unsung, ...rest } = reached
  const isNewDay = reached.day > before.day
  const dealt = noteDeal(race, before, reached, action)
  const hour =
    action.kind === 'steer' || action.kind === 'anchor'
      ? Math.min(1, Math.max(race.hour, action.hour))
      : race.hour
  const isOver = action.kind === 'finish' || raceDaysLeft(race, reached.day) === 0
  return {
    ...rest,
    career: before.career,
    regatta: {
      ...dealt,
      journal: [...race.journal, action],
      hour: isNewDay ? 0 : hour,
      ...(isNewDay && { wealth: [...race.wealth, wealthOf(reached)] }),
      ...(action.kind === 'steer' && { soldHere: {} }),
      ...(isOver && { isOver: true as const }),
    },
  }
}

/** One command carried out in a race; undefined when the rules do not allow it. */
export const raceStep = (state: GameState, action: RaceAction): GameState | undefined => {
  if (!state.regatta || state.regatta.isOver) return undefined
  const reached = carriedOut(state, action)
  return reached && noteRaceAction(state, reached, action)
}

/** Sails a race again from its list of commands; undefined if any of them was not allowed. */
export const replayRace = (week: number, journal: readonly RaceAction[]): GameState | undefined => {
  let state: GameState | undefined = createRace(week)
  for (const action of journal) {
    state = raceStep(state, action)
    if (!state) return undefined
  }
  return state
}
