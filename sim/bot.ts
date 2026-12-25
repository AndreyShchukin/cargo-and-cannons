/* Headless balance bot: plays the real engine (src/state/game.ts) with simple policies. */
import { GOOD_IDS, type GoodId } from '../src/data/goods.ts'
import type { SkillId } from '../src/data/skills.ts'
import { freePoints } from '../src/engine/career.ts'
import {
  OPEN_PORT_IDS,
  PORTS,
  pricingAt,
  targetStock,
  tradedGoods,
  type PortId,
} from '../src/data/ports.ts'
import type { RegionId } from '../src/data/regions.ts'
import { isColonialPort } from '../src/data/licences.ts'
import { RATIONS_PER_BARREL, BARREL_PRICE } from '../src/data/supplies.ts'
import { SHIP_TYPES, SHIPYARD_TYPES, CANNON_PRICE, type ShipTypeId } from '../src/data/ships.ts'
import { WORKSHOPS, WAREHOUSE_CAPACITY, type WorkshopId } from '../src/data/workshops.ts'
import { OFFICERS, SAILOR_HIRE_PRICE, SAILOR_WAGE } from '../src/data/crew.ts'
import { unitPrice } from '../src/engine/market.ts'
import { tradeTerms, officersInTavern, sailorsLeft, dailyWages } from '../src/engine/crew.ts'
import { travelDays } from '../src/engine/travel.ts'
import {
  orderDeposit,
  tradeInValue,
  shipDeal,
  repairCost,
  dailyUpkeep,
} from '../src/engine/shipyard.ts'
import { ordersAt, type Battle, type Order } from '../src/engine/battle.ts'
import { freeHoldSpace, totalUnits } from '../src/engine/trade.ts'
import {
  buyCannonsHere,
  buyGoods,
  buyShipHere,
  commandBarHere,
  buyWorkshopHere,
  closeEncounter,
  collectShipHere,
  createGame,
  dockedPort,
  fightEncounter,
  fightRoundHere,
  fillStoresHere,
  fleeEncounter,
  hireOfficerHere,
  hireSailorsHere,
  learnSkillHere,
  orderShipHere,
  passDay,
  payOffEncounter,
  planVoyage,
  repairHere,
  sailDay,
  sellGoods,
  setCourse,
  storeGoodsHere,
  takeGoodsHere,
  toPort,
  type GameState,
  type Location,
} from '../src/state/game.ts'

export type PiratePolicy = 'flee' | 'pay' | 'fight' | 'smart'
/** How the bot fights: keep the range and fire, run, close and board, or anything at random. */
export type TacticPolicy = 'gunner' | 'runner' | 'brawler' | 'random'

export type Policy = {
  name: string
  pirates: PiratePolicy
  tactic: TacticPolicy
  upgrade: boolean
  /** Share of gun ports to fill with cannons. */
  cannons: number
  officers: boolean
  workshops: WorkshopId[]
  /** Stay in this workshop's port forever, pressing "wait a day". */
  lazy?: WorkshopId
  noPirates?: boolean
  /** Restrict trading to these ports (e.g. a naive fixed loop). */
  ports?: PortId[]
  /** Plan with last-seen prices (or the port's normal stock if never seen), like a real player. */
  seen?: boolean
  myopic?: boolean
  /** Trading regions the bot sails to (default Europe, plus the Atlantic isles for ocean-going ships). */
  regions?: RegionId[]
  /** Also buy warships (the galleon, the galleass) when they carry more. */
  allowWar?: boolean
  /** Skills to spend points on, in this order, rank by rank, as soon as each opens. */
  skills?: readonly SkillId[]
  /** Units aboard that are bound for the island and never sold. */
  keep?: Partial<Record<GoodId, number>>
  /** Goes after the rare adventures; without it they are left alone. */
  adventurer?: Adventurer
}

/** What a bot does about treasure maps, sea beasts and ghost ships. */
export type Adventurer = {
  /** After every day under way: deals with whatever has come up out of the sea. */
  meet: (state: GameState) => GameState
  /** On arrival: sells and delivers what the adventures brought, listens to old sailors. */
  call: (state: GameState) => GameState
  /** Where the adventure in hand leads: a spot at sea to stop at on the way, or a port to go to next. */
  goal: (state: GameState) => Location | undefined
  /** At anchor on that spot. */
  work: (state: GameState) => GameState
}

