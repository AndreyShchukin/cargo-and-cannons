import {
  FLEET_CAPTAIN_MAX_LEVEL,
  FLEET_CAPTAIN_PACE,
  FLEET_CAPTAIN_PAY,
  FLEET_CAPTAIN_SKIM,
  TAVERN_CAPTAIN_LEVELS,
  type CaptainBent,
} from '../data/convoys.ts'
import {
  MERCHANT_BUY_DISCOUNT,
  MERCHANT_SPREAD,
  NAVIGATOR_SPEED_BONUS,
  OFFICERS,
  type OfficerRole,
} from '../data/crew.ts'
import type { SkillId } from '../data/skills.ts'
import {
  dealOf,
  duesFactorOf,
  freePoints,
  gainXp,
  haggleOf,
  learnSkill,
  levelOf,
  prowessOf,
  rankOf,
  speedFactor,
  upkeepFactorOf,
  wageFactorOf,
  xpForLevel,
  type Career,
} from './career.ts'
import { withHelpers } from './crew.ts'
import { TRADE_SPREAD } from './trade.ts'
import { bestSkills, CAPTAIN_EDGE, mateHelp, matesAt } from './npcCaptains.ts'

/**
 * A captain the player hires to sail one of his ships: a level and skills
 * from the same table as the player's own. He spends his points himself, by
 * his bent, and grows with every voyage.
 */
export type ConvoyCaptain = {
  name: string
  xp: number
  skills: SkillId[]
  bent: CaptainBent
}

/** A skill to learn in full, or only up to so many ranks (enough to open what grows from it). */
type Habit = SkillId | readonly [SkillId, number]

/**
 * The skills each bent learns, in this order, as each row opens. The first
 * ones are those that tell at the helm of a convoy ship; the rest fill out
 * the branch.
 */
export const FLEET_HABITS: Record<CaptainBent, readonly Habit[]> = {
  merchant: [
    'haggler',
    'dealer',
    'selfTaught',
    'customsFriend',
    ['recruiter', 1],
    'boatswain',
    'marketWise',
    'storekeeper',
    'masterCraft',
    'wholesaler',
    'slippery',
    'gunner',
  ],
  sailor: [
    'selfTaught',
    ['recruiter', 1],
    'boatswain',
    ['sharpLookout', 1],
    'windCatcher',
    'cleanHold',
    'thrifty',
    'pilot',
    'oldSalt',
    'oceanNavigator',
    'sailMaster',
    'shipwright',
    'haggler',
    'slippery',
  ],
  warrior: [
    'gunner',
    'boarder',
    'slippery',
    'loader',
    'topmen',
    'carpenter',
    'tactician',
    'ironDiscipline',
    'flagship',
    'selfTaught',
    'privateer',
  ],
}

/** The next rank his habits call for, if he may learn it now. */
const nextRank = (career: Career, habit: Habit) => {
  const [skill, most] = typeof habit === 'string' ? [habit, Infinity] : habit
  if (rankOf(career, skill) >= most) return undefined
  const learnt = learnSkill(career, skill)
  return learnt.ok ? learnt.career : undefined
}

/** Every free point spent by his bent, rank by rank. */
const trained = (career: Career, bent: CaptainBent): SkillId[] => {
  let next = career
  for (let guard = 0; guard < 200 && freePoints(next) > 0; guard++) {
    const learnt = FLEET_HABITS[bent].map((habit) => nextRank(next, habit)).find(Boolean)
    if (!learnt) break
    next = learnt
  }
  return [...next.skills]
}

/** A captain of this level, his points spent as his bent would. */
export const captainAt = (name: string, level: number, bent: CaptainBent): ConvoyCaptain => {
  const xp = xpForLevel(Math.min(FLEET_CAPTAIN_MAX_LEVEL, Math.max(1, level)))
  return { name, xp, skills: trained({ xp, skills: [] }, bent), bent }
}

export const fleetCaptainLevel = (captain: ConvoyCaptain): number =>
  Math.min(FLEET_CAPTAIN_MAX_LEVEL, levelOf(captain))

/** Experience on top: at a new level he learns what his bent tells him. */
export const seasoned = (captain: ConvoyCaptain, xp: number): ConvoyCaptain => {
  const top = xpForLevel(FLEET_CAPTAIN_MAX_LEVEL)
  if (xp <= 0 || captain.xp >= top) return captain
  const gained = gainXp(captain, xp)
  const next = { ...captain, xp: Math.min(top, gained.xp) }
  if (levelOf(next) === levelOf(captain)) return next
  return { ...next, skills: trained(next, captain.bent) }
}

/** Levels the three old grades of hired captain (mate, skipper, master) stand for now. */
const TIER_LEVELS = [4, 9, 15] as const

