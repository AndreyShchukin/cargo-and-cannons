import {
  BRANCHES,
  DUCATS_PER_XP,
  LEVEL_POWER,
  LEVEL_SCALE,
  MAX_LEVEL,
  NEW_PORT_XP,
  SKILLS,
  type SkillId,
} from '../data/skills.ts'
import type { PortId } from '../data/ports.ts'
import type { Prowess } from './battle.ts'
import { titlePoints } from './titles.ts'
import type { EstatePerks } from './production.ts'
import type { SeaLuck } from './events.ts'

/**
 * What the captain has learnt: experience gathered and skills chosen, in order,
 * and the ports he has called at (the first call at each teaches something).
 */
export type Career = { xp: number; skills: readonly SkillId[]; ports?: readonly PortId[] }

export const createCareer = (): Career => ({ xp: 0, skills: [] })

/** Experience a level asks for in all: 0, 30, 150, 380 and so on. */
export const xpForLevel = (level: number): number =>
  Math.round((LEVEL_SCALE * Math.max(0, level - 1) ** LEVEL_POWER) / 10) * 10

export const levelOf = (career: Career): number => {
  let level = 1
  while (level < MAX_LEVEL && career.xp >= xpForLevel(level + 1)) level++
  return level
}

/** Skill points earned in all: one for every level after the first, and the titles' own. */
export const earnedPoints = (level: number): number => level - 1 + titlePoints(level)

/** Skill points earned and not yet spent. */
export const freePoints = (career: Career): number =>
  Math.max(0, earnedPoints(levelOf(career)) - career.skills.length)

export const hasCalledAt = (career: Career, portId: PortId): boolean =>
  career.ports?.includes(portId) ?? false

/** The first call at a port: noted in the log, and worth some experience. */
export const callAt = (career: Career, portId: PortId): Career =>
  hasCalledAt(career, portId)
    ? career
    : gainXp({ ...career, ports: [...(career.ports ?? []), portId] }, NEW_PORT_XP)

export const hasSkill = (career: Career, skill: SkillId): boolean => career.skills.includes(skill)

export const gainXp = (career: Career, xp: number): Career =>
  xp > 0 ? { ...career, xp: career.xp + Math.round(xp) } : career

/** Experience for trading profit; a loss teaches nothing worth counting. */
export const profitXp = (profit: number): number => Math.max(0, Math.floor(profit / DUCATS_PER_XP))

/** A skill opens once every skill it grows from is learnt. */
export const isOpenToLearn = (career: Career, skill: SkillId): boolean =>
  !hasSkill(career, skill) &&
  SKILLS[skill].requires.every((needed: SkillId) => hasSkill(career, needed))

export type LearnError = 'no-points' | 'already-learnt' | 'locked'

export const learnSkill = (
  career: Career,
  skill: SkillId,
): { ok: true; career: Career } | { ok: false; error: LearnError } => {
  if (hasSkill(career, skill)) return { ok: false, error: 'already-learnt' }
  if (freePoints(career) <= 0) return { ok: false, error: 'no-points' }
  if (!BRANCHES[SKILLS[skill].branch].isOpen || !isOpenToLearn(career, skill))
    return { ok: false, error: 'locked' }
  return { ok: true, career: { ...career, skills: [...career.skills, skill] } }
}

/** How much faster the ship sails for what her captain knows. */
export const speedFactor = (career: Career): number =>
  1 + (hasSkill(career, 'selfTaught') ? 0.05 : 0) + (hasSkill(career, 'sailMaster') ? 0.05 : 0)

/** Share knocked off buying, and off what a port keeps when it buys. */
export const HAGGLER_DISCOUNT = 0.02
export const DEALER_SPREAD_CUT = 0.02

/** Loan share of assets for a captain the bankers trust. */
export const TRUSTED_LOAN_SHARE = 0.75

/** Extra workshop output for a master of the craft. */
export const MASTER_CRAFT_BONUS = 0.2

/** A sailor's bounty for a good recruiter. */
export const RECRUITER_PRICE = 3

/** How much wider a sharp lookout sees. */
export const LOOKOUT_FACTOR = 1.5

/** Volleys hit this much harder with the gunner. */
export const GUNNER_BONUS = 0.15

/** Boarders count this much more with the boarder. */
export const BOARDER_BONUS = 0.25