export type Stats = {
  seaDays: number
  waitDays: number
  voyages: number
  encounters: number
  fled: number
  fleeFailed: number
  paid: number
  paidGold: number
  battles: Record<string, number>
  storms: number
  wrecks: number
  sickness: number
  fairWind: number
  repairSpent: number
  wagesAndUpkeep: number
  tradeProfit: number
  workshopProfit: number
  ships: { day: number; type: ShipTypeId; how: string }[]
  workshopsBought: { day: number; id: WorkshopId }[]
  netWorth: { day: number; value: number; gold: number }[]
  routeCount: Record<string, number>
  goodCount: Record<string, number>
  broke: boolean
  /** Days that going out to an adventure's spot cost, over sailing straight to the next port. */
  detours: { day: number; days: number }[]
}

// --- distances, each found when first asked for (pathfinding is the slow part) ---
const DIST = new Map<string, number>()
const distanceFrom = (a: PortId, b: PortId): number => {
  const key = `${a}>${b}`
  const known = DIST.get(key)
  if (known !== undefined) return known
  const plan = planVoyage({ ...createGame(1), location: toPort(a) }, toPort(b))
  const distance = plan ? plan.path.distance : 1e9
  DIST.set(key, distance)
  return distance
}
export const daysBetween = (a: PortId, b: PortId, speed: number): number =>
  travelDays(distanceFrom(a, b), speed)

const must = (o: { ok: true; state: GameState } | { ok: false; error: string }, s: GameState) =>
  o.ok ? o.state : s

export const netWorth = (s: GameState): number => {
  let v = s.player.gold + tradeInValue(s.ship) + s.ship.cannons * CANNON_PRICE * 0.5
  for (const w of s.estate.workshops) v += WORKSHOPS[w].price * 0.5
  if (s.order) v += s.order.paid
  // cargo at cost
  for (const g of GOOD_IDS) v += s.player.cargo[g].quantity * s.player.cargo[g].averageCost
  return Math.round(v)
}

/** Ducats a day the ship costs at sea: wages, upkeep and the crew's food. */
const runningCost = (s: GameState): number =>
  dailyWages(s.crew) +
  dailyUpkeep(s.ship.type, 1) +
  (s.crew.sailors * BARREL_PRICE) / RATIONS_PER_BARREL

/** Ports the bot will trade at: open, in its regions, and no closed colony. */
const portsFor = (s: GameState, p: Policy): readonly PortId[] => {
  if (p.ports) return p.ports
  const regions: RegionId[] =
    p.regions ?? (SHIP_TYPES[s.ship.type].oceanGoing ? ['europe', 'atlantic'] : ['europe'])
  return OPEN_PORT_IDS.filter((id) => regions.includes(PORTS[id].region) && !isColonialPort(id))
}

type Plan = {
  dest: PortId
  buys: Partial<Record<GoodId, number>>
  profit: number
  days: number
  score?: number
}

/** Greedy unit-by-unit fill of the hold for one destination, with perfect price knowledge. */
const planFor = (
  s: GameState,
  here: PortId,
  dest: PortId,
  budget: number,
  space: number,
  seen = false,
): Plan => {
  const terms = tradeTerms(s.crew)
  const from = s.market[here]
  const to = seen
    ? (s.seenMarkets[dest]?.stocks ??
      (Object.fromEntries(GOOD_IDS.map((g) => [g, targetStock(dest, g)])) as typeof from))
    : s.market[dest]
  const bought: Record<string, number> = {}
  let profit = 0
  let spent = 0
  const sold = new Set(tradedGoods(dest))
  const goods = tradedGoods(here).filter((g) => sold.has(g))
  const lot = Math.max(1, Math.floor(space / 100))
  for (let n = 0; n + lot <= space; n += lot) {
    let best: GoodId | undefined
    let bestGain = 0
    let bestCost = 0
    for (const g of goods) {
      const k = bought[g] ?? 0
      if (from[g] - k - lot < 1) continue
      const cost =
        unitPrice(g, from[g] - k - lot, pricingAt(here, g)) * (1 - terms.buyDiscount) * lot
      const gain =
        unitPrice(g, to[g] + k + lot, pricingAt(dest, g)) * (1 - terms.spread) * lot - cost
      if (gain > bestGain) {
        bestGain = gain
        best = g
        bestCost = cost
      }
    }
    if (!best || spent + bestCost > budget) break
    bought[best] = (bought[best] ?? 0) + lot
    profit += bestGain
    spent += bestCost
  }
  const days = daysBetween(here, dest, s.shipSpeed)
  return { dest, buys: bought, profit: profit - days * runningCost(s), days }
}

