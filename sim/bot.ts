/* Headless balance bot: plays the real engine (src/state/game.ts) with simple policies. */
import { GOOD_IDS, type GoodId } from '../src/data/goods.ts'
import { PORT_IDS, pricingAt, targetStock, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES, SHIPYARD_TYPES, CANNON_PRICE, type ShipTypeId } from '../src/data/ships.ts'
import { WORKSHOPS, WAREHOUSE_CAPACITY, type WorkshopId } from '../src/data/workshops.ts'
import { OFFICERS } from '../src/data/crew.ts'
import { unitPrice } from '../src/engine/market.ts'
import { tradeTerms, officerInTavern, sailorsLeft } from '../src/engine/crew.ts'
import { travelDays } from '../src/engine/travel.ts'
import { orderDeposit, tradeInValue, shipDeal, repairCost } from '../src/engine/shipyard.ts'
import { ordersAt, type Battle, type Order } from '../src/engine/battle.ts'
import { totalUnits } from '../src/engine/trade.ts'
import {
  buyCannonsHere,
  buyGoods,
  buyShipHere,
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
}

// --- distances, cached once (pathfinding is the slow part) ---
let DIST: Record<string, number> | undefined
const distances = (): Record<string, number> => {
  if (DIST) return DIST
  const d: Record<string, number> = {}
  const g = createGame(1)
  for (const a of PORT_IDS)
    for (const b of PORT_IDS) {
      if (a === b) continue
      const p = planVoyage({ ...g, location: toPort(a) }, toPort(b))
      d[`${a}>${b}`] = p ? p.path.distance : 1e9
    }
  DIST = d
  return d
}
export const daysBetween = (a: PortId, b: PortId, speed: number): number =>
  travelDays(distances()[`${a}>${b}`] ?? 1e9, speed)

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
  for (let n = 0; n < space; n++) {
    let best: GoodId | undefined
    let bestGain = 0
    let bestCost = 0
    for (const g of GOOD_IDS) {
      const k = bought[g] ?? 0
      if (from[g] - k - 1 < 1) continue
      const cost = unitPrice(g, from[g] - k - 1, pricingAt(here, g)) * (1 - terms.buyDiscount)
      const gain = unitPrice(g, to[g] + k + 1, pricingAt(dest, g)) * (1 - terms.spread) - cost
      if (gain > bestGain) {
        bestGain = gain
        best = g
        bestCost = cost
      }
    }
    if (!best || spent + bestCost > budget) break
    bought[best] = (bought[best] ?? 0) + 1
    profit += bestGain
    spent += bestCost
  }
  return { dest, buys: bought, profit, days: daysBetween(here, dest, s.shipSpeed) }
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
const voyage = (s0: GameState, dest: PortId, p: Policy, st: Stats, r: () => number): GameState => {
  const set = setCourse(s0, toPort(dest))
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
    if (out.arrived) break
  }
  return s
}

const sellAll = (s: GameState, st: Stats): GameState => {
  for (const g of GOOD_IDS) {
    const q = s.player.cargo[g].quantity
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

const reserveFor = (t: ShipTypeId) => Math.max(1500, SHIP_TYPES[t].hold * 25)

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
    if (s.order && s.order.portId === here && s.day >= s.order.readyDay) {
      const o = collectShipHere(s)
      if (o.ok) {
        s = o.state
        st.ships.push({ day: s.day, type: s.ship.type, how: 'order' })
      }
    }
    const inStock = s.yards[here].stock
      .filter((t) => shipScore(t) > cur * 1.15 && SHIP_TYPES[t].role !== 'war')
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
        .filter((t) => shipScore(t) > shipScore(s.ship.type) * 1.3 && SHIP_TYPES[t].role !== 'war')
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
    const off = officerInTavern(here, s.day)
    if (off && !s.crew[off.role] && s.player.gold > 2500 + OFFICERS[off.role].wage * 10)
      s = must(hireOfficerHere(s), s)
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
      const o = buyGoods(s, w.input, q)
      if (o.ok) {
        s = must(storeGoodsHere(o.state, w.input, q), o.state)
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
})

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
    s = sellAll(s, st)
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
    const space = s.player.holdCapacity - totalUnits(s.player.cargo)
    const budget = Math.max(0, s.player.gold - 300)
    const ports = (p.ports ?? PORT_IDS).filter((d) => d !== here)
    let plans = ports.map((d) => {
      const leg = planFor(s, here, d, budget, space, p.seen)
      if (p.myopic) return leg
      // look one leg further: what could be carried on from there
      const next = (p.ports ?? PORT_IDS)
        .filter((e) => e !== d)
        .map((e) => planFor(s, d, e, budget + leg.profit, s.player.holdCapacity, p.seen))
        .sort((a, b) => b.profit / b.days - a.profit / a.days)[0]
      const two = next ? (leg.profit + next.profit) / (leg.days + next.days) : 0
      return { ...leg, score: Math.max(leg.profit / leg.days, two) }
    })
    // a ready order pulls the ship to its yard
    if (s.order && s.day + 5 >= s.order.readyDay && s.order.portId !== here) {
      const due = SHIP_TYPES[s.order.type].price - s.order.paid - tradeInValue(s.ship)
      if (s.player.gold + plans.find((x) => x.dest === s.order!.portId)!.profit >= due)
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
    s = voyage(s, best.dest, p, st, r)
    if (s.player.gold <= 0 && netWorth(s) < 200) st.broke = true
  }
  record()
  return { state: s, stats: st }
}
