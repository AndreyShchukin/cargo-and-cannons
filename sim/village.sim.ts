import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { GOOD_IDS, GOODS, type GoodId } from '../src/data/goods.ts'
import { CAMP_PEOPLE, ISLAND_POSITION, VILLAGE_BUILDING_IDS } from '../src/data/island.ts'
import { tradedGoods, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { MARKET_GOOD_IDS } from '../src/data/village.ts'
import { levelOf } from '../src/engine/career.ts'
import {
  createIsland,
  dailyGrain,
  grainRoom,
  grainWanted,
  isBuilt,
  lacking,
  type Island,
} from '../src/engine/island.ts'
import { settlerCount } from '../src/engine/settlers.ts'
import { freeHoldSpace } from '../src/engine/trade.ts'
import { requestNow, townGoals, type Village } from '../src/engine/village.ts'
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
  toPort,
  type GameState,
  type Location,
} from '../src/state/game.ts'
import { giveGrain, giveToBuilding, landOnIsland } from '../src/state/island.ts'
import {
  boardSettlers,
  decideBoat,
  foundVillage,
  meetRequest,
  sellInVillage,
  settlersHere,
} from '../src/state/village.ts'
import { travelDays } from '../src/engine/travel.ts'
import { netWorth, play, type Policy } from './bot.ts'

// What the village costs a captain of the tenth level: the same trader with and without it.
// npx vitest run --config sim/vitest.config.ts sim/village.sim.ts --silent=false
// SEEDS=1,2; CACHE=dir keeps the games played up to the tenth level; LOG=1 tells of every landing.
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number)
/** Days after which an unfinished village is given up. */
const LIMIT = Number(process.env.LIMIT ?? 420)
/** Days between two landings when nothing presses. */
const GAP = Number(process.env.GAP ?? 30)
/** The farthest port, in days, a run to the island is worth starting from. */
const NEAR = Number(process.env.NEAR ?? 12)
/** Most of the hold that goods for the island may take, and of the gold a port call may cost. */
const HOLD_SHARE = { trading: 0.4, bound: 0.85 }
const GOLD_SHARE = 0.4
/** Days of bread the captain means to leave behind. */
const BREAD_DAYS = 64

const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: true,
  cannons: 0,
  officers: true,
  workshops: [],
  noPirates: true,
}
const settled: Policy = { ...trader, upgrade: false }
/** Where the captain trades while the island waits: within reach of it, with wood, grain and salt. */
const HOME_PORTS: PortId[] = ['madeira', 'lisbon', 'seville']

/** The camp is built and the first winter is over; what that costs is island.sim.ts's question. */
const finishedCamp = (day: number): Island => {
  const built = { given: {}, builtOn: day - 60 }
  return {
    ...createIsland(),
    landedOn: day - 100,
    visitedOn: day - 20,
    grain: 40,
    sites: { well: built, store: built, garden: built },
    wreckTaken: true,
    winter: { endedOn: day - 10, hungryDays: 0 },
    letterRead: true,
  }
}

const tenthLevel = (seed: number): GameState => {
  const file = process.env.CACHE && `${process.env.CACHE}/l10-${seed}.json`
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as GameState
  let state = createGame(seed, { startPort: 'lisbon' })
  while (levelOf(state.career) < 10) state = play(seed, trader, state.day + 10, state).state
  // Time to buy the ship the new title opens.
  state = play(seed, trader, state.day + 60, state).state
  if (file) writeFileSync(file, JSON.stringify(state))
  return state
}

