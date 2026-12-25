import { it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { ISLAND_POSITION, TOWN_BUILDING_IDS } from '../src/data/island.ts'
import type { PortId } from '../src/data/ports.ts'
import { PROWL_RANGE } from '../src/data/raiders.ts'
import { TOWN_PEOPLE } from '../src/data/town.ts'
import { MARKET_GOOD_IDS, REQUESTS, VILLAGE_PEOPLE } from '../src/data/village.ts'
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
import { prowlChance, tributePrice, withBattle } from '../src/engine/raiders.ts'
import { zoneOf, type Lamp } from '../src/engine/secrecy.ts'
import { settlerCount } from '../src/engine/settlers.ts'
import { freeHoldSpace } from '../src/engine/trade.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import {
  createVillage,
  goalsOf,
  raidersOf,
  requestNow,
  requestsOf,
  secrecyOf,
  withRaiders,
  type Village,
} from '../src/engine/village.ts'
import { dockedPort, shipPosition, toPort, type GameState } from '../src/state/game.ts'
import { giveGrain, giveToBuilding, landOnIsland } from '../src/state/island.ts'
import { answerKruk } from '../src/state/raiders.ts'
import { decideLamp, tellTale } from '../src/state/secrecy.ts'
import {
  boardSettlers,
  foundTown,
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

// What the small town costs a captain of the twentieth level: the same trader with and without it.
// npx vitest run --config sim/vitest.config.ts sim/town.sim.ts --silent=false
// SEEDS=1,2; SHIP=fluyt; LAMP=lit|dark; TALES=1 pays for false tales; KRUK=harbour|tribute|held|lost|silent;
// GOLD=30000 puts the captain on a shorter purse; STAY=1 plays on to the LIMIT; EXTRAS=1 meets the town's requests too; CACHE=dir keeps the games played up to the twentieth level; LOG=1.
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number)
const LAMP = (process.env.LAMP ?? 'lit') as Lamp
const KRUK = (process.env.KRUK ?? 'tribute') as 'harbour' | 'tribute' | 'held' | 'lost' | 'silent'
const HAS_EXTRAS = process.env.EXTRAS === '1'
/** Days after which an unfinished town is given up. */
const LIMIT = Number(process.env.LIMIT ?? 500)
/** Days between two landings when nothing presses. */
const GAP = Number(process.env.GAP ?? 30)
/** The farthest port, in days, a run to the island is worth starting from. */
const NEAR = Number(process.env.NEAR ?? 12)
/** Most of the hold that goods for the island may take. */
const HOLD_SHARE = { trading: 0.4, bound: 0.85 }
/** Days of bread the captain means to leave behind. */
const BREAD_DAYS = 64
/** Where soap comes from: no port near the island sells it. */
const FAR_PORTS: PortId[] = ['marseille']
/** Lisbon has glass at twice the usual price; that is still cheaper than a voyage to Venice. */
const DEAREST = 2.6

const built = (day: number) => ({ given: {}, builtOn: day })

/** The village has all a town asks for; what that costs is village.sim.ts's question. */
const finishedVillage = (day: number): Island => ({
  ...createIsland(),
  landedOn: day - 300,
  visitedOn: day - 20,
  grain: 80,
  sites: { well: built(day - 280), store: built(day - 280), garden: built(day - 280) },
  wreckTaken: true,
  winter: { endedOn: day - 200, hungryDays: 0 },
  letterRead: true,
  village: {
    ...createVillage('Дзвін', day - 180, VILLAGE_PEOPLE),
    sites: {
      market: built(day - 120),
      tavern: built(day - 110),
      workshop: built(day - 100),
    },
    requests: REQUESTS.map((_, i) => day - 150 + i * 20),
    boat: { day: day - 150, choice: 'oath' },
  },
})

const villageOf = (state: GameState): Village | undefined => state.island?.village

