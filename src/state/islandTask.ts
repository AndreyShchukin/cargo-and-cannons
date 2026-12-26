import type { EndingId } from '../data/endings.ts'
import type { GoodId } from '../data/goods.ts'
import type { BuildingId } from '../data/island.ts'
import { CLEARING_NEED, QUARTER_PLACE_IDS, type QuarterPlaceId } from '../data/oldQuarter.ts'
import { PORT_POSITIONS } from '../data/map.ts'
import { goodRole, OPEN_PORT_IDS, tradedGoods, type PortId } from '../data/ports.ts'
import { PIETER_BRANDY } from '../data/raiders.ts'
import { FREE_CITY_LEVEL, SEALS_NEEDED, type CrownId } from '../data/freeCity.ts'
import { FREE_PORT_LEVEL } from '../data/freePort.ts'
import { TOWN_LEVEL } from '../data/town.ts'
import { REQUESTS_FOR_TOWN, VILLAGE_LEVEL } from '../data/village.ts'
import { levelOf } from '../engine/career.ts'
import { comingToIsland, convoysOf } from '../engine/convoys.ts'
import {
  buildingsNow,
  grainDays,
  grainWanted,
  isCampComplete,
  lacking,
  siteOf,
  winterEnd,
  type Island,
} from '../engine/island.ts'
import { clearingNow, isUnexplored, woodLacking } from '../engine/oldQuarter.ts'
import { settlerCount } from '../engine/settlers.ts'
import { distanceBetween } from '../engine/travel.ts'
import {
  areGoalsMet,
  endingOf,
  homesOf,
  isBoatWaiting,
  requestNow,
  type Village,
} from '../engine/village.ts'
import { cityNow, crownViews, sealsOf } from './freeCity.ts'
import { canStrikeBell, nightNow } from './bellNight.ts'
import { canRaiseFlag } from './endings.ts'
import { endingNow, shipPosition, type GameState } from './game.ts'
import { pagesToRead, quarterNow } from './oldQuarter.ts'
import { isPieterAsking, raidersNow } from './raiders.ts'
import { isSaldanaWaiting, spyBerth } from './saldana.ts'
import { isLampUndecided } from './secrecy.ts'
import { canFoundCity, canFoundPort, canFoundTown, canFoundVillage, hasBuilding } from './village.ts'

/** What the story asks of the captain today: worked out from the island, never kept in the save. */

/** Goods still to bring, how many of them are in the hold already, and how many the fleet is bringing. */
export type Load = { goodId: GoodId; units: number; aboard: number; coming?: number }

export type IslandTask =
  /** Not on the chart yet: a letter waits in any port. */
  | { kind: 'letter' }
  /** The people wait for the captain's first return. */
  | { kind: 'return'; loads: Load[] }
  | { kind: 'bread'; days: number; loads: Load[] }
  | { kind: 'boat' }
  /** The lighthouse stands, and nobody has said whether it may shine. */
  | { kind: 'lamp' }
  /** Kruk waits for an answer; a raid is on its way; Pieter waits for his brandy. */
  | { kind: 'kruk'; days: number }
  | { kind: 'raid'; days: number }
  | { kind: 'pieter'; loads: Load[] }
  /** Don Enrique waits at a table; his merchant measures the harbour. */
  | { kind: 'meeting' }
  | { kind: 'spy' }
  | { kind: 'build'; building: BuildingId; loads: Load[] }
  | { kind: 'work'; building: BuildingId; days: number }
  /** The first town: wood for its houses, the work on one, what is left to find there, a page to read. */
  | { kind: 'quarter'; loads: Load[] }
  | { kind: 'clearing'; place: QuarterPlaceId; days: number }
  | { kind: 'explore'; place: QuarterPlaceId }
  | { kind: 'page' }
  | { kind: 'people'; have: number; need: number; aboard: number }
  /** `isExtra`: the next age can come without it. */
  | { kind: 'request'; index: number; isExtra: boolean; loads: Load[] }
  | { kind: 'winter'; days: number }
  | { kind: 'level'; have: number; need: number }
  | { kind: 'village' }
  | { kind: 'town' }
  | { kind: 'port' }
  | { kind: 'city' }
  /** Letters to the crowns: some still to be written, and those aboard, each with its gift. */
  | { kind: 'letters'; have: number; need: number }
  | { kind: 'seal'; crown: CrownId; isWelcome: boolean; loads: Load[] }
  /** The bell waits for the captain's hand; then the king's letter, then the squadron itself. */
  | { kind: 'bell' }
  | { kind: 'answer' }
  | { kind: 'squadron'; ships: number }
  /** The city saw the dawn, and no flag has been raised for good. */
  | { kind: 'flag' }
  /** All that can be done on the island today is done; after the end of the story, for good. */
  | { kind: 'done'; ending?: EndingId }