const tacticFor = (p: TacticPolicy, battle: Battle, r: () => number): Order => {
  const { range } = battle
  switch (p) {
    case 'gunner':
      return range === 'alongside' ? 'open' : 'round'
    case 'runner':
      return range === 'far' ? 'flee' : 'open'
    case 'brawler':
      return range === 'far' ? 'close' : range === 'near' ? 'grape' : 'board'
    case 'random': {
      const orders = ordersAt(range)
      return orders[Math.floor(r() * orders.length)] ?? 'round'
    }
  }
}

const resolveEncounter = (s: GameState, p: Policy, st: Stats, r: () => number): GameState => {
  st.encounters++
  let choice: PiratePolicy = p.pirates
  if (choice === 'smart') choice = s.ship.cannons >= 6 ? 'fight' : 'flee'
  if (choice === 'pay') {
    const before = s.player.gold
    s = must(payOffEncounter(s), s)
    st.paid++
    st.paidGold += before - s.player.gold
    return s
  }
  if (choice === 'flee') {
    const o = fleeEncounter(s)
    if (o.ok && o.escaped) {
      st.fled++
      return o.state
    }
    st.fleeFailed++
    s = must(o, s)
  } else s = must(fightEncounter(s), s)
  while (s.encounter?.battle && !s.encounter.battle.end) {
    s = must(fightRoundHere(s, tacticFor(p.tactic, s.encounter.battle, r)), s)
  }
  const end = s.encounter?.battle?.end ?? 'none'
  st.battles[end] = (st.battles[end] ?? 0) + 1
  return closeEncounter(s)
}

/** Sail to a port day by day, dealing with whatever the sea throws. */
const voyage = (s0: GameState, to: Location, p: Policy, st: Stats, r: () => number): GameState => {
  const set = setCourse(s0, to)
  if (!set.ok) return s0
  let s = set.state
  st.voyages++
  for (let i = 0; i < 400; i++) {
    const before = s.player.gold
    const out = sailDay(s)
    s = out.state
    if (p.noPirates) {
      const { encounter: _ignored, ...safe } = s
      s = { ...safe, quietUntil: 1e9 }
    }
    st.seaDays++
    st.wagesAndUpkeep += Math.max(0, before - s.player.gold)
    const ev = out.event?.kind
    if (ev === 'storm') st.storms++
    if (ev === 'wreck') st.wrecks++
    if (ev === 'sickness') st.sickness++
    if (ev === 'fair-wind') st.fairWind++
    if (s.encounter) s = resolveEncounter(s, p, st, r)
    if (p.adventurer && !out.arrived) s = p.adventurer.meet(s)
    if (out.arrived) break
  }
  return s
}

const sellAll = (s: GameState, st: Stats, keep: Policy['keep'] = {}): GameState => {
  for (const g of GOOD_IDS) {
    const q = s.player.cargo[g].quantity - (keep[g] ?? 0)
    if (q <= 0) continue
    const o = sellGoods(s, g, q)
    if (o.ok) {
      st.tradeProfit += o.profit
      s = o.state
    }
  }
  return s
}

/** Ships the bot would like: more hold-days per ducat. */
const shipScore = (t: ShipTypeId) => SHIP_TYPES[t].hold * SHIP_TYPES[t].speed

/** Gold kept after buying a ship: a cargo, and her crew hired and paid for a month at sea. */
const reserveFor = (t: ShipTypeId) =>
  Math.max(1500, SHIP_TYPES[t].hold * 25) +
  SHIP_TYPES[t].crew.min * (SAILOR_HIRE_PRICE + 30 * SAILOR_WAGE)