/** A captain from an older save, kept by his grade: a mate trades, a master sails. */
export const captainFromTier = (name: string, tier: number): ConvoyCaptain => {
  const index = Math.min(2, Math.max(0, tier - 1))
  const bent: CaptainBent = (['merchant', 'sailor', 'sailor'] as const)[index] ?? 'sailor'
  return captainAt(name, TIER_LEVELS[index] ?? 4, bent)
}

/** The best level a tavern seats for a player of this level. */
export const tavernCeiling = (playerLevel: number): number =>
  Math.min(
    TAVERN_CAPTAIN_LEVELS.most,
    Math.max(TAVERN_CAPTAIN_LEVELS.least, playerLevel + TAVERN_CAPTAIN_LEVELS.ahead),
  )

/** Whom a captain of each bent takes on first as he rises: only those who tell on a trading round. */
export const FLEET_MATES = {
  merchant: ['merchant', 'navigator', 'lieutenant'],
  sailor: ['navigator', 'merchant', 'lieutenant'],
  warrior: ['lieutenant', 'navigator', 'merchant'],
} as const satisfies Record<CaptainBent, readonly OfficerRole[]>

/** The helpers he has gathered aboard. */
export const fleetMates = (captain: ConvoyCaptain): OfficerRole[] =>
  matesAt<OfficerRole>(FLEET_MATES[captain.bent], fleetCaptainLevel(captain))

const helpFrom = (captain: ConvoyCaptain, role: OfficerRole): number =>
  mateHelp(fleetMates(captain), role)

/** His daily pay and his helpers', without the sailors': a better man asks more. */
export const captainWage = (captain: ConvoyCaptain): number =>
  Math.round(FLEET_CAPTAIN_PAY.base + FLEET_CAPTAIN_PAY.perLevel * fleetCaptainLevel(captain)) +
  fleetMates(captain).reduce((sum, role) => sum + OFFICERS[role].wage, 0)

/** Share of her best speed he gets out of her: his level, and the sailor's skills. */
export const captainPace = (captain: ConvoyCaptain): number =>
  Math.min(
    FLEET_CAPTAIN_PACE.most,
    FLEET_CAPTAIN_PACE.base + FLEET_CAPTAIN_PACE.perLevel * (fleetCaptainLevel(captain) - 1),
  ) *
  speedFactor(captain) *
  (1 + NAVIGATOR_SPEED_BONUS * helpFrom(captain, 'navigator'))

/** Share of every deal that sticks to his fingers, less as he rises. */
export const captainSkim = (captain: ConvoyCaptain): number =>
  Math.max(
    0,
    FLEET_CAPTAIN_SKIM.base - FLEET_CAPTAIN_SKIM.perLevel * (fleetCaptainLevel(captain) - 1),
  )

/**
 * What his merchant's skills, and a merchant beside him, do to prices: cheaper
 * buying, and selling with less left to the port, never above its own price.
 */
export const captainTrade = (captain: ConvoyCaptain): { buy: number; sell: number } => ({
  buy: 1 - haggleOf(captain) - MERCHANT_BUY_DISCOUNT * helpFrom(captain, 'merchant'),
  sell:
    1 +
    Math.min(
      TRADE_SPREAD,
      dealOf(captain) + (TRADE_SPREAD - MERCHANT_SPREAD) * helpFrom(captain, 'merchant'),
    ),
})

/** His sailors' pay, the ship's upkeep and the port's dues, as his skills cut them. */
export const captainCosts = (
  captain: ConvoyCaptain,
): { wages: number; upkeep: number; dues: number } => ({
  wages: wageFactorOf(captain),
  upkeep: upkeepFactorOf(captain),
  dues: duesFactorOf(captain),
})

/**
 * How much heavier he makes her in a fight with a pirate: his guns, his
 * boarders and his helm, with a little for his years; never more than a
 * captain can give.
 */
export const captainFight = (captain: ConvoyCaptain): number => {
  const prowess = withHelpers(prowessOf(captain), {
    lieutenant: helpFrom(captain, 'lieutenant'),
    surgeon: 0,
  })
  const skill = (prowess.gunnery / prowess.reload + prowess.boarding + prowess.helm) / 3
  const years = 1 + (0.1 * (fleetCaptainLevel(captain) - 1)) / (FLEET_CAPTAIN_MAX_LEVEL - 1)
  return Math.min(1 + CAPTAIN_EDGE, skill * years)
}

/** Extra chance he shows a pirate her heels: the slippery skill. */
export const captainEscape = (captain: ConvoyCaptain): number =>
  Math.min(CAPTAIN_EDGE, prowessOf(captain).escape)

/** The skills he is best at, most ranks first. */
export const captainStrengths = (captain: ConvoyCaptain, count = 3): SkillId[] =>
  bestSkills({ ...captain, generation: 0 }, count)