/** What the island needs by the time the ship gets there, most pressing first, as far as it fits. */
const wantsOf = (state: GameState, isBound: boolean): Wants => {
  const { island } = state
  if (!island) return {}
  const request = HAS_EXTRAS && island.village && requestNow(island.village, state.day + 10)
  const bread = Math.ceil(
    Math.min(grainRoom(island), dailyGrain(island) * BREAD_DAYS) -
      Math.max(0, island.grain - dailyGrain(island) * 5),
  )
  const orders: { goodId: GoodId; units: number }[] = [
    { goodId: 'grain', units: Math.max(0, bread) },
    ...(island.village?.town ? TOWN_BUILDING_IDS.flatMap((id) => lacking(island, id)) : []),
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

/** Kruk gets the answer this run is about; a battle is only won or lost here, its cost is harbour.sim.ts's question. */
const answer = (state: GameState): GameState => {
  const village = villageOf(state)
  const raiders = village && raidersOf(village)
  // A raid on its way can still be bought off or fought.
  if (!raiders || KRUK === 'silent' || (!raiders.isWaiting && raiders.raidOn === undefined))
    return state
  if (KRUK === 'harbour' || KRUK === 'tribute') return answerKruk(state, KRUK)
  return withVillage(
    state,
    withRaiders(village as Village, withBattle(raiders, state.day, KRUK === 'held')),
  )
}

/** Everything a captain does ashore. */
const visit = (start: GameState): GameState => {
  let state = foundTown(landOnIsland(start).state)
  for (const id of TOWN_BUILDING_IDS) state = giveToBuilding(state, id)
  state = giveGrain(state)
  if (HAS_EXTRAS) state = meetRequest(state)
  for (const goodId of MARKET_GOOD_IDS) state = sellInVillage(state, goodId)
  return answer(decideLamp(state, LAMP))
}

it('what the small town costs', () => {
  for (const seed of SEEDS) {
    const captain = captainOf(20, seed)
    const gold = Number(process.env.GOLD ?? captain.player.gold)
    const start = withShip({
      ...captain,
      quietUntil: 1e9,
      player: { ...captain.player, gold },
    })
    let state: GameState = { ...start, island: finishedVillage(start.day) }
    const log = (text: string) => process.env.LOG && console.log(`  day ${state.day}: ${text}`)
    let spent = 0
    let landings = 0
    let groups = 0
    let tributes = 0
    let ambushes = 0
    let founded: number | undefined
    let visited = state.day
    const done: Partial<Record<string, number>> = {}
    const raids = new Set<number>()
    const fell: Partial<Record<string, number>> = {}
    let kruk: number | undefined
    /** Notes what the day brought to the town. */
    const watch = (now: GameState) => {
      const village = villageOf(now)
      const secrecy = village && secrecyOf(village)
      if (!village || !secrecy) return
      const raiders = raidersOf(village)
      fell[zoneOf(secrecy)] ??= now.day - (founded ?? now.day)
      if (raiders?.cameOn) kruk = raiders.cameOn - (founded ?? now.day)
      if (raiders?.lastRaid) raids.add(raiders.lastRaid.day - (founded ?? now.day))
      if (raiders && distanceBetween(shipPosition(now), ISLAND_POSITION) <= PROWL_RANGE)
        ambushes += prowlChance(raiders, secrecy, now.day)
      for (const { id, have, need } of goalsOf(village))
        if (have >= need) done[id] ??= now.day - (founded ?? now.day)
    }
    while (state.day < start.day + LIMIT) {
      const wants = wantsOf(state, !founded || state.day - visited >= GAP)
      state = sellRest(state, wants)
      const before = state.player.gold
      state = shop(state, wants, DEAREST)
      spent += before - state.player.gold
      if (process.env.TALES) state = tellTale(state)
      const group = settlersHere(state)
      if (founded && group && group.count <= freeHoldSpace(state.player)) {
        state = boardSettlers(state)
        groups++
      }
      const { island } = state
      if (!island) throw new Error('no island')
      const days = daysToIsland(state)
      const isHungrySoon = island.grain / dailyGrain(island) < days + 2
      const isLoaded = missing(state, wants).length === 0
      const isLong = state.day - visited > GAP * 1.5
      const isDue = !founded || isHungrySoon || state.day - visited >= GAP
      const isWorth = isLoaded || isLong || isHungrySoon || !founded
      const hasGrain =
        state.player.cargo.grain.quantity >= Math.min(20, grainWanted(island)) || isLong
      const ready = isDue && isWorth && hasGrain && days <= NEAR ? fitOut(state) : undefined
      if (ready && isManned(ready)) {
        const people = settlerCount(ready.player.settlers)
        state = sail(ready, { kind: 'sea', at: ISLAND_POSITION }, watch)
        const raiders = villageOf(state) && raidersOf(villageOf(state) as Village)
        if (KRUK === 'tribute' && raiders && (raiders.isWaiting || raiders.raidOn !== undefined))
          tributes += tributePrice(raiders)
        state = visit(state)
        visited = state.day
        landings++
        founded ??= villageOf(state)?.town?.foundedOn
        const village = villageOf(state) as Village
        log(
          `landed ${people} people, now ${village.people}, grain ${Math.round(state.island?.grain ?? 0)}, built ${TOWN_BUILDING_IDS.filter((id) => state.island && isBuilt(state.island, id)).join(' ')}, secrecy ${secrecyOf(village)?.level}, lacks ${JSON.stringify(wantsOf(state, true))}, gold ${state.player.gold}`,
        )
        state = sail(state, toPort('madeira'), watch)
      } else {
        const keep = Object.fromEntries(
          (Object.keys(wants) as GoodId[]).map((id) => [
            id,
            Math.min(wants[id] ?? 0, state.player.cargo[id].quantity),
          ]),
        )
        state = play(
          seed,
          {
            ...settled,
            keep,
            ...(isDue || isLoaded ? { ports: errandPorts(state, wants, FAR_PORTS) } : {}),
          },
          state.day + 1,
          state,
        ).state
        if (founded) watch(state)
        if (process.env.LOG === '2') log(`${dockedPort(state)} wants ${JSON.stringify(wants)}`)
      }
      const village = villageOf(state)
      const goals = village?.town && goalsOf(village).length
      if (goals && Object.keys(done).length === goals && !process.env.STAY) {
        if (!HAS_EXTRAS || (village && village.requests.length === requestsOf(village).length))
          break
      }
    }
    let plain = start
    let caughtUp: number | undefined
    while (plain.day < state.day) {
      plain = play(seed, settled, plain.day + 5, plain).state
      if (netWorth(plain) >= netWorth(state)) caughtUp ??= plain.day
    }
    const village = villageOf(state) as Village
    console.log(
      `seed ${seed} ${start.ship.type} lamp ${LAMP} kruk ${KRUK}${process.env.TALES ? ' tales' : ''}: L20 on day ${start.day}, worth ${netWorth(start)}; founded after ${(founded ?? 0) - start.day} days; from the founding: buildings ${done.buildings ?? '-'}, people ${done.people ?? '-'} (${groups} groups, ${village.town?.newcomers ?? 0} came themselves, now ${village.people} of ${TOWN_PEOPLE}); ${landings} landings, supplies ${Math.round(spent)}, tributes ${tributes}, hungry days ${state.island?.hungryDays}; secrecy ${secrecyOf(village)?.level}, zones ${JSON.stringify(fell)}, Kruk on ${kruk ?? '-'}, raids ${[...raids].join(' ') || 'none'}, ambushes ${ambushes.toFixed(1)}; worth ${netWorth(state)} against ${netWorth(plain)}, ${state.day - (caughtUp ?? state.day)} days behind; L${levelOf(state.career)} against L${levelOf(plain.career)}`,
    )
  }
}, 6_000_000)
