import { it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { CITY_BUILDING_IDS, ISLAND_POSITION } from '../src/data/island.ts'
import { tradedGoods } from '../src/data/ports.ts'
import { ENDING_IDS, type EndingId } from '../src/data/endings.ts'
import { FREE_CITY_LEVEL, FREE_CITY_PEOPLE } from '../src/data/freeCity.ts'
import { FREE_PORT_PEOPLE } from '../src/data/freePort.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { FALSE_TRAIL_IDS } from '../src/data/saldana.ts'
import { TOWN_REQUESTS } from '../src/data/town.ts'
import { MARKET_GOOD_IDS, REQUESTS } from '../src/data/village.ts'
import { levelOf, xpForLevel } from '../src/engine/career.ts'
import { reputationAfter } from '../src/engine/endings.ts'
import {
  createIsland,
  dailyGrain,
  grainRoom,
  grainWanted,
  isBuilt,
  lacking,
  type Island,
} from '../src/engine/island.ts'
import { withAnswer } from '../src/engine/raiders.ts'
import { createSaldana } from '../src/engine/saldana.ts'
import { createSecrecy, type Lamp } from '../src/engine/secrecy.ts'
import { freeHoldSpace } from '../src/engine/trade.ts'
import {
  createFreePort,
  createTown,
  createVillage,
  goalsOf,
  raidersOf,
  requestNow,
  secrecyOf,
  settleCity,
  withDawn,
  withRaiders,
  type Village,
} from '../src/engine/village.ts'
import { squadronAhead } from '../src/state/bellNight.ts'
import { dealerLots, dealerPrice, dealerPurse, sellToDealer } from '../src/state/endings.ts'
import { dockedPort, endingNow, toPort, type GameState } from '../src/state/game.ts'
import { giveGrain, giveToBuilding, landOnIsland } from '../src/state/island.ts'
import { answerKruk } from '../src/state/raiders.ts'
import { expelSpy, layFalseTrail, saldanaNow } from '../src/state/saldana.ts'
import { tellTale } from '../src/state/secrecy.ts'
import {
  boardSettlers,
  foundCity,
  meetRequest,
  sellInVillage,
  settlersHere,
  withVillage,
} from '../src/state/village.ts'
import { netWorth, play } from './bot.ts'
import {
  captainOf,
  daysToIsland,
  errandPorts,
  fitOut,
  isManned,
  missing,
  sail,
  sellRest,
  settled,
  shop,
  withShip,
  type Wants,
} from './islandBot.ts'

// What the free city costs a captain of the fortieth level, and what the four endings are worth afterwards.
// npx vitest run --config sim/vitest.config.ts sim/city.sim.ts --silent=false
// SEEDS=1,2; SHIP=fluyt; LAMP=lit|dark; TALES=1 pays for false tales; TRAILS=1 sends don Enrique astray whenever it can be done; SECRET=45 is how well the port was hidden;
// FLEET=1 leaves the bread to a ship of the fleet; PIRATES=1 lets pirates attack on the captain's own voyages;
// KRUK=harbour|tribute; GOLD=100000; AFTER=180 plays on so many days under each flag, and under none; CACHE=dir; LOG=1.
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number)
const HAS_FLEET = process.env.FLEET === '1'
const trading = process.env.PIRATES === '1' ? { ...settled, noPirates: false } : settled
const LAMP = (process.env.LAMP ?? 'lit') as Lamp
const KRUK = (process.env.KRUK ?? 'tribute') as 'harbour' | 'tribute'
const SECRET = Number(process.env.SECRET ?? 45)
const AFTER = Number(process.env.AFTER ?? 180)
/** Days after which an unfinished city is given up. */
const LIMIT = Number(process.env.LIMIT ?? 700)
/** Days between two landings when nothing presses. */
const GAP = Number(process.env.GAP ?? 30)
/** The farthest port, in days, a run to the island is worth starting from. */
const NEAR = 12
/** Most of the hold that goods for the island may take. */
const HOLD_SHARE = { trading: 0.4, bound: 0.85 }
/** Days of bread the captain means to leave behind. */
const BREAD_DAYS = 64
/** Seville's silver costs five to ten times the usual price; a voyage to the Indies costs more. */
const DEAREST = 12

