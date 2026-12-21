import { BENT_NAMES, FLEET_CAPTAIN_MAX_LEVEL } from '../data/convoys.ts'
import { SAILOR_WAGE } from '../data/crew.ts'
import { SKILLS } from '../data/skills.ts'
import { rankOf, xpForLevel } from '../engine/career.ts'
import {
  captainCosts,
  captainStrengths,
  captainWage,
  fleetCaptainLevel,
  type ConvoyCaptain,
} from '../engine/fleetCaptains.ts'

/** «рівень 9 · мореплавець»: what a hired captain is, in a few words. */
export const fleetCaptainTitle = (captain: ConvoyCaptain): string =>
  `рівень ${fleetCaptainLevel(captain)} · ${BENT_NAMES[captain.bent]}`

/** «Найкраще вміє: Самоук 5/5 · Боцман 2/5.», or a word for a novice with nothing learnt. */
export const fleetCaptainSkills = (captain: ConvoyCaptain): string => {
  const best = captainStrengths(captain)
  if (best.length === 0) return 'Ще нічого не вміє: новачок.'
  return `Найкраще вміє: ${best
    .map((skill) => {
      const { name, ranks } = SKILLS[skill]
      return ranks > 1 ? `${name} ${rankOf(captain, skill)}/${ranks}` : name
    })
    .join(' · ')}.`
}

/** How far he is toward his next level, from 0 to 1; 1 at the top. */
export const fleetCaptainProgress = (captain: ConvoyCaptain): number => {
  const level = fleetCaptainLevel(captain)
  if (level >= FLEET_CAPTAIN_MAX_LEVEL) return 1
  const from = xpForLevel(level)
  const to = xpForLevel(level + 1)
  return Math.min(1, Math.max(0, (captain.xp - from) / (to - from)))
}

/** His pay and his men's, as his boatswain's skill cuts the men's. */
export const fleetCaptainWages = (captain: ConvoyCaptain, sailors: number): number =>
  Math.round(captainWage(captain) + sailors * SAILOR_WAGE * captainCosts(captain).wages)
