import { it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { ISLAND_POSITION, FREE_PORT_BUILDING_IDS } from '../src/data/island.ts'
import type { PortId } from '../src/data/ports.ts'
import { FREE_PORT_LEVEL, FREE_PORT_PEOPLE } from '../src/data/freePort.ts'
import { FALSE_TRAIL_IDS, type SaldanaAnswer } from '../src/data/saldana.ts'
import { CLEARING_NEED, QUARTER_PLACE_IDS } from '../src/data/oldQuarter.ts'
import { TOWN_PEOPLE, TOWN_REQUESTS } from '../src/data/town.ts'
import { MARKET_GOOD_IDS, REQUESTS } from '../src/data/village.ts'
import { levelOf, xpForLevel } from '../src/engine/career.ts'
import { clearingNow, nextToClear, woodLacking } from '../src/engine/oldQuarter.ts'
import {
  createIsland,
  dailyGrain,
  grainRoom,
  grainWanted,
  isBuilt,
  lacking,
  type Island,
} from '../src/engine/island.ts'
import { tributePrice, withBattle } from '../src/engine/raiders.ts'
import { createSecrecy, zoneOf, type Lamp } from '../src/engine/secrecy.ts'
import { settlerCount } from '../src/engine/settlers.ts'
import { freeHoldSpace } from '../src/engine/trade.ts'
import {
  createTown,
  createVillage,
  goalsOf,
  raidersOf,
  requestNow,
  requestsOf,
  secrecyOf,
  withRaiders,
  type Village,
} from '../src/engine/village.ts'
import { dockedPort, toPort, type GameState } from '../src/state/game.ts'
import { giveGrain, giveToBuilding, landOnIsland } from '../src/state/island.ts'
import {
  giveQuarterWood,
  pagesToRead,
  quarterNow,
  readPage,
  takeFind,
  takePage,
} from '../src/state/oldQuarter.ts'
import { answerKruk } from '../src/state/raiders.ts'
import { answerSaldana, expelSpy, layFalseTrail, saldanaNow } from '../src/state/saldana.ts'
import { tellTale } from '../src/state/secrecy.ts'
import {
  boardSettlers,
  foundPort,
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

// What the port costs a captain of the thirtieth level, and how fast don Enrique and the first town move along.
// npx vitest run --config sim/vitest.config.ts sim/port.sim.ts --silent=false
// SEEDS=1,2; SHIP=fluyt; LAMP=lit|dark; TALES=1 pays for false tales; TRAILS=1 sends don Enrique astray whenever it can be done;
// TABLE=none|true|false is the answer at his table; QUARTER=0 leaves the first town in ruins; SECRET=45 is how well the small town was hidden;
// KRUK=harbour|tribute|held|lost|silent; GOLD=30000; STAY=1 plays on to the LIMIT; PLAIN=1 plays the same captain without an island too; CACHE=dir; LOG=1.
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number)
const LAMP = (process.env.LAMP ?? 'lit') as Lamp
const KRUK = (process.env.KRUK ?? 'tribute') as 'harbour' | 'tribute' | 'held' | 'lost' | 'silent'
const HAS_EXTRAS = process.env.EXTRAS === '1'
const HAS_QUARTER = process.env.QUARTER !== '0'
const TABLE = (process.env.TABLE ?? 'none') as SaldanaAnswer
const SECRET = Number(process.env.SECRET ?? 45)
/** Days after which an unfinished town is given up. */
const LIMIT = Number(process.env.LIMIT ?? 600)
/** Days between two landings when nothing presses. */
const GAP = Number(process.env.GAP ?? 30)
/** The farthest port, in days, a run to the island is worth starting from. */
const NEAR = Number(process.env.NEAR ?? 12)
/** Most of the hold that goods for the island may take. */
const HOLD_SHARE = { trading: 0.4, bound: 0.85 }
/** Days of bread the captain means to leave behind. */
const BREAD_DAYS = 64
/** Where calico comes from: no port near the island sells it. */
const FAR_PORTS: PortId[] = ['london']
/** Silver in Seville and calico in London cost five to ten times the usual price; a voyage to the Indies costs more. */
const DEAREST = 12

const built = (day: number) => ({ given: {}, builtOn: day })

/** The small town has all a port asks for; what that costs is town.sim.ts's question. */
const finishedTown = (day: number): Island => ({
  ...createIsland(),
  landedOn: day - 700,
  visitedOn: day - 20,
  grain: 120,
  sites: { well: built(day - 680), store: built(day - 680), garden: built(day - 680) },
  wreckTaken: true,
  winter: { endedOn: day - 600, hungryDays: 0 },
  letterRead: true,
  nameLetterRead: true,
  townLetterRead: true,
  village: {
    ...createVillage('Дзвін', day - 500, TOWN_PEOPLE),
    sites: {
      market: built(day - 460),
      tavern: built(day - 450),
      workshop: built(day - 440),
    },
    requests: [...REQUESTS, ...TOWN_REQUESTS].map((_, i) => day - 480 + i * 20),
    boat: { day: day - 480, choice: 'oath' },
    town: {
      ...createTown(day - 200, 'oath'),
      sites: {
        hospital: built(day - 150),
        shipyard: built(day - 120),
        lighthouse: built(day - 100),
      },
      secrecy: {
        ...createSecrecy('oath'),
        level: SECRET,
        lamp: { state: LAMP, since: day - 95 },
      },
    },
  },
})

const villageOf = (state: GameState): Village | undefined => state.island?.village

/** Wood for the next house of the first town, once the last one is cleared by the time of landing. */
const woodForQuarter = (state: GameState): { goodId: GoodId; units: number }[] => {
  const quarter = quarterNow(state)
  const busy = quarter && clearingNow(quarter)
  if (!quarter || (busy && (quarter.sites[busy].daysLeft ?? 0) > 3)) return []
  const place = nextToClear(quarter)
  return place ? [{ goodId: CLEARING_NEED.goodId, units: woodLacking(quarter, place) }] : []
}

/** Goes through the first town: takes what lies there, reads it at school, and has the next house cleared. */
const explore = (start: GameState): GameState => {
  let state = start
  for (const place of QUARTER_PLACE_IDS) state = takeFind(takePage(state, place), place)
  for (const page of pagesToRead(state)) state = readPage(state, page)
  const quarter = quarterNow(state)
  const next = quarter && nextToClear(quarter)
  return next ? giveQuarterWood(state, next) : state
}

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
    ...(island.village?.town?.port
      ? FREE_PORT_BUILDING_IDS.flatMap((id) => lacking(island, id))
      : []),
    ...(HAS_QUARTER ? woodForQuarter(state) : []),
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
  let state = foundPort(landOnIsland(start).state)
  for (const id of FREE_PORT_BUILDING_IDS) state = giveToBuilding(state, id)
  state = giveGrain(state)
  if (HAS_EXTRAS) state = meetRequest(state)
  for (const goodId of MARKET_GOOD_IDS) state = sellInVillage(state, goodId)
  if (process.env.TRAILS) for (const trail of FALSE_TRAIL_IDS) state = layFalseTrail(state, trail)
  if (HAS_QUARTER) state = explore(state)
  return answer(expelSpy(state))
}