const tendShip = (s: GameState, here: PortId, p: Policy, st: Stats): GameState => {
  // provisions, medicine and gun charges: without them the crew starves at sea
  const filled = fillStoresHere(s)
  if (filled.ok) s = filled.state
  // repair
  const spec = SHIP_TYPES[s.ship.type]
  if (s.ship.hull < spec.hull * 0.75) {
    const cost = repairCost(s.ship)
    const o = repairHere(s)
    if (o.ok) {
      st.repairSpent += Math.min(cost, s.player.gold - o.state.player.gold)
      s = o.state
    }
  }
  // upgrade
  if (p.upgrade) {
    const cur = shipScore(s.ship.type)
    const order = s.order
    const affordable =
      order &&
      s.player.gold - (SHIP_TYPES[order.type].price - order.paid - tradeInValue(s.ship)) >=
        reserveFor(order.type) / 2
    if (order && order.portId === here && s.day >= order.readyDay && affordable) {
      const o = collectShipHere(s)
      if (o.ok) {
        s = o.state
        st.ships.push({ day: s.day, type: s.ship.type, how: 'order' })
      }
    }
    const inStock = s.yards[here].stock
      .filter((t) => shipScore(t) > cur * 1.15 && (p.allowWar || SHIP_TYPES[t].role !== 'war'))
      .filter((t) => !commandBarHere(s, here, t))
      .filter((t) => s.player.gold - shipDeal(s.ship, t).due >= reserveFor(t))
      .sort((a, b) => shipScore(b) - shipScore(a))
    const pick = inStock[0]
    if (pick && !(s.order && shipScore(s.order.type) >= shipScore(pick))) {
      const o = buyShipHere(s, pick)
      if (o.ok) {
        s = o.state
        st.ships.push({ day: s.day, type: pick, how: 'yard' })
      }
    }
    if (!s.order) {
      const types: readonly ShipTypeId[] = SHIPYARD_TYPES[here]
      const want = types
        .filter(
          (t) =>
            shipScore(t) > shipScore(s.ship.type) * 1.3 &&
            (p.allowWar || SHIP_TYPES[t].role !== 'war') &&
            !commandBarHere(s, here, t),
        )
        .filter(
          (t) =>
            s.player.gold >= orderDeposit(t) + 1500 &&
            netWorth(s) >= SHIP_TYPES[t].price * 0.8 + reserveFor(t) * 0.5,
        )
        .sort((a, b) => shipScore(b) - shipScore(a))[0]
      if (want) s = must(orderShipHere(s, want), s)
    }
  }
  // crew to minimum
  const min = SHIP_TYPES[s.ship.type].crew.min
  if (s.crew.sailors < min) {
    const n = Math.min(min - s.crew.sailors, sailorsLeft(s.crew, here, s.day))
    if (n > 0) s = must(hireSailorsHere(s, n), s)
  }
  if (p.officers) {
    for (const off of officersInTavern(here, s.day))
      if (!s.crew[off.role] && s.player.gold > 2500 + OFFICERS[off.role].wage * 10)
        s = must(hireOfficerHere(s, off.role), s)
  }
  // cannons
  const wantGuns = Math.floor(SHIP_TYPES[s.ship.type].gunPorts * p.cannons)
  if (s.ship.cannons < wantGuns) {
    const n = Math.min(wantGuns - s.ship.cannons, Math.floor((s.player.gold - 1500) / CANNON_PRICE))
    if (n > 0) s = must(buyCannonsHere(s, n), s)
  }
  return s
}

const tendWorkshops = (s: GameState, here: PortId, p: Policy, st: Stats): GameState => {
  for (const id of p.workshops) {
    const w = WORKSHOPS[id]
    if (w.portId !== here) continue
    if (!s.estate.workshops.includes(id) && s.player.gold >= w.price + 2500) {
      const o = buyWorkshopHere(s, id)
      if (o.ok) {
        s = o.state
        st.workshopsBought.push({ day: s.day, id })
      }
    }
    if (!s.estate.workshops.includes(id)) continue
    const wh = s.estate.warehouses[here]
    if (!wh) continue
    // take output, sell it here
    const made = wh[w.output].quantity
    if (made > 0) {
      s = must(
        takeGoodsHere(
          s,
          w.output,
          Math.min(made, s.player.holdCapacity - totalUnits(s.player.cargo)),
        ),
        s,
      )
      const q = s.player.cargo[w.output].quantity
      const o = sellGoods(s, w.output, q)
      if (o.ok) {
        st.workshopProfit += o.profit
        s = o.state
      }
    }
    // stock up input to fill the warehouse
    const wh2 = s.estate.warehouses[here]!
    const free = WAREHOUSE_CAPACITY - totalUnits(wh2)
    const space = s.player.holdCapacity - totalUnits(s.player.cargo)
    let q = Math.min(free, space)
    while (q > 0) {
      const o = buyGoods(s, w.inputs[0].goodId, q)
      if (o.ok) {
        s = must(storeGoodsHere(o.state, w.inputs[0].goodId, q), o.state)
        break
      }
      q = Math.floor(q * 0.8)
    }
  }
  return s
}

export const newStats = (): Stats => ({
  seaDays: 0,
  waitDays: 0,
  voyages: 0,
  encounters: 0,
  fled: 0,
  fleeFailed: 0,
  paid: 0,
  paidGold: 0,
  battles: {},
  storms: 0,
  wrecks: 0,
  sickness: 0,
  fairWind: 0,
  repairSpent: 0,
  wagesAndUpkeep: 0,
  tradeProfit: 0,
  workshopProfit: 0,
  ships: [],
  workshopsBought: [],
  netWorth: [],
  routeCount: {},
  goodCount: {},
  broke: false,
  detours: [],
})