const built = (day: number) => ({ given: {}, builtOn: day })

/** The port has all a free city asks for; what that costs is port.sim.ts's question. */
const finishedPort = (day: number): Island => ({
  ...createIsland(),
  landedOn: day - 1100,
  visitedOn: day - 20,
  grain: 200,
  sites: { well: built(day - 1080), store: built(day - 1080), garden: built(day - 1080) },
  wreckTaken: true,
  winter: { endedOn: day - 1000, hungryDays: 0 },
  letterRead: true,
  nameLetterRead: true,
  townLetterRead: true,
  village: {
    ...createVillage('Дзвін', day - 900, FREE_PORT_PEOPLE),
    sites: { market: built(day - 860), tavern: built(day - 850), workshop: built(day - 840) },
    requests: [...REQUESTS, ...TOWN_REQUESTS].map((_, i) => day - 880 + i * 20),
    boat: { day: day - 880, choice: 'oath' },
    town: {
      ...createTown(day - 600, 'oath'),
      sites: {
        hospital: built(day - 550),
        shipyard: built(day - 520),
        lighthouse: built(day - 500),
      },
      secrecy: {
        ...createSecrecy('oath'),
        level: SECRET,
        lamp: { state: LAMP, since: day - 495 },
      },
      port: {
        ...createFreePort(day - 300),
        sites: { school: built(day - 200), bank: built(day - 100), fort: built(day - 50) },
        saldana: createSaldana(day - 30),
      },
    },
  },
})

const villageOf = (state: GameState): Village => state.island?.village as Village

/** What the island needs by the time the ship gets there, most pressing first, as far as it fits. */
const wantsOf = (state: GameState, isBound: boolean): Wants => {
  const { island } = state
  if (!island) return {}
  // Only a free city's council has anything left to ask for.
  const request = island.village && requestNow(island.village, state.day + 10)
  const bread = Math.ceil(
    Math.min(grainRoom(island), dailyGrain(island) * BREAD_DAYS) -
      Math.max(0, island.grain - dailyGrain(island) * 5),
  )
  const orders: { goodId: GoodId; units: number }[] = [
    { goodId: 'grain', units: HAS_FLEET ? 0 : Math.max(0, bread) },
    ...(island.village?.town?.port?.city && !endingNow(state)
      ? CITY_BUILDING_IDS.flatMap((id) => lacking(island, id))
      : []),
    ...(request ? [request] : []),
  ]
  let room = Math.floor(state.player.holdCapacity * HOLD_SHARE[isBound ? 'bound' : 'trading'])
  const wants: Wants = {}
  for (const { goodId, units } of orders) {
    const taken = Math.min(units, room)
    if (taken > 0) wants[goodId] = (wants[goodId] ?? 0) + taken
    room -= taken
  }
  return wants
}

/** Everything a captain does ashore. */
const visit = (start: GameState): GameState => {
  let state = foundCity(landOnIsland(start).state)
  for (const id of CITY_BUILDING_IDS) state = giveToBuilding(state, id)
  state = meetRequest(giveGrain(state))
  for (const goodId of MARKET_GOOD_IDS) state = sellInVillage(state, goodId)
  for (const { goodId } of dealerLots(state)) state = sellToDealer(state, goodId)
  if (process.env.TRAILS) for (const trail of FALSE_TRAIL_IDS) state = layFalseTrail(state, trail)
  const raiders = raidersOf(villageOf(state))
  if (raiders?.isWaiting || raiders?.raidOn !== undefined) state = answerKruk(state, KRUK)
  return expelSpy(state)
}

