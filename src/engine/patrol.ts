import {
  LOST_SIGHT,
  NAVY_CATCH_RANGE,
  NAVY_CHASE_DAYS,
  NAVY_SIGHT,
  NAVY_SPOT_CHANCE,
  SHIP_ARMS,
} from '../data/battle.ts'
import { CRUISER_REST_DAYS, NPCS, type NpcId } from '../data/fleet.ts'
import type { GeoPoint } from '../data/map.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  giveUpChase,
  headFor,
  isGone,
  isInPort,
  npcSpeed,
  sinkShip,
  type Fleet,
  type NpcShip,
} from './fleet.ts'
import { captainEdge, victor } from './npcCaptains.ts'
import type { Rng } from './rng.ts'
import { distanceBetween } from './travel.ts'
import { fixAlong } from './voyage.ts'

/** A fight between two of the world's ships, as the news tells it. */
export type SeaBattle = { winner: NpcId; loser: NpcId; at: GeoPoint }

export type PatrolOutcome = { fleet: Fleet; battles: SeaBattle[] }

/** Out on the sea and fit to fight: not sunk, only drifting a day or two. */
const isAbout = (ship: NpcShip): boolean =>
  !isGone(ship) && !isInPort(ship) && ship.restDays <= CRUISER_REST_DAYS.max

const isNavy = (ship: NpcShip): boolean => NPCS[ship.id].kind === 'navy'
const isPirateShip = (ship: NpcShip): boolean => NPCS[ship.id].kind === 'pirate'

/** Where a ship will be after one more day on her course. */
const dayAhead = (ship: NpcShip): GeoPoint =>
  ship.course && ship.restDays === 0
    ? fixAlong(ship.course.path, ship.course.sailed + npcSpeed(ship)).at
    : ship.at

/**
 * A ship's fighting weight: guns, men and timbers. The square root keeps the
 * odds from being foregone, so a lucky corsair can still beat a galleon.
 */
const weightOf = (id: NpcId): number => {
  const arms = SHIP_ARMS[id]
  return Math.sqrt(arms.cannons * 4 + arms.crew / 2 + SHIP_TYPES[NPCS[id].type].hull / 4)
}

/** A ship's fighting weight with her captain's skill counted in. */
const commanded = (ship: NpcShip): number => weightOf(ship.id) * captainEdge(ship)

/** A pirate's fighting weight, her captain's skill counted, for convoy ships that meet her. */
export const pirateWeight = (ship: NpcShip): number => commanded(ship)

/** Chance the warship wins against the pirate: ships, guns, men and the captains' skill. */
export const navyOdds = (navy: NpcShip, pirate: NpcShip): number => {
  const ours = commanded(navy)
  return ours / (ours + commanded(pirate))
}

/** The winner drops her chase and drifts a day where the fight was; her captain is a level wiser. */
const victorious = (ship: NpcShip): NpcShip => {
  const { chase: _over, ...rest } = ship
  return { ...rest, restDays: 1, captain: victor(ship) }
}

/** The nearest pirate a warship can see, out on the hunt and not chased by another. */
const pirateInSight = (navy: NpcShip, fleet: Fleet, hunted: Set<NpcId>): NpcShip | undefined =>
  fleet
    .filter((ship) => isPirateShip(ship) && isAbout(ship) && !hunted.has(ship.id))
    .map((ship) => ({ ship, miles: distanceBetween(ship.at, navy.at) }))
    .filter(({ miles }) => miles <= NAVY_SIGHT)
    .sort((a, b) => a.miles - b.miles)[0]?.ship

/**
 * Dusk for the warships: those in reach of the pirate they hunt bring her to
 * battle, others keep after her or give up, and idle ones look for prey.
 */
export const patrol = (start: Fleet, rng: Rng): PatrolOutcome => {
  let fleet = start
  const battles: SeaBattle[] = []
  const replace = (next: NpcShip) => {
    fleet = fleet.map((ship) => (ship.id === next.id ? next : ship))
  }
  const find = (id: NpcId) => fleet.find((ship) => ship.id === id)
  for (const { id } of start) {
    const navy = find(id)
    if (!navy || !isNavy(navy) || isGone(navy) || isInPort(navy) || navy.chase?.target === 'player')
      continue
    const target = navy.chase?.target
    if (target !== undefined) {
      const pirate = find(target)
      if (!pirate || !isAbout(pirate)) {
        replace(giveUpChase(navy, rng))
        continue
      }
      const miles = distanceBetween(navy.at, pirate.at)
      if (miles <= NAVY_CATCH_RANGE) {
        const navyWins = rng() < navyOdds(navy, pirate)
        const [winner, loser] = navyWins ? [navy, pirate] : [pirate, navy]
        battles.push({ winner: winner.id, loser: loser.id, at: navy.at })
        replace(victorious(winner))
        replace(sinkShip(loser, rng))
        continue
      }
      const days = (navy.chase?.days ?? 0) + 1
      if (days >= NAVY_CHASE_DAYS || miles > NAVY_SIGHT + LOST_SIGHT) {
        replace(giveUpChase(navy, rng))
        continue
      }
      replace(headFor({ ...navy, chase: { target, days } }, dayAhead(pirate)))
      continue
    }
    if (navy.restDays > 0) continue
    const hunted = new Set(
      fleet.flatMap((ship) =>
        ship.chase && ship.chase.target !== 'player' ? [ship.chase.target] : [],
      ),
    )
    const pirate = pirateInSight(navy, fleet, hunted)
    if (!pirate || rng() >= NAVY_SPOT_CHANCE) continue
    replace(headFor({ ...navy, chase: { target: pirate.id, days: 0 } }, dayAhead(pirate)))
  }
  return { fleet, battles }
}