/** With less bread than this it comes before everything else. */
export const LOW_BREAD_DAYS = 10

/** With more bread than this nobody asks for it. */
export const AMPLE_BREAD_DAYS = 30

const loadsOf = (
  { player }: GameState,
  needs: readonly { goodId: GoodId; units: number }[],
): Load[] =>
  needs.map(({ goodId, units }) => ({
    goodId,
    units,
    aboard: Math.min(units, player.cargo[goodId].quantity),
  }))

/** Whether all a task asks for is in the hold, and only the island is left to reach. */
export const isAboard = (task: IslandTask): boolean => {
  if (task.kind === 'people') return task.aboard > 0
  return 'loads' in task && task.loads.every(({ units, aboard }) => aboard >= units)
}

/**
 * Whether the fleet has it in hand: all that is missing is on its way, or for the
 * bread, which is asked for by the storeful, any cargo of it.
 */
export const isComing = (task: IslandTask): boolean => {
  if (!('loads' in task) || isAboard(task)) return false
  if (task.kind === 'bread') return task.loads.some(({ coming = 0 }) => coming > 0)
  return task.loads.every(({ units, aboard, coming = 0 }) => aboard + coming >= units)
}

/** The same loads with what the fleet's ships already carry to the island counted, first come first served. */
const withComing = (state: GameState, tasks: readonly IslandTask[]): IslandTask[] => {
  const left = comingToIsland(state.convoys)
  return tasks.map((task) => {
    if (task.kind !== 'bread' && task.kind !== 'build') return task
    const loads = task.loads.map((load) => {
      const lot = left[load.goodId]
      const coming = Math.min(lot?.quantity ?? 0, load.units - load.aboard)
      if (!lot || coming <= 0) return load
      left[load.goodId] = { ...lot, quantity: lot.quantity - coming }
      return { ...load, coming }
    })
    return { ...task, loads }
  })
}

/** What takes only the captain's word, said on the island. */
const isWord = ({ kind }: IslandTask): boolean =>
  kind === 'boat' ||
  kind === 'lamp' ||
  kind === 'kruk' ||
  kind === 'spy' ||
  kind === 'town' ||
  kind === 'port' ||
  kind === 'city' ||
  kind === 'bell' ||
  kind === 'answer' ||
  kind === 'squadron' ||
  kind === 'flag'

const buildTasks = (state: GameState, island: Island): IslandTask[] => {
  const tasks = buildingsNow(island)
    .filter((id) => {
      const { daysLeft, builtOn } = siteOf(island, id)
      return daysLeft === undefined && builtOn === undefined
    })
    .map(
      (building): IslandTask => ({
        kind: 'build',
        building,
        loads: loadsOf(state, lacking(island, building)),
      }),
    )
  return [...tasks.filter(isAboard), ...tasks.filter((task) => !isAboard(task))]
}

const workTasks = (island: Island): IslandTask[] =>
  buildingsNow(island).flatMap((building): IslandTask[] => {
    const { daysLeft } = siteOf(island, building)
    return daysLeft === undefined ? [] : [{ kind: 'work', building, days: daysLeft }]
  })

const peopleTasks = ({ player }: GameState, village: Village): IslandTask[] => {
  const need = homesOf(village)
  // Once its story has ended the city fills or empties by itself.
  return village.people >= need || endingOf(village)
    ? []
    : [
        {
          kind: 'people',
          have: village.people,
          need,
          aboard: settlerCount(player.settlers),
        },
      ]
}

const requestTasks = (state: GameState, village: Village): IslandTask[] => {
  const request = requestNow(village, state.day)
  if (!request) return []
  const index = village.requests.length
  const isExtra = village.town !== undefined || village.requests.length >= REQUESTS_FOR_TOWN
  return [{ kind: 'request', index, isExtra, loads: loadsOf(state, [request]) }]
}

const levelTasks = ({ career }: GameState, need: number): IslandTask[] => {
  const have = levelOf(career)
  return have >= need ? [] : [{ kind: 'level', have, need }]
}