/** Added to every chance of getting away with the slippery captain. */
export const SLIPPERY_BONUS = 0.1

/** Patching in battle mends this much more with the carpenter, and once more a battle. */
export const CARPENTER_FACTOR = 1.5

/** Pirates' chance of spotting a dreaded captain, against the usual. */
export const DREAD_FACTOR = 0.5

/** Plunder grows by this share with the privateer. */
export const PRIVATEER_BONUS = 0.3

/** What the warrior's skills bring to a fight, for the battle engine. */
export const prowessOf = (career: Career): Prowess => ({
  gunnery: 1 + (hasSkill(career, 'gunner') ? GUNNER_BONUS : 0),
  boarding: 1 + (hasSkill(career, 'boarder') ? BOARDER_BONUS : 0),
  escape: hasSkill(career, 'slippery') ? SLIPPERY_BONUS : 0,
  repair: hasSkill(career, 'carpenter') ? CARPENTER_FACTOR : 1,
  extraRepairs: hasSkill(career, 'carpenter') ? 1 : 0,
  plunder: 1 + (hasSkill(career, 'privateer') ? PRIVATEER_BONUS : 0),
})

/** How readily pirates catch sight of the captain, against the usual. */
export const dreadOf = (career: Career): number => (hasSkill(career, 'dreaded') ? DREAD_FACTOR : 1)

/** Warehouses hold this much more for the storekeeper. */
export const STOREKEEPER_FACTOR = 1.5

/** Houses bring this much more rent for the landlord. */
export const LANDLORD_FACTOR = 1.25

/** A good master's stewards keep this share of their sales instead of the usual. */
export const GOOD_MASTER_COMMISSION = 0.15

/** Standing earned with a country grows by this much for a friend of the magistrates. */
export const CONNECTED_FACTOR = 1.5

/** Hold space grows by this much with roomy stowage. */
export const ROOMY_HOLD_FACTOR = 1.1

/** Chances of finding a wreck and of a fair wind, for the pilot and the wind catcher. */
export const PILOT_FACTOR = 2
export const WIND_CATCHER_FACTOR = 2

/** The ship's daily upkeep for a thrifty skipper. */
export const THRIFTY_FACTOR = 0.5

/** Cannons cost this share of the price with a founder friend. */
export const FOUNDER_FACTOR = 0.75

/** Pirates settle for this share of the tribute with a good talker. */
export const PARLEY_FACTOR = 0.5

/** The navies hunt this share of the usual days with friends at court. */
export const PARDON_FACTOR = 0.5

/** Pirate-hunt rewards grow by this share for a bounty hunter. */
export const BOUNTY_BONUS = 0.5

export const estatePerksOf = (career: Career): EstatePerks => ({
  storeFactor: hasSkill(career, 'storekeeper') ? STOREKEEPER_FACTOR : 1,
  rentFactor: hasSkill(career, 'landlord') ? LANDLORD_FACTOR : 1,
  ...(hasSkill(career, 'goodMaster') && { commission: GOOD_MASTER_COMMISSION }),
})

export const seaLuckOf = (career: Career): SeaLuck => ({
  wreck: hasSkill(career, 'pilot') ? PILOT_FACTOR : 1,
  fairWind: hasSkill(career, 'windCatcher') ? WIND_CATCHER_FACTOR : 1,
})

export const holdFactorOf = (career: Career): number =>
  hasSkill(career, 'roomyHold') ? ROOMY_HOLD_FACTOR : 1

export const upkeepFactorOf = (career: Career): number =>
  hasSkill(career, 'thrifty') ? THRIFTY_FACTOR : 1

export const cannonPriceFactorOf = (career: Career): number =>
  hasSkill(career, 'founder') ? FOUNDER_FACTOR : 1

export const tributeFactorOf = (career: Career): number =>
  hasSkill(career, 'parley') ? PARLEY_FACTOR : 1

export const wantedFactorOf = (career: Career): number =>
  hasSkill(career, 'pardoned') ? PARDON_FACTOR : 1

export const huntBonusOf = (career: Career): number =>
  hasSkill(career, 'bountyHunter') ? 1 + BOUNTY_BONUS : 1

export const standingFactorOf = (career: Career): number =>
  hasSkill(career, 'wellConnected') ? CONNECTED_FACTOR : 1