/** Every free point goes to the first skill on the bot's list that can take another rank. */
const spendPoints = (s: GameState, p: Policy): GameState => {
  let state = s
  for (let guard = 0; guard < 61 && freePoints(state.career) > 0; guard++) {
    const learnt = (p.skills ?? [])
      .map((skill) => learnSkillHere(state, skill))
      .find((outcome) => outcome.ok)
    if (!learnt?.ok) break
    state = learnt.state
  }
  return state
}

export const play = (seed: number, p: Policy, maxDays: number, start?: GameState) => {
  let s = start ?? createGame(seed)
  if (p.noPirates) s = { ...s, quietUntil: 1e9 }
  const st = newStats()
  let x = seed * 9301 + 49297
  const r = () => ((x = (x * 9301 + 49297) % 233280), x / 233280)
  const marks = [10, 20, 30, 45, 60, 90, 120, 180, 240, 365, 500, 730]
  let mi = 0
  const record = () => {
    while (mi < marks.length && s.day >= marks[mi]!) {
      st.netWorth.push({ day: marks[mi]!, value: netWorth(s), gold: s.player.gold })
      mi++
    }
  }
  let guard = 0
  while (s.day < maxDays && guard++ < 5000) {
    const here = dockedPort(s)
    if (!here) break
    s = sellAll(s, st, p.keep)
    if (p.adventurer) s = p.adventurer.call(s)
    s = spendPoints(s, p)
    s = tendWorkshops(s, here, p, st)
    s = tendShip(s, here, p, st)
    record()
    if (p.lazy) {
      const before = s.player.gold
      s = passDay(s).state
      st.waitDays++
      st.wagesAndUpkeep += Math.max(0, before - s.player.gold)
      continue
    }
    const space = freeHoldSpace(s.player)
    const budget = Math.max(0, s.player.gold - 300)
    const allowed = portsFor(s, p)
    const goal = p.adventurer?.goal(s)
    const bound = goal?.kind === 'port' && goal.portId !== here ? goal.portId : undefined
    const ports = bound ? [bound] : allowed.filter((d) => d !== here)
    let plans = ports.map((d) => {
      const leg = planFor(s, here, d, budget, space, p.seen)
      if (p.myopic) return leg
      // look one leg further: what could be carried on from there
      const next = allowed
        .filter((e) => e !== d)
        .map((e) => planFor(s, d, e, budget + leg.profit, s.player.holdCapacity, p.seen))
        .sort((a, b) => b.profit / b.days - a.profit / a.days)[0]
      const two = next ? (leg.profit + next.profit) / (leg.days + next.days) : 0
      return { ...leg, score: Math.max(leg.profit / leg.days, two) }
    })
    // a ready order pulls the ship to its yard
    if (s.order && s.day + 5 >= s.order.readyDay && s.order.portId !== here) {
      const due = SHIP_TYPES[s.order.type].price - s.order.paid - tradeInValue(s.ship)
      const toYard = plans.find((x) => x.dest === s.order!.portId)
      if (toYard && s.player.gold + toYard.profit >= due)
        plans = plans.filter((x) => x.dest === s.order!.portId)
    }
    // workshops pull the ship home every so often
    const best = plans.sort(
      (a, b) => (b.score ?? b.profit / b.days) - (a.score ?? a.profit / a.days),
    )[0]!
    for (const [g, q] of Object.entries(best.buys)) {
      const o = buyGoods(s, g as GoodId, q!)
      if (o.ok) s = o.state
      st.goodCount[`${g}:${here}>${best.dest}`] =
        (st.goodCount[`${g}:${here}>${best.dest}`] ?? 0) + q!
    }
    st.routeCount[`${here}>${best.dest}`] = (st.routeCount[`${here}>${best.dest}`] ?? 0) + 1
    const dayBefore = s.day
    if (goal?.kind === 'sea') {
      s = voyage(s, goal, p, st, r)
      if (s.location.kind === 'sea' && !s.voyage) s = p.adventurer?.work(s) ?? s
    }
    s = voyage(s, toPort(best.dest), p, st, r)
    if (goal?.kind === 'sea')
      st.detours.push({ day: dayBefore, days: s.day - dayBefore - Math.ceil(best.days) })
    // could not sail (no crew, no food): wait a day rather than spin in port
    if (s.day === dayBefore) {
      s = passDay(s).state
      st.waitDays++
    }
    if (s.player.gold <= 0 && netWorth(s) < 200) st.broke = true
  }
  record()
  return { state: s, stats: st }
}