/** Under the black flag: fills what is left of the hold with whatever the dealer gives most profit on. */
const stockUp = (state: GameState): GameState => {
  const purse = dealerPurse(state)
  const portId = dockedPort(state)
  if (purse === undefined || !portId) return state
  const cheap = tradedGoods(portId)
    .map((goodId) => {
      const price = dealerPrice(goodId)
      const units = Math.min(freeHoldSpace(state.player), Math.floor(purse / price))
      const next = shop(state, { [goodId]: units + state.player.cargo[goodId].quantity }, 0.65)
      const bought = next.player.cargo[goodId].quantity - state.player.cargo[goodId].quantity
      return { next, profit: bought * price - (state.player.gold - next.player.gold) }
    })
    .sort((a, b) => b.profit - a.profit)[0]
  return cheap && cheap.profit > 0 ? cheap.next : state
}

/** What a stretch of the captain's life cost and brought. */
type Tally = {
  supplies: number
  /** Gold spent on each good. */
  on: Partial<Record<GoodId, number>>
  landings: number
  groups: number
  bread: number
}

type Life = {
  seed: number
  until: (state: GameState) => boolean
  watch: (state: GameState) => void
}

/** Trades near home and looks after the island until told to stop. */
const live = (start: GameState, { seed, until, watch }: Life): { state: GameState } & Tally => {
  let state = start
  let visited = state.day - GAP
  const tally: Tally = { supplies: 0, on: {}, landings: 0, groups: 0, bread: 0 }
  while (!until(state)) {
    const wants = wantsOf(state, state.day - visited >= GAP)
    state = sellRest(state, wants)
    for (const [goodId, units] of Object.entries(wants) as [GoodId, number][]) {
      const { gold } = state.player
      state = shop(state, { [goodId]: units }, DEAREST)
      const paid = gold - state.player.gold
      tally.supplies += paid
      if (paid > 0) tally.on[goodId] = (tally.on[goodId] ?? 0) + paid
    }
    if (process.env.TALES) state = tellTale(state)
    const group = settlersHere(state)
    if (group && group.count <= freeHoldSpace(state.player)) {
      state = boardSettlers(state)
      tally.groups++
    }
    const island = state.island as Island
    const days = daysToIsland(state)
    const isHungrySoon = island.grain / dailyGrain(island) < days + 2
    const isLoaded = missing(state, wants).length === 0
    const isLong = state.day - visited > GAP * 1.5
    const isDue = isHungrySoon || state.day - visited >= GAP
    const hasGrain =
      HAS_FLEET || state.player.cargo.grain.quantity >= Math.min(20, grainWanted(island)) || isLong
    const isReady = isDue && (isLoaded || isLong || isHungrySoon) && hasGrain && days <= NEAR
    const ready = isReady ? stockUp(fitOut(state)) : undefined
    if (ready && isManned(ready)) {
      state = sail(ready, { kind: 'sea', at: ISLAND_POSITION }, watch)
      const grain = state.player.cargo.grain.quantity
      if (HAS_FLEET && state.island)
        state = { ...state, island: { ...state.island, grain: grainRoom(state.island) } }
      state = visit(state)
      tally.bread += grain - state.player.cargo.grain.quantity
      tally.landings++
      visited = state.day
      if (process.env.LOG)
        console.log(
          `  day ${state.day}: people ${villageOf(state).people}, grain ${Math.round(state.island?.grain ?? 0)}, lacks ${JSON.stringify(wantsOf(state, true))}, gold ${state.player.gold}`,
        )
      state = sail(state, toPort('madeira'), watch)
    } else {
      const keep = Object.fromEntries(
        (Object.keys(wants) as GoodId[]).map((id) => [
          id,
          Math.min(wants[id] ?? 0, state.player.cargo[id].quantity),
        ]),
      )
      const ports = isDue || isLoaded ? { ports: errandPorts(state, wants) } : {}
      state = play(seed, { ...trading, keep, ...ports }, state.day + 1, state).state
      watch(state)
    }
  }
  return { state, ...tally }
}

/** The dawn after the night of the bell, however it was won. */
const atDawn = (state: GameState): GameState =>
  withVillage(state, withDawn(villageOf(state), { day: state.day, way: 'seals' }))