/** What can be done in the first town at once: a cleared house to look through, a page to hear. */
const finderTasks = (state: GameState): IslandTask[] => {
  const quarter = quarterNow(state)
  const place = quarter && QUARTER_PLACE_IDS.find((id) => isUnexplored(quarter, id))
  return [
    ...(place ? [{ kind: 'explore', place } as const] : []),
    ...(hasBuilding(state, 'school') && pagesToRead(state).length > 0
      ? [{ kind: 'page' } as const]
      : []),
  ]
}

/** The first town: wood still to bring for all its houses, and days left until the next one is cleared. */
const clearingTasks = (state: GameState): IslandTask[] => {
  const quarter = quarterNow(state)
  if (!quarter) return []
  const busy = clearingNow(quarter)
  const units = QUARTER_PLACE_IDS.reduce((sum, place) => sum + woodLacking(quarter, place), 0)
  const need = { goodId: CLEARING_NEED.goodId, units }
  return [
    ...(units > 0 ? [{ kind: 'quarter', loads: loadsOf(state, [need]) } as const] : []),
    ...(busy
      ? [{ kind: 'clearing', place: busy, days: quarter.sites[busy].daysLeft ?? 0 } as const]
      : []),
  ]
}

const breadTask = (state: GameState, island: Island): IslandTask => ({
  kind: 'bread',
  days: grainDays(island),
  loads: loadsOf(state, [{ goodId: 'grain', units: grainWanted(island) }]),
})

const PIETER_NEED = { goodId: 'brandy', units: PIETER_BRANDY } as const

const krukTasks = (state: GameState): IslandTask[] => {
  const raiders = raidersNow(state)
  return raiders?.isWaiting
    ? [{ kind: 'kruk', days: Math.max(1, raiders.calmUntil - state.day) }]
    : []
}

const raidTasks = (state: GameState): IslandTask[] => {
  const raidOn = raidersNow(state)?.raidOn
  return raidOn === undefined ? [] : [{ kind: 'raid', days: Math.max(1, raidOn - state.day) }]
}

/** The council's letters: the ones aboard first, then those to be written while seals are lacking. */
const crownTasks = (state: GameState): IslandTask[] => {
  const city = cityNow(state)
  if (!city || !hasBuilding(state, 'hall')) return []
  const have = sealsOf(city).length
  if (have >= SEALS_NEEDED || city.held || city.ending) return []
  const aboard = crownViews(state).filter((view) => view.state === 'written')
  return [
    ...aboard.map(
      ({ crown, isWelcome, gift }): IslandTask => ({
        kind: 'seal',
        crown,
        isWelcome,
        loads: loadsOf(state, [gift]),
      }),
    ),
    ...(have + aboard.length < SEALS_NEEDED
      ? [{ kind: 'letters', have, need: SEALS_NEEDED } as const]
      : []),
  ]
}

/** The night of the bell, whichever part of it waits. */
const nightTasks = (state: GameState): IslandTask[] => {
  const night = nightNow(state)
  if (night)
    return [
      night.isRefused ? { kind: 'squadron', ships: night.squadron.length } : { kind: 'answer' },
    ]
  if (canRaiseFlag(state)) return [{ kind: 'flag' }]
  return canStrikeBell(state) ? [{ kind: 'bell' }] : []
}

const villageTasks = (state: GameState, village: Village): IslandTask[] => {
  const requests = requestTasks(state, village)
  const isExtra = requests.some((task) => task.kind === 'request' && task.isExtra)
  return [
    ...(isBoatWaiting(village, state.day) ? [{ kind: 'boat' } as const] : []),
    ...(isLampUndecided(state) ? [{ kind: 'lamp' } as const] : []),
    ...krukTasks(state),
    ...(spyBerth(state) ? [{ kind: 'spy' } as const] : []),
    ...(canFoundTown(state) ? [{ kind: 'town' } as const] : []),
    ...(canFoundPort(state) ? [{ kind: 'port' } as const] : []),
    ...(canFoundCity(state) ? [{ kind: 'city' } as const] : []),
    ...nightTasks(state),
    ...(isSaldanaWaiting(state) ? [{ kind: 'meeting' } as const] : []),
    ...finderTasks(state),
    ...(isExtra ? [] : requests),
    ...peopleTasks(state, village),
    ...(isPieterAsking(state)
      ? [{ kind: 'pieter', loads: loadsOf(state, [PIETER_NEED]) } as const]
      : []),
    ...(isExtra ? requests : []),
    ...crownTasks(state),
    ...clearingTasks(state),
  ]
}

