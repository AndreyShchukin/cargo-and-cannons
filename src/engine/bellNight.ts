import { SHIP_ARMS } from '../data/battle.ts'
import {
  CITY_ALLIES,
  COAST,
  CROWN_ALLIES,
  CROWN_ALLIES_MOST,
  KRUK_ALLY,
  PIETER_ALLY,
  REEFS,
  SQUADRON_SIZE,
  type Ally,
  type NightWay,
} from '../data/bellNight.ts'
import { NPCS, SQUADRON_IDS, type Escort, type SquadronId } from '../data/fleet.ts'
import { CROWN_IDS, SEAL_STANDING, type CrownId } from '../data/freeCity.ts'
import type { SecrecyZone } from '../data/secrecy.ts'
import { isHarbourGiven, type Raiders } from './raiders.ts'
import { createRng } from './rng.ts'
import type { Saldana } from './saldana.ts'

/** The night of the bell: who comes, who stands by the city, and where the false lights lead. */

/** The night while it lasts: from the bell until the dawn, however long the captain thinks. */
export type BellNight = {
  struckOn: number
  /** Ships still to be met, the flagship first while she is among them. */
  squadron: readonly SquadronId[]
  /** The king's letter was burnt: the city answers with a no. */
  isRefused?: true
  /** The false lights have been lit; they work once. */
  areLightsSpent?: true
}

/** The night the city lived through, and how. */
export type NightHeld = { day: number; way: NightWay }

/** The ships the king sends: by how well the island is hidden, what don Enrique was told, and the nights already lost. */
export const squadronOf = (
  zone: SecrecyZone | undefined,
  saldana: Pick<Saldana, 'deal'> | undefined,
  nightsLost: number,
): readonly SquadronId[] => {
  const sent = zone === 'known' ? SQUADRON_SIZE.many : SQUADRON_SIZE.few
  const lured = saldana?.deal?.answer === 'false' ? 1 : 0
  return SQUADRON_IDS.slice(0, Math.max(1, sent - lured - nightsLost))
}

/** One of the king's ships as she sails behind her leader. */
export const asEscort = (id: SquadronId): Escort => {
  const { name, type, speed } = NPCS[id]
  const { cannons, crew } = SHIP_ARMS[id]
  return { name, type, cannons, crew, speed }
}

/** Everybody who would fight for the city tonight, those who always come first. */
export const alliesOf = (
  raiders: Raiders | undefined,
  standing: (crown: CrownId) => number,
): readonly Ally[] => {
  const friends = CROWN_IDS.map((crown) => ({ crown, standing: standing(crown) }))
    .filter((friend) => friend.standing >= SEAL_STANDING)
    .sort((a, b) => b.standing - a.standing)
    .slice(0, CROWN_ALLIES_MOST)
  return [
    ...CITY_ALLIES,
    ...(raiders && isHarbourGiven(raiders) ? [KRUK_ALLY] : []),
    ...(raiders?.pieter?.state === 'repaid' ? [PIETER_ALLY] : []),
    ...friends.map(({ crown }) => CROWN_ALLIES[crown]),
  ]
}

type Point = { x: number; y: number }

/** Where the wind blows towards, by the quarter it comes from. */
const WINDS = [
  { from: 'west', push: { x: 1, y: 0 } },
  { from: 'north-west', push: { x: 0.7, y: 0.3 } },
  { from: 'north-east', push: { x: -0.7, y: 0.3 } },
  { from: 'east', push: { x: -1, y: 0 } },
] as const

export type NightWind = (typeof WINDS)[number]['from']

/** The night at sea: the same for the same bell, whenever the captain looks. */
export type NightSea = { wind: NightWind; push: Point; starts: readonly Point[] }

export const nightSeaOf = ({ struckOn }: Pick<BellNight, 'struckOn'>): NightSea => {
  const rng = createRng(struckOn * 6151 + 1606)
  const { from, push } = WINDS[Math.floor(rng() * WINDS.length)] ?? WINDS[0]
  return {
    wind: from,
    push,
    starts: COAST.starts.map((x) => ({
      x: Math.round(x + (rng() * 2 - 1) * COAST.jitter),
      y: COAST.startY,
    })),
  }
}

/** The shoreline: how far down the coast's picture the land begins. */
export const shoreAt = (x: number): number =>
  466 + 14 * Math.sin(x / 92) + 9 * Math.sin(x / 41 + 1)

const isOnReef = ({ x, y }: Point): boolean =>
  REEFS.some((reef) => ((x - reef.x) / reef.rx) ** 2 + ((y - reef.y) / reef.ry) ** 2 <= 1)

/**
 * Where one ship goes: to a light and maybe onto a reef, or past them all to the harbour's mouth.
 * `warned`: another ship struck ahead of her on the way to the same light, and she turned off.
 */
export type Course = {
  path: readonly Point[]
  end: 'reef' | 'warned' | 'shore' | 'deep'
  /** The light she steers for, by its place in the list. */
  light?: number
}

const away = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y)

/** The nearest light a ship can see from where she comes out of the fog. */
const lightSeen = (from: Point, lights: readonly number[]): number | undefined => {
  let best: number | undefined
  let nearest: number = COAST.sight
  lights.forEach((x, index) => {
    const miles = away(from, { x, y: shoreAt(x) })
    if (miles > nearest) return
    nearest = miles
    best = index
  })
  return best
}

/** She steers for the light, and the wind sets her to leeward all the way in. */
const courseOf = (from: Point, push: Point, lights: readonly number[]): Course => {
  const light = lightSeen(from, lights)
  const x = light === undefined ? undefined : lights[light]
  if (light === undefined || x === undefined)
    return { path: [from, { x: from.x, y: from.y + 90 }, COAST.harbour], end: 'deep' }
  const goal = { x, y: shoreAt(x) }
  const path: Point[] = [from]
  let at = from
  while (away(at, goal) > COAST.step * 2) {
    const miles = away(at, goal)
    // Close in she sees the shore and holds her own against the wind.
    const slip = COAST.drift * Math.min(1, miles / 160)
    at = {
      x: at.x + ((goal.x - at.x) / miles + push.x * slip) * COAST.step,
      y: at.y + ((goal.y - at.y) / miles + push.y * slip) * COAST.step,
    }
    path.push(at)
    if (isOnReef(at)) return { path, end: 'reef', light }
  }
  return { path: [...path, goal], end: 'shore', light }
}

/** Where every ship of the squadron goes with the lights set so. */
export const coursesOf = (
  { starts, push }: NightSea,
  ships: number,
  lights: readonly number[],
): Course[] => {
  const courses = starts.slice(0, ships).map((from) => courseOf(from, push, lights))
  // One light deceives one ship: whoever comes behind sees her strike.
  const isAhead = (other: Course, index: number, course: Course, own: number): boolean =>
    other.end === 'reef' &&
    other.light === course.light &&
    (other.path.length < course.path.length ||
      (other.path.length === course.path.length && index < own))
  return courses.map((course, own) =>
    course.end === 'reef' && courses.some((other, index) => isAhead(other, index, course, own))
      ? { ...course, path: course.path.slice(0, -8), end: 'warned' }
      : course,
  )
}