/** The same dawn under one of the flags, wherever the captain is. */
const under = (state: GameState, kind: EndingId): GameState => {
  const village = villageOf(state)
  const raiders = raidersOf(village)
  const friendly =
    kind === 'pirate' && raiders
      ? withRaiders(village, withAnswer(raiders, 'harbour', state.day))
      : village
  return withVillage(
    { ...state, reputation: reputationAfter(state.reputation, kind) },
    settleCity(friendly, kind, state.day),
  )
}

it('what the free city costs, and what the endings are worth', () => {
  for (const seed of SEEDS) {
    const captain = captainOf(20, seed)
    const start = withShip({
      ...captain,
      quietUntil: 1e9,
      player: { ...captain.player, gold: Number(process.env.GOLD ?? 100_000) },
      career: { ...captain.career, xp: Math.max(captain.career.xp, xpForLevel(FREE_CITY_LEVEL)) },
    })
    const done: Partial<Record<string, number>> = {}
    const secret: number[] = []
    const crowd: number[] = []
    const watch = (now: GameState) => {
      const village = villageOf(now)
      const foundedOn = village.town?.port?.city?.foundedOn
      if (foundedOn === undefined) return
      if (now.day >= foundedOn + secret.length * 60) {
        secret.push(secrecyOf(village)?.level ?? 0)
        crowd.push(village.people)
      }
      for (const { id, have, need } of goalsOf(village))
        if (have >= need) done[id] ??= now.day - foundedOn
      for (const id of CITY_BUILDING_IDS)
        if (now.island && isBuilt(now.island, id)) done[id] ??= now.day - foundedOn
    }
    const isOver = (state: GameState): boolean => {
      const village = villageOf(state)
      const isDone =
        village.town?.port?.city !== undefined &&
        goalsOf(village).every(({ have, need }) => have >= need)
      return isDone || state.day >= start.day + LIMIT
    }
    const { state, ...tally } = live(
      { ...start, island: finishedPort(start.day) },
      { seed, until: isOver, watch },
    )
    const village = villageOf(state)
    const lasted = state.day - start.day
    const report = {
      lasted,
      done,
      people: `${village.people} of ${FREE_CITY_PEOPLE}`,
      ...tally,
      hungry: state.island?.hungryDays,
      daily: dailyGrain(state.island as Island).toFixed(2),
      secret,
      secrecy: secrecyOf(village)?.level,
      squadron: squadronAhead(state).length,
      crowd,
      traces: saldanaNow(state)?.traces.map(
        ({ day }) => day - (village.town?.port?.city?.foundedOn ?? day),
      ),
      level: levelOf(state.career),
      perDay: Math.round((netWorth(state) - netWorth(start)) / lasted),
      hold: SHIP_TYPES[state.ship.type].hold,
      standing: state.reputation,
    }
    console.log(`seed ${seed} ${start.ship.type} lamp ${LAMP} ${JSON.stringify(report)}`)
    if (AFTER === 0) continue
    const dawn = atDawn(state)
    const kinds = process.env.KINDS?.split(',') as EndingId[] | undefined
    for (const kind of kinds ?? [undefined, ...ENDING_IDS]) {
      const first = kind ? under(dawn, kind) : dawn
      const { state: last, ...after } = live(first, {
        seed,
        until: ({ day }) => day >= dawn.day + AFTER,
        watch: () => {},
      })
      const left = {
        perDay: Math.round((netWorth(last) - netWorth(first)) / (last.day - first.day)),
        lasted: last.day - first.day,
        ship: last.ship.type,
        purse: endingNow(last)?.purse,
        ...after,
        hungry: (last.island?.hungryDays ?? 0) - (first.island?.hungryDays ?? 0),
        people: villageOf(last).people,
        requests: villageOf(last).requests.length - villageOf(first).requests.length,
        xp: last.career.xp - first.career.xp,
      }
      console.log(`  ${kind ?? 'none'} ${JSON.stringify(left)}`)
    }
  }
}, 6_000_000)