/** The captain's level the next age waits for. */
const nextLevel = (village: Village | undefined): number => {
  if (village?.town?.port) return FREE_CITY_LEVEL
  if (village?.town) return FREE_PORT_LEVEL
  return village ? TOWN_LEVEL : VILLAGE_LEVEL
}

/** What still has to pass by itself: winter, and the captain's name growing. */
const waitingTasks = (state: GameState, island: Island): IslandTask[] => {
  const end = winterEnd(island)
  const { village } = island
  const isWinter = !village && !island.winter && end !== undefined
  return [
    ...(isWinter ? [{ kind: 'winter', days: Math.max(1, end - state.day) } as const] : []),
    ...(village?.town?.port?.city ? [] : levelTasks(state, nextLevel(village))),
  ]
}

/** Everything there is to do for the island, the most pressing first; never empty. */
export const islandTasks = (state: GameState): [IslandTask, ...IslandTask[]] => {
  const { island } = state
  if (!island) return [{ kind: 'letter' }]
  const allBuilds = withComing(state, buildTasks(state, island))
  const builds = allBuilds.filter((task) => !isComing(task))
  if (island.landedOn === undefined) {
    const [first] = builds
    const wood = first?.kind === 'build' ? first.loads : []
    const grain = loadsOf(state, [{ goodId: 'grain', units: grainWanted(island) }])
    return [{ kind: 'return', loads: [...wood, ...grain] }, ...builds]
  }
  const { village } = island
  const days = grainDays(island)
  const bread = withComing(state, grainWanted(island) > 0 ? [breadTask(state, island)] : [])
  const isBreadComing = bread.some(isComing)
  // A ship on the supply run sees to the bread; the captain is asked only when it runs out.
  const isSupplied = convoysOf(state.convoys).some(({ supply, captain }) => supply && captain)
  const isLow = days < LOW_BREAD_DAYS
  const story = village ? villageTasks(state, village) : []
  const waiting = waitingTasks(state, island)
  // Once the buildings stand, a level still lacking is the task itself, not a wait beside others.
  const isLevelLeft = village ? areGoalsMet(village) : isCampComplete(island) && !!island.winter
  const level = waiting.filter(({ kind }) => kind === 'level')
  const [first, ...rest]: IslandTask[] = [
    ...raidTasks(state),
    ...(isLow && !isBreadComing ? bread : []),
    ...story.filter(isWord),
    ...(canFoundVillage(state) ? [{ kind: 'village' } as const] : []),
    ...(isLevelLeft ? level : []),
    ...builds,
    ...story.filter((task) => !isWord(task)),
    ...(!isLow && !isSupplied && days < AMPLE_BREAD_DAYS ? bread : []),
    ...allBuilds.filter(isComing),
    ...(isBreadComing ? bread : []),
    ...workTasks(island),
    ...waiting.filter(({ kind }) => !isLevelLeft || kind !== 'level'),
  ]
  const ending = endingNow(state)?.kind
  return first ? [first, ...rest] : [{ kind: 'done', ...(ending && { ending }) }]
}

export type Seller = { portId: PortId; isCheap: boolean }

/** How many of the nearest ports are named. */
const SELLERS_SHOWN = 2

/**
 * Where to buy a good, from where the ship is now: the nearest ports that have it on the
 * market, and the nearest that makes it, where it is cheap. Ports short of it are left out.
 */
export const sellersOf = (state: GameState, goodId: GoodId): Seller[] => {
  const from = shipPosition(state)
  const sellers = OPEN_PORT_IDS.filter(
    (portId) => tradedGoods(portId).includes(goodId) && goodRole(portId, goodId) !== 'consumes',
  )
    .map((portId) => ({
      portId,
      isCheap: goodRole(portId, goodId) === 'produces',
      miles: distanceBetween(from, PORT_POSITIONS[portId]),
    }))
    .sort((a, b) => a.miles - b.miles)
  const near = sellers.slice(0, SELLERS_SHOWN)
  const cheap = sellers.find(({ isCheap }) => isCheap)
  return [...near, ...(cheap && !near.includes(cheap) ? [cheap] : [])].map(
    ({ portId, isCheap }) => ({ portId, isCheap }),
  )
}