it('what the port costs', () => {
  for (const seed of SEEDS) {
    const captain = captainOf(20, seed)
    const gold = Number(process.env.GOLD ?? captain.player.gold)
    const start = withShip({
      ...captain,
      quietUntil: 1e9,
      player: { ...captain.player, gold },
      career: { ...captain.career, xp: Math.max(captain.career.xp, xpForLevel(FREE_PORT_LEVEL)) },
    })
    let state: GameState = { ...start, island: finishedTown(start.day) }
    const log = (text: string) => process.env.LOG && console.log(`  day ${state.day}: ${text}`)
    let spent = 0
    let landings = 0
    let groups = 0
    let tributes = 0
    let founded: number | undefined
    let bread = 0
    let xpAshore = 0
    let met: number | undefined
    const secret: number[] = []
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
      if (founded && now.day >= founded + secret.length * 60) secret.push(secrecy.level)
      fell[zoneOf(secrecy)] ??= now.day - (founded ?? now.day)
      if (raiders?.cameOn) kruk = raiders.cameOn - (founded ?? now.day)
      if (raiders?.lastRaid) raids.add(raiders.lastRaid.day - (founded ?? now.day))
      if (!village.town?.port) return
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
      const answered = answerSaldana(state, TABLE)
      if (answered !== state) met ??= state.day - (founded ?? state.day)
      state = answered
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
        const before = { xp: state.career.xp, grain: state.player.cargo.grain.quantity }
        state = visit(state)
        xpAshore += state.career.xp - before.xp
        bread += before.grain - state.player.cargo.grain.quantity
        visited = state.day
        landings++
        founded ??= villageOf(state)?.town?.port?.foundedOn
        const village = villageOf(state) as Village
        log(
          `landed ${people} people, now ${village.people}, grain ${Math.round(state.island?.grain ?? 0)}, built ${FREE_PORT_BUILDING_IDS.filter((id) => state.island && isBuilt(state.island, id)).join(' ')}, secrecy ${secrecyOf(village)?.level}, lacks ${JSON.stringify(wantsOf(state, true))}, gold ${state.player.gold}`,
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
      if (village?.town?.port && goals && Object.keys(done).length >= goals && !process.env.STAY) {
        if (!HAS_EXTRAS || (village && village.requests.length === requestsOf(village).length))
          break
      }
    }
    let plain = start
    let caughtUp: number | undefined
    while (process.env.PLAIN && plain.day < state.day) {
      plain = play(seed, settled, plain.day + 5, plain).state
      if (netWorth(plain) >= netWorth(state)) caughtUp ??= plain.day
    }
    const village = villageOf(state) as Village
    const since = (day: number | undefined) => (day === undefined ? '-' : day - (founded ?? day))
    const quarter = quarterNow(state)
    const report = {
      founded: (founded ?? 0) - start.day,
      buildings: done.buildings,
      people: `${done.people ?? '-'} (${groups} groups, now ${village.people} of ${FREE_PORT_PEOPLE})`,
      supplies: Math.round(spent),
      landings,
      bread: `${bread}, ${state.island ? dailyGrain(state.island).toFixed(2) : 0} a day, hungry ${state.island?.hungryDays}`,
      traces: saldanaNow(state)?.traces.map(({ day, kind }) => `${since(day)} ${kind}`),
      table: met,
      pages: QUARTER_PLACE_IDS.map((id) => since(quarter?.pages[id])),
      secrecy: secret,
      zones: fell,
      kruk,
      tributes,
      raids: [...raids],
      xpAshore,
      level: levelOf(state.career),
      lasted: state.day - (founded ?? 0),
      worth: netWorth(state) - netWorth(start),
      ...(process.env.PLAIN && {
        plain: netWorth(plain) - netWorth(start),
        behind: state.day - (caughtUp ?? state.day),
      }),
    }
    console.log(`seed ${seed} ${start.ship.type} lamp ${LAMP} ${JSON.stringify(report)}`)
  }
}, 6_000_000)
