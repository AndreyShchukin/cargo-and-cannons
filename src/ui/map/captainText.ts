import { NPCS } from '../../data/fleet.ts'
import type { GeoPoint } from '../../data/map.ts'
import { SKILLS } from '../../data/skills.ts'
import { rankOf } from '../../engine/career.ts'
import { isGone, type NpcShip } from '../../engine/fleet.ts'
import { distanceBetween } from '../../engine/travel.ts'
import {
  bestSkills,
  captainLevel,
  captainOf,
  famousName,
  levelAsSeen,
  seesSkills,
} from '../../engine/npcCaptains.ts'

/** What the lookouts say of the captain over there: his name if he is famous, and his level. */
export const captainLine = (ship: NpcShip, lookoutRank: number): string => {
  const { from, to } = levelAsSeen(captainLevel(ship), lookoutRank)
  const level = from === to ? `рівень ${from}` : `рівень ${from}–${to}`
  const name = famousName(ship)
  return name ? `Капітан ${name} · ${level}` : `Капітан · ${level}`
}

/** His strongest skills with their ranks, once the lookouts can read them; undefined before. */
export const captainSkillsLine = (ship: NpcShip, lookoutRank: number): string | undefined => {
  if (!seesSkills(lookoutRank)) return undefined
  const captain = captainOf(ship)
  const best = bestSkills(captain)
  if (best.length === 0) return 'Навичок не видно: новачок.'
  return `Сильний у: ${best
    .map((skill) => {
      const { name, ranks } = SKILLS[skill]
      return ranks > 1 ? `${name} ${rankOf(captain, skill)}/${ranks}` : name
    })
    .join(' · ')}.`
}

/** Miles from a port within which the taverns there talk of a corsair. */
export const GOSSIP_MILES = 1200

/**
 * What the sailors at a tavern table say of the nearest corsair to their port:
 * her name, her captain's name and level, his best skills. Taverns know a
 * captain better than any lookout.
 */
export const pirateGossip = (fleet: readonly NpcShip[], at: GeoPoint): string | undefined => {
  const nearest = fleet
    .filter((ship) => NPCS[ship.id].kind === 'pirate' && !isGone(ship))
    .map((ship) => ({ ship, miles: distanceBetween(ship.at, at) }))
    .filter(({ miles }) => miles <= GOSSIP_MILES)
    .sort((a, b) => a.miles - b.miles)[0]?.ship
  if (!nearest) return undefined
  const spec = NPCS[nearest.id]
  const name = famousName(nearest)
  const who = name ? `капітан ${name}` : 'її капітан'
  const skills = captainSkillsLine(nearest, 3)
  return `Кажуть, неподалік ходить ${spec.name}: ${who}, рівень ${captainLevel(nearest)}. ${skills ?? ''}`.trim()
}
