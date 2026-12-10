import {
  BRANCHES,
  DUCATS_PER_XP,
  LEVEL_STEP,
  MAX_LEVEL,
  SKILL_IDS,
  SKILLS,
  type SkillId,
} from '../data/skills.ts'
import type { Prowess } from './battle.ts'

/** What the captain has learnt: experience gathered and skills chosen, in order. */
export type Career = { xp: number; skills: readonly SkillId[] }

export const createCareer = (): Career => ({ xp: 0, skills: [] })

/** Experience a level asks for in all: 0, 100, 300, 600 and so on. */
export const xpForLevel = (level: number): number => (LEVEL_STEP * (level - 1) * level) / 2

export const levelOf = (career: Career): number => {
  let level = 1
  while (level < MAX_LEVEL && career.xp >= xpForLevel(level + 1)) level++
  return level
}

/** Skill points earned and not yet spent: one for every level after the first. */
export const freePoints = (career: Career): number => levelOf(career) - 1 - career.skills.length

export const hasSkill = (career: Career, skill: SkillId): boolean => career.skills.includes(skill)

export const gainXp = (career: Career, xp: number): Career =>
  xp > 0 ? { ...career, xp: career.xp + Math.round(xp) } : career

/** Experience for trading profit; a loss teaches nothing worth counting. */
export const profitXp = (profit: number): number => Math.max(0, Math.floor(profit / DUCATS_PER_XP))

/** A branch's skills open one after another: the next is the first not yet learnt. */
export const nextInBranch = (career: Career, skill: SkillId): boolean => {
  const { branch } = SKILLS[skill]
  const line = SKILL_IDS.filter((each) => SKILLS[each].branch === branch)
  return line.find((each) => !hasSkill(career, each)) === skill
}

export type LearnError = 'no-points' | 'already-learnt' | 'locked'

export const learnSkill = (
  career: Career,
  skill: SkillId,
): { ok: true; career: Career } | { ok: false; error: LearnError } => {
  if (hasSkill(career, skill)) return { ok: false, error: 'already-learnt' }
  if (freePoints(career) <= 0) return { ok: false, error: 'no-points' }
  if (!BRANCHES[SKILLS[skill].branch].isOpen || !nextInBranch(career, skill))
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
