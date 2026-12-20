import { convoySpeed, convoysOf, type Convoys } from '../../engine/convoys.ts'
import type { EstatePerks } from '../../engine/production.ts'
import { NPCS, escortsOf, type NpcId, type NpcKind, type NpcSpec } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { isOutOfSight, sailedBy, type Fleet, type NpcShip } from '../../engine/fleet.ts'
import { fixAlong } from '../../engine/voyage.ts'
import type { SeaBattle } from '../../engine/patrol.ts'
import { mapHeading, project, type MapPoint } from './projection.ts'
import { isInSight } from './sight.ts'
import { formatDays } from '../format.ts'
import type { GameState } from '../../state/game.ts'
import type { LastSeen } from './LastSeenMark.tsx'

/** Another ship as the player sees her on the map this frame. */
export type NpcSighting = {
  id: NpcId
  kind: NpcKind
  type: ShipTypeId
  at: MapPoint
  heading: number
  /** The escorts sailing with her when a squadron comes to detain the player, drawn astern of her. */
  escorts?: readonly ShipTypeId[]
}

/** A squadron on its way to detain the player sails as one: the leader and her escorts. */
const escortTypes = (ship: NpcShip): { escorts?: readonly ShipTypeId[] } =>
  ship.chase?.arrest ? { escorts: escortsOf(ship.id).map(({ type }) => type) } : {}

const astern = (id: NpcId): number => {
  const spec: NpcSpec = NPCS[id]
  return spec.astern ?? 0
}

/** A ship lying still faces west, like ships in harbour. */
const RESTING_HEADING = 270

/** Where a ship is partway through the day, gliding like the player's own. */
const sightingOf = (ship: NpcShip, dayFraction: number): NpcSighting => {
  const { id } = ship
  const { kind, type } = NPCS[id]
  const { course } = ship
  if (!course)
    return { id, kind, type, at: project(ship.at), heading: RESTING_HEADING, ...escortTypes(ship) }
  // A ship resting today stays put, even with a course still ahead of her.
  // A fleet sails in line: each ship her own few miles astern of the leader.
  const sailed = Math.max(0, sailedBy(ship, dayFraction) - (astern(id)))
  const here = project(fixAlong(course.path, sailed).at)
  // Looking back along the course keeps a ship that has stopped facing the way she came.
  const behind = project(fixAlong(course.path, Math.max(0, sailed - 2)).at)
  const heading =
    here.x === behind.x && here.y === behind.y ? RESTING_HEADING : mapHeading(behind, here)
  return { id, kind, type, at: here, heading, ...escortTypes(ship) }
}

/**
 * The other ships the player can see: those out of harbour within the
 * lookout's sight. Beyond it nobody knows who sails there.
 */
export const sightedShips = (
  fleet: Fleet,
  lookout: MapPoint,
  dayFraction: number,
  radius: number,
): NpcSighting[] =>
  fleet
    .filter((ship) => !isOutOfSight(ship))
    .map((ship) => sightingOf(ship, dayFraction))
    .filter(({ at }) => isInSight(at, lookout, radius))

export const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** «Флейт «Свята Анна»», for screen readers. */
export const npcLabel = (id: NpcId): string => capitalized(NPCS[id].name)

/** «шебеку «Морський вовк»»: a ship's name as the one beaten. */
const accusative = (name: string): string => name.replace(/^шебека/, 'шебеку')

/** The news of a sea fight, as a line in the log. */
export const battleNews = ({ winner, loser }: SeaBattle): string =>
  `Морський бій на обрії: ${NPCS[winner].name} розбиває ${accusative(NPCS[loser].name)}.`

/** One of the player's convoy ships as drawn on the map this frame. */
export type ConvoySighting = {
  id: string
  name: string
  type: ShipTypeId
  at: MapPoint
  heading: number
}

/** The player's convoy ships at sea, gliding along their courses; those in port are not drawn. */
export const convoySightings = (
  convoys: Convoys | undefined,
  dayFraction: number,
  perks?: EstatePerks,
): ConvoySighting[] =>
  convoysOf(convoys).flatMap((convoy) => {
    const { course } = convoy
    if (!course) return []
    const sailed = Math.min(course.path.distance, course.sailed + dayFraction * convoySpeed(convoy, perks))
    const here = project(fixAlong(course.path, Math.max(0, sailed)).at)
    const behind = project(fixAlong(course.path, Math.max(0, sailed - 2)).at)
    const heading =
      here.x === behind.x && here.y === behind.y ? RESTING_HEADING : mapHeading(behind, here)
    return [{ id: convoy.id, name: convoy.name, type: convoy.ship.type, at: here, heading }]
  })

/** «сьогодні», «вчора», «5 днів тому». */
export const daysAgoText = (days: number): string =>
  days <= 0 ? 'сьогодні' : days === 1 ? 'вчора' : `${formatDays(days)} тому`

/** «Морський вовк» out of «шебека «Морський вовк»». */
const shipName = (id: NpcId): string => NPCS[id].name.replace(/^[^«]*/, '') || NPCS[id].name

/**
 * Hunted pirates out of sight, marked where they were last seen. One in
 * sight now is drawn as herself, so she gets no mark.
 */
export const lastSeenMarks = (
  game: Pick<GameState, 'sightings' | 'day'>,
  inSight: readonly { id: string }[],
): LastSeen[] =>
  Object.entries(game.sightings ?? {}).flatMap(([id, seen]) =>
    !seen || !isNpcId(id) || inSight.some((ship) => ship.id === id)
      ? []
      : [{ id, at: project(seen.at), name: shipName(id), when: daysAgoText(game.day - seen.day) }],
  )

const isNpcId = (id: string): id is NpcId => id in NPCS
