import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { GOOD_IDS, GOODS, type GoodId } from '../src/data/goods.ts'
import { ISLAND_POSITION } from '../src/data/island.ts'
import { tradedGoods, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { levelOf } from '../src/engine/career.ts'
import { freeHoldSpace } from '../src/engine/trade.ts'
import { travelDays } from '../src/engine/travel.ts'
import {
  buyGoods,
  createGame,
  dockedPort,
  fillStoresHere,
  hireSailorsHere,
  planVoyage,
  sailDay,
  sellGoods,
  setCourse,
  skilledSpeed,
  type GameState,
  type Location,
} from '../src/state/game.ts'
import { play, type Policy } from './bot.ts'

/** What the captains of village.sim.ts and town.sim.ts share: the trade around the island and the runs to it. */

export const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: true,
  cannons: 0,
  officers: true,
  workshops: [],
  noPirates: true,
}
export const settled: Policy = { ...trader, upgrade: false }
/** Where the captain trades while the island waits: within reach of it, with wood, grain and salt. */
export const HOME_PORTS: PortId[] = ['madeira', 'lisbon', 'seville']

/** Goods for the island, and how many units of each. */
export type Wants = Partial<Record<GoodId, number>>

/** Share of the gold one port call may cost. */
const GOLD_SHARE = 0.4

/** A captain of this level, who has played on for two months to buy the ship the title opens; CACHE=dir keeps the game. */
export const captainOf = (level: number, seed: number): GameState => {
  const file = process.env.CACHE && `${process.env.CACHE}/l${level}-${seed}.json`
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as GameState
  let state = createGame(seed, { startPort: 'lisbon' })
  while (levelOf(state.career) < level) state = play(seed, trader, state.day + 10, state).state
  // Time to buy the ship the new title opens.
  state = play(seed, trader, state.day + 60, state).state
  if (file) writeFileSync(file, JSON.stringify(state))
  return state
}

/** SHIP=fluyt puts the captain on another deck, fully manned, for the same money. */
export const withShip = (state: GameState): GameState => {
  const type = process.env.SHIP as ShipTypeId | undefined
  if (!type) return state
  const spec = SHIP_TYPES[type]
  const crew = { ...state.crew, sailors: spec.crew.min + 2 }
  return {
    ...state,
    crew,
    ship: { ...state.ship, type, hull: spec.hull, cannons: 0 },
    player: { ...state.player, holdCapacity: spec.hold },
    shipSpeed: skilledSpeed(state.career, crew, type),
  }
}

/** Sails there with no pirate about; `onDay` sees every day under way. */
export const sail = (
  start: GameState,
  to: Location,
  onDay?: (state: GameState) => void,
): GameState => {
  const set = setCourse(start, to)
  if (!set.ok) throw new Error(set.error)
  let state = set.state
  for (let day = 0; state.voyage; day++) {
    if (day > 150) throw new Error('adrift')
    const { encounter: _, ...safe } = sailDay(state).state
    state = { ...safe, quietUntil: 1e9 }
    onDay?.(state)
  }
  return state
}

export const missing = (state: GameState, wants: Wants): [GoodId, number][] =>
  (Object.entries(wants) as [GoodId, number][])
    .map(([goodId, units]): [GoodId, number] => [
      goodId,
      units - state.player.cargo[goodId].quantity,
    ])
    .filter(([, units]) => units > 0)

/** Buys what the island needs and this port sells, at no more than `dearest` times the usual price. */
export const shop = (start: GameState, wants: Wants, dearest = 1.7): GameState => {
  const portId = dockedPort(start)
  if (!portId) return start
  const least = start.player.gold * (1 - GOLD_SHARE)
  let state = start
  for (const [goodId, units] of missing(state, wants)) {
    if (!tradedGoods(portId).includes(goodId)) continue
    for (let n = Math.min(units, freeHoldSpace(state.player)); n > 0; n -= 5) {
      const bought = buyGoods(state, goodId, n)
      if (!bought.ok || bought.state.player.gold < least) continue
      if (state.player.gold - bought.state.player.gold > n * GOODS[goodId].basePrice * dearest)
        continue
      state = bought.state
      break
    }
  }
  return state
}

/** Clears the hold of all but what the island is to get. */
export const sellRest = (start: GameState, wants: Wants): GameState => {
  let state = start
  for (const goodId of GOOD_IDS) {
    const units = state.player.cargo[goodId].quantity - (wants[goodId] ?? 0)
    if (units <= 0) continue
    const sold = sellGoods(state, goodId, units)
    if (sold.ok) state = sold.state
  }
  return state
}

/** Near home the captain calls where the missing goods are sold, and nowhere else; `far` ports only for what home lacks. */
export const errandPorts = (
  state: GameState,
  wants: Wants,
  far: readonly PortId[] = [],
): PortId[] => {
  const here = dockedPort(state)
  const abroad = far.filter(
    (id) =>
      id !== here &&
      missing(state, wants).some(
        ([goodId]) =>
          tradedGoods(id).includes(goodId) &&
          !HOME_PORTS.some((port) => tradedGoods(port).includes(goodId)),
      ),
  )
  if (abroad[0]) return [abroad[0]]
  const sellers = HOME_PORTS.filter(
    (id) =>
      id !== here && missing(state, wants).some(([goodId]) => tradedGoods(id).includes(goodId)),
  )
  const rare = sellers.filter((id) =>
    missing(state, wants).some(
      ([goodId]) => HOME_PORTS.filter((port) => tradedGoods(port).includes(goodId))[0] === id,
    ),
  )
  const chosen = rare.length > 0 ? rare : sellers
  return chosen.length > 0 ? chosen : HOME_PORTS
}

/** Food and hands for the run. */
export const fitOut = (start: GameState): GameState => {
  const filled = fillStoresHere(start)
  const state = filled.ok ? filled.state : start
  const short = SHIP_TYPES[state.ship.type].crew.min + 2 - state.crew.sailors
  for (let n = short; n > 0; n--) {
    const hired = hireSailorsHere(state, n)
    if (hired.ok) return hired.state
  }
  return state
}

export const isManned = ({ ship, crew }: GameState): boolean =>
  crew.sailors >= SHIP_TYPES[ship.type].crew.min

export const daysToIsland = (state: GameState): number => {
  const plan = planVoyage(state, { kind: 'sea', at: ISLAND_POSITION })
  return plan ? travelDays(plan.path.distance, state.shipSpeed) : Infinity
}