/** SHIP=fluyt puts the captain on another deck, fully manned, for the same money. */
const withShip = (state: GameState): GameState => {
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

const sail = (start: GameState, to: Location): GameState => {
  const set = setCourse(start, to)
  if (!set.ok) throw new Error(set.error)
  let state = set.state
  for (let day = 0; state.voyage; day++) {
    if (day > 150) throw new Error('adrift')
    const { encounter: _, ...safe } = sailDay(state).state
    state = { ...safe, quietUntil: 1e9 }
  }
  return state
}

const villageOf = (state: GameState): Village | undefined => state.island?.village

type Wants = Partial<Record<GoodId, number>>

/** What the island needs by the time the ship gets there, most pressing first, as far as it fits. */
const wantsOf = (state: GameState, isBound: boolean): Wants => {
  const { island } = state
  if (!island) return {}
  const village = island.village
  const request = village && requestNow(village, state.day + 10)
  // By the time the ship is there, some of what the captain last saw will have been eaten.
  const bread = Math.ceil(
    Math.min(grainRoom(island), dailyGrain(island) * BREAD_DAYS) -
      Math.max(0, island.grain - dailyGrain(island) * 5),
  )
  const orders: { goodId: GoodId; units: number }[] = [
    { goodId: 'grain', units: Math.max(0, bread) },
    ...(village ? VILLAGE_BUILDING_IDS.flatMap((id) => lacking(island, id)) : []),
    ...(request ? [request] : []),
  ]
  let room = Math.floor(state.player.holdCapacity * HOLD_SHARE[isBound ? 'bound' : 'trading'])
  const wants: Wants = {}
  for (const { goodId, units } of orders) {
    const taken = Math.min(units, room)
    wants[goodId] = (wants[goodId] ?? 0) + taken
    room -= taken
  }
  return wants
}

const missing = (state: GameState, wants: Wants): [GoodId, number][] =>
  (Object.entries(wants) as [GoodId, number][])
    .map(([goodId, units]): [GoodId, number] => [
      goodId,
      units - state.player.cargo[goodId].quantity,
    ])
    .filter(([, units]) => units > 0)

/** Buys what the island needs and this port sells, at a fair price. */
const shop = (start: GameState, wants: Wants): GameState => {
  const portId = dockedPort(start)
  if (!portId) return start
  const least = start.player.gold * (1 - GOLD_SHARE)
  let state = start
  for (const [goodId, units] of missing(state, wants)) {
    if (!tradedGoods(portId).includes(goodId)) continue
    for (let n = Math.min(units, freeHoldSpace(state.player)); n > 0; n -= 5) {
      const bought = buyGoods(state, goodId, n)
      if (!bought.ok || bought.state.player.gold < least) continue
      if (state.player.gold - bought.state.player.gold > n * GOODS[goodId].basePrice * 1.7) continue
      state = bought.state
      break
    }
  }
  return state
}

/** Clears the hold of all but what the island is to get. */
const sellRest = (start: GameState, wants: Wants): GameState => {
  let state = start
  for (const goodId of GOOD_IDS) {
    const units = state.player.cargo[goodId].quantity - (wants[goodId] ?? 0)
    if (units <= 0) continue
    const sold = sellGoods(state, goodId, units)
    if (sold.ok) state = sold.state
  }
  return state
}

/** Near home the captain calls where the missing goods are sold, and nowhere else. */
const errandPorts = (state: GameState, wants: Wants): PortId[] => {
  const here = dockedPort(state)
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
const fitOut = (start: GameState): GameState => {
  const filled = fillStoresHere(start)
  const state = filled.ok ? filled.state : start
  const short = SHIP_TYPES[state.ship.type].crew.min + 2 - state.crew.sailors
  for (let n = short; n > 0; n--) {
    const hired = hireSailorsHere(state, n)
    if (hired.ok) return hired.state
  }
  return state
}

const isManned = ({ ship, crew }: GameState): boolean =>
  crew.sailors >= SHIP_TYPES[ship.type].crew.min

const daysToIsland = (state: GameState): number => {
  const plan = planVoyage(state, { kind: 'sea', at: ISLAND_POSITION })
  return plan ? travelDays(plan.path.distance, state.shipSpeed) : Infinity
}

/** Everything a captain does ashore. */
const visit = (start: GameState): GameState => {
  let state = landOnIsland(start).state
  state = foundVillage(state, 'Дзвін')
  state = decideBoat(state, 'oath')
  for (const id of VILLAGE_BUILDING_IDS) state = giveToBuilding(state, id)
  state = giveGrain(state)
  state = meetRequest(state)
  for (const goodId of MARKET_GOOD_IDS) state = sellInVillage(state, goodId)
  return state
}

it('what the village costs', () => {
  for (const seed of SEEDS) {
    const start = withShip({ ...tenthLevel(seed), quietUntil: 1e9 })
    let state: GameState = { ...start, island: finishedCamp(start.day) }
    const log = (text: string) => process.env.LOG && console.log(`  day ${state.day}: ${text}`)
    let spent = 0
    let landings = 0
    let calls = 0
    let metGroups = 0
    let founded: number | undefined
    const done: Partial<Record<string, number>> = {}
    let visited = state.day
    while (state.day < start.day + LIMIT) {
      const wants = wantsOf(state, !founded || state.day - visited >= GAP)
      state = sellRest(state, wants)
      const before = state.player.gold
      state = shop(state, wants)
      spent += before - state.player.gold
      const group = settlersHere(state)
      if (group && group.count <= freeHoldSpace(state.player)) {
        state = boardSettlers(state)
        metGroups++
      }
      const { island } = state
      if (!island) throw new Error('no island')
      const days = daysToIsland(state)
      const isHungrySoon = island.grain / dailyGrain(island) < days + 2
      const isLoaded = missing(state, wants).length === 0
      const isLong = state.day - visited > GAP * 1.5
      const isDue = !founded || isHungrySoon || state.day - visited >= GAP
      // Grain first: without it the landing is of no use to hungry people.
      const isWorth = isLoaded || isLong || isHungrySoon || !founded
      const hasGrain =
        state.player.cargo.grain.quantity >= Math.min(20, grainWanted(island)) || isLong
      const ready = isDue && isWorth && hasGrain && days <= NEAR ? fitOut(state) : undefined
      if (ready && isManned(ready)) {
        state = ready
        const people = settlerCount(state.player.settlers)
        state = visit(sail(state, { kind: 'sea', at: ISLAND_POSITION }))
        visited = state.day
        landings++
        founded ??= villageOf(state) && state.day
        const village = villageOf(state)
        log(
          `landed ${people} people, now ${village?.people}, grain ${Math.round(state.island?.grain ?? 0)}/${state.island && grainRoom(state.island)}, requests ${village?.requests.length}, built ${VILLAGE_BUILDING_IDS.filter((id) => state.island && isBuilt(state.island, id)).join(' ')}, lacks ${JSON.stringify(wantsOf(state, true))}, hungry ${state.island?.hungryDays}`,
        )
        state = sail(state, toPort('madeira'))
        calls++
      } else {
        const keep = Object.fromEntries(
          (Object.keys(wants) as GoodId[]).map((id) => [
            id,
            Math.min(wants[id] ?? 0, state.player.cargo[id].quantity),
          ]),
        )
        state = play(
          seed,
          { ...settled, keep, ...(isDue || isLoaded ? { ports: errandPorts(state, wants) } : {}) },
          state.day + 1,
          state,
        ).state
        calls++
      }
      const village = villageOf(state)
      if (!village) continue
      for (const { id, have, need } of townGoals(village))
        if (have >= need) done[id] ??= state.day - (founded ?? 0)
      if (Object.keys(done).length === 3) break
    }
    // The plain trader's worth on the same day, and the day it was first as rich.
    let plain = start
    let caughtUp: number | undefined
    while (plain.day < state.day) {
      plain = play(seed, settled, plain.day + 5, plain).state
      if (netWorth(plain) >= netWorth(state)) caughtUp ??= plain.day
    }
    const village = villageOf(state)
    console.log(
      `seed ${seed}: L10 on day ${start.day} with ${start.ship.type}, worth ${netWorth(start)}; founded after ${(founded ?? 0) - start.day} days; from the founding: buildings ${done.buildings ?? '-'}, people ${done.people ?? '-'} (${metGroups} groups, now ${village?.people} of ${CAMP_PEOPLE}+), requests ${done.requests ?? '-'}; ${landings} landings, ${calls} calls, supplies ${Math.round(spent)}, hungry days ${state.island?.hungryDays}; worth ${netWorth(state)} against ${netWorth(plain)}, ${state.day - (caughtUp ?? state.day)} days behind; L${levelOf(state.career)} against L${levelOf(plain.career)}`,
    )
  }
}, 6_000_000)
