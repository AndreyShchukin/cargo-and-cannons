import { NO_DECK_PERKS, type DeckPerks } from '../data/deckBattle.ts'
import {
  BRANCHES,
  DUCATS_PER_XP,
  LEVEL_POWER,
  LEVEL_SCALE,
  MAX_LEVEL,
  NEW_PORT_XP,
  ROW_POINTS,
  SKILLS,
  type BranchId,
  type SkillId,
} from '../data/skills.ts'
import type { PortId } from '../data/ports.ts'
import type { RelicId } from '../data/relics.ts'
import type { Prowess } from './battle.ts'
import { relicPower } from './relics.ts'
import { titlePoints } from './titles.ts'
import type { EstatePerks } from './production.ts'
import type { SeaLuck } from './events.ts'

/**
 * What the captain has learnt: experience gathered and skills chosen, in order,
 * the ports he has called at (the first call at each teaches something), and
 * the relics he has found, which help him for good.
 */
export type Career = {
  xp: number
  skills: readonly SkillId[]
  ports?: readonly PortId[]
  relics?: readonly RelicId[]
  /** Krakens slain; the taverns talk of nothing else. */
  krakens?: number
  /** Skill points given besides those of the levels, for the hardest achievements. */
  bonusPoints?: number
}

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
  Math.max(0, earnedPoints(levelOf(career)) + (career.bonusPoints ?? 0) - career.skills.length)

/** One more skill point, whatever the level. */
export const withSkillPoint = (career: Career): Career => ({
  ...career,
  bonusPoints: (career.bonusPoints ?? 0) + 1,
})

export const hasCalledAt = (career: Career, portId: PortId): boolean =>
  career.ports?.includes(portId) ?? false

/** The first call at a port: noted in the log, and worth some experience. */
export const callAt = (career: Career, portId: PortId): Career =>
  hasCalledAt(career, portId)
    ? career
    : gainXp(
        { ...career, ports: [...(career.ports ?? []), portId] },
        NEW_PORT_XP * (1 + rankOf(career, 'cartographer') * CARTOGRAPHER_PER_RANK),
      )

/** Ranks of a skill the captain holds: each point spent on it is one entry in `skills`. */
export const rankOf = (career: Career, skill: SkillId): number =>
  career.skills.reduce((count, each) => count + (each === skill ? 1 : 0), 0)

export const hasSkill = (career: Career, skill: SkillId): boolean => career.skills.includes(skill)

export const isMastered = (career: Career, skill: SkillId): boolean =>
  rankOf(career, skill) >= SKILLS[skill].ranks

export const gainXp = (career: Career, xp: number): Career =>
  xp > 0 ? { ...career, xp: career.xp + Math.round(xp) } : career

/** Experience for trading profit; a loss teaches nothing worth counting. */
export const profitXp = (profit: number): number => Math.max(0, Math.floor(profit / DUCATS_PER_XP))

/** Points the captain has put into a branch. */
export const pointsIn = (career: Career, branch: BranchId): number =>
  career.skills.filter((skill) => SKILLS[skill].branch === branch).length

/** Whether the skill's row of its branch is open: enough points already put in there. */
export const isRowOpen = (career: Career, skill: SkillId): boolean => {
  const { branch, place } = SKILLS[skill]
  return pointsIn(career, branch) >= (ROW_POINTS[place.row] ?? Infinity)
}

/** A rank can be learnt while the skill is short of mastery, its row is open and what it grows from is begun. */
export const isOpenToLearn = (career: Career, skill: SkillId): boolean =>
  !isMastered(career, skill) &&
  isRowOpen(career, skill) &&
  SKILLS[skill].requires.every((needed: SkillId) => hasSkill(career, needed))

export type LearnError = 'no-points' | 'already-learnt' | 'locked'

export const learnSkill = (
  career: Career,
  skill: SkillId,
): { ok: true; career: Career } | { ok: false; error: LearnError } => {
  if (isMastered(career, skill)) return { ok: false, error: 'already-learnt' }
  if (freePoints(career) <= 0) return { ok: false, error: 'no-points' }
  if (!BRANCHES[SKILLS[skill].branch].isOpen || !isOpenToLearn(career, skill))
    return { ok: false, error: 'locked' }
  return { ok: true, career: { ...career, skills: [...career.skills, skill] } }
}

/** Speed gained per rank of the self-taught navigator, and by the master of sails. */
export const SELF_TAUGHT_PER_RANK = 0.01
export const SAIL_MASTER_BONUS = 0.05

/** How much faster the ship sails for what her captain knows. */
export const speedFactor = (career: Career): number =>
  1 +
  rankOf(career, 'selfTaught') * SELF_TAUGHT_PER_RANK +
  rankOf(career, 'sailMaster') * SAIL_MASTER_BONUS +
  relicPower(career.relics, 'speed')

/** Hours of darkness in a day at sea, from sunset to sunrise. */
export const NIGHT_HOURS = 10

/** How much farther a whole day takes the ship when only her nights are quicker. */
export const nightSpeedFactorOf = (career: Career): number =>
  1 + (relicPower(career.relics, 'nightSpeed') * NIGHT_HOURS) / 24

/** Extra speed per rank of the ocean navigator, out in the open ocean only. */
export const OCEAN_SPEED_PER_RANK = 0.03

/** Days per rank of the ocean navigator before scurvy sets in. */
export const SCURVY_DELAY_PER_RANK = 10

export const oceanSpeedFactorOf = (career: Career): number =>
  1 +
  rankOf(career, 'oceanNavigator') * OCEAN_SPEED_PER_RANK +
  relicPower(career.relics, 'oceanSpeed')

export const scurvyDelayOf = (career: Career): number =>
  rankOf(career, 'oceanNavigator') * SCURVY_DELAY_PER_RANK

/** Share knocked off buying, per rank of the haggler; off what a port keeps when it buys, per rank of the dealer. */
export const HAGGLER_DISCOUNT = 0.006
export const DEALER_SPREAD_CUT = 0.006

export const haggleOf = (career: Career): number =>
  rankOf(career, 'haggler') * HAGGLER_DISCOUNT + relicPower(career.relics, 'haggle')
export const dealOf = (career: Career): number =>
  rankOf(career, 'dealer') * DEALER_SPREAD_CUT + relicPower(career.relics, 'deal')

/** How much less prices move under a big order, per rank of the wholesaler. */
export const WHOLESALER_PER_RANK = 0.05

/** How far each unit of this captain's deals moves a market's stock: less for a wholesaler. */
export const impactFactorOf = (career: Career): number =>
  1 - rankOf(career, 'wholesaler') * WHOLESALER_PER_RANK

/** Loan share of assets for any captain, and the extra per rank of the bankers' trust. */
export const LOAN_SHARE = 0.5
export const CREDIT_PER_RANK = 0.08

export const loanShareOf = (career: Career): number =>
  LOAN_SHARE + rankOf(career, 'creditworthy') * CREDIT_PER_RANK

/** Extra workshop output per rank of the master of the craft. */
export const MASTER_CRAFT_BONUS = 0.04

export const craftBonusOf = (career: Career): number =>
  rankOf(career, 'masterCraft') * MASTER_CRAFT_BONUS

/** A sailor's bounty off per rank of the recruiter. */
export const RECRUITER_CUT = 0.4

/** Sailors' pay off per rank of the boatswain. */
export const BOATSWAIN_CUT = 0.04

export const wageFactorOf = (career: Career): number =>
  (1 - rankOf(career, 'boatswain') * BOATSWAIN_CUT) * (1 - relicPower(career.relics, 'wages'))

/** How much wider a sharp lookout sees, per rank. */
export const LOOKOUT_PER_RANK = 0.15

export const lookoutFactorOf = (career: Career): number =>
  1 + rankOf(career, 'sharpLookout') * LOOKOUT_PER_RANK + relicPower(career.relics, 'sight')

/** Per rank: volleys, boarders, escape, patching, plunder, reload, grape, helm and losses in battle. */
export const GUNNER_BONUS = 0.03
export const BOARDER_BONUS = 0.05
export const SLIPPERY_BONUS = 0.02
export const CARPENTER_BONUS = 0.15
export const PRIVATEER_BONUS = 0.06
export const LOADER_CUT = 0.1
export const TOPMEN_BONUS = 0.1
export const TACTICIAN_BONUS = 0.1
export const DISCIPLINE_CUT = 0.1

/** On the decks, per rank: boarder's critical hits, topmen's aim, discipline's steadiness under a fright. */
export const DECK_CRIT_PER_BOARDER = 0.01
export const DECK_AIM_PER_TOPMEN = 0.03
export const DECK_STEADY_PER_DISCIPLINE = 0.04
/** A master loader reloads the captain's own pistols a round sooner. */
export const LOADER_CAPTAIN_ROUNDS = 1
/** A dreaded captain's foes run once shaken and below this share of their health. */
export const DREAD_FLEE = 0.5

/** Volleys of a flag captain against more than one ship. */
export const FLAGSHIP_BONUS = 0.15

/** Pirates' chance of spotting a dreaded captain, against the usual. */
export const DREAD_FACTOR = 0.5

/** What the warrior's skills bring to a fight, for the battle engine. */
export const prowessOf = (career: Career): Prowess => ({
  spread: 1,
  heal: 0,
  gunnery: 1 + rankOf(career, 'gunner') * GUNNER_BONUS + relicPower(career.relics, 'gunnery'),
  boarding:
    1 + rankOf(career, 'boarder') * BOARDER_BONUS + relicPower(career.relics, 'boarding'),
  escape: rankOf(career, 'slippery') * SLIPPERY_BONUS,
  repair:
    1 + rankOf(career, 'carpenter') * CARPENTER_BONUS + relicPower(career.relics, 'battleRepair'),
  extraRepairs: isMastered(career, 'carpenter') ? 1 : 0,
  plunder: 1 + rankOf(career, 'privateer') * PRIVATEER_BONUS,
  reload: 1 - rankOf(career, 'loader') * LOADER_CUT,
  grape: 1 + rankOf(career, 'topmen') * TOPMEN_BONUS,
  helm: 1 + rankOf(career, 'tactician') * TACTICIAN_BONUS,
  losses: 1 - rankOf(career, 'ironDiscipline') * DISCIPLINE_CUT,
  outnumbered: 1 + rankOf(career, 'flagship') * FLAGSHIP_BONUS,
  deck: deckPerksOf(career),
})

/** What the warrior's skills bring to the fight on the decks. */
export const deckPerksOf = (career: Career): DeckPerks => ({
  crit: rankOf(career, 'boarder') * DECK_CRIT_PER_BOARDER,
  aim: rankOf(career, 'topmen') * DECK_AIM_PER_TOPMEN + relicPower(career.relics, 'deckAim'),
  captainEvery: NO_DECK_PERKS.captainEvery - (isMastered(career, 'loader') ? LOADER_CAPTAIN_ROUNDS : 0),
  steady: rankOf(career, 'ironDiscipline') * DECK_STEADY_PER_DISCIPLINE,
  flee: hasSkill(career, 'dreaded') ? DREAD_FLEE : NO_DECK_PERKS.flee,
})

/** How readily pirates catch sight of the captain, against the usual. */
export const dreadOf = (career: Career): number =>
  (hasSkill(career, 'dreaded') ? DREAD_FACTOR : 1) * (1 - relicPower(career.relics, 'awe'))

/** Per rank: warehouses hold more, houses bring more rent. */
export const STOREKEEPER_PER_RANK = 0.1
export const LANDLORD_PER_RANK = 0.05

/** What stewards keep of their sales, by ranks of the good master. */
export const GOOD_MASTER_COMMISSIONS = [0.25, 0.22, 0.19, 0.15] as const

/** A trading house's convoys and stewards do this much better. */
export const TRADING_HOUSE_BONUS = 0.1

export const estatePerksOf = (career: Career): EstatePerks => {
  const master = rankOf(career, 'goodMaster')
  const admiral = hasSkill(career, 'fleetAdmiral')
  return {
    storeFactor: 1 + rankOf(career, 'storekeeper') * STOREKEEPER_PER_RANK,
    rentFactor: 1 + rankOf(career, 'landlord') * LANDLORD_PER_RANK,
    ...(master > 0 && { commission: GOOD_MASTER_COMMISSIONS[master] ?? 0.15 }),
    ...(hasSkill(career, 'tradingHouse') && { takings: tradingHouseOf(career) }),
    ...(admiral && {
      convoySpeed: convoySpeedFactorOf(career),
      convoyUpkeep: convoyUpkeepFactorOf(career),
    }),
  }
}

/** A trading house's share added to what its convoys and stewards bring. */
export const tradingHouseOf = (career: Career): number =>
  hasSkill(career, 'tradingHouse') ? 1 + TRADING_HOUSE_BONUS : 1

/** Per rank of the pilot and the wind catcher, a third more often. */
export const LUCK_PER_RANK = 1 / 3

export const seaLuckOf = (career: Career): SeaLuck => ({
  wreck: 1 + rankOf(career, 'pilot') * LUCK_PER_RANK,
  fairWind: 1 + rankOf(career, 'windCatcher') * LUCK_PER_RANK,
  scurvyDelay: scurvyDelayOf(career),
})

/** Per rank: storms strike the hull less, fewer sailors fall sick. */
export const OLD_SALT_CUT = 0.1
export const CLEAN_HOLD_CUT = 0.15

export const stormFactorOf = (career: Career): number =>
  (1 - rankOf(career, 'oldSalt') * OLD_SALT_CUT) * (1 - relicPower(career.relics, 'storm'))
export const sicknessFactorOf = (career: Career): number =>
  (1 - rankOf(career, 'cleanHold') * CLEAN_HOLD_CUT) * (1 - relicPower(career.relics, 'sickness'))

/** Cargo lost to storms and rot, cut per rank of the insurer. */
export const INSURER_CUT = 0.15

export const cargoLossFactorOf = (career: Career): number =>
  1 - rankOf(career, 'insurer') * INSURER_CUT

/** Provisions eaten, cut per rank of the purser. */
export const PURSER_CUT = 0.1

export const rationFactorOf = (career: Career): number => 1 - rankOf(career, 'pursers') * PURSER_CUT

/** Hold space grows per rank of roomy stowage. */
export const ROOMY_HOLD_PER_RANK = 0.02

export const holdFactorOf = (career: Career): number =>
  1 + rankOf(career, 'roomyHold') * ROOMY_HOLD_PER_RANK

/** The ship's daily upkeep, cut per rank of the thrifty skipper. */
export const THRIFTY_CUT = 0.08

export const upkeepFactorOf = (career: Career): number =>
  1 - rankOf(career, 'thrifty') * THRIFTY_CUT

/** A fleet admiral's convoy ships share half the captain's speed and upkeep skills. */
export const convoySpeedFactorOf = (career: Career): number =>
  hasSkill(career, 'fleetAdmiral') ? 1 + (speedFactor(career) - 1) / 2 : 1

export const convoyUpkeepFactorOf = (career: Career): number =>
  hasSkill(career, 'fleetAdmiral') ? 1 - (1 - upkeepFactorOf(career)) / 2 : 1

/** Yard repairs, cut per rank of the shipwright. */
export const SHIPWRIGHT_CUT = 0.1

export const repairFactorOf = (career: Career): number =>
  (1 - rankOf(career, 'shipwright') * SHIPWRIGHT_CUT) *
  (1 - relicPower(career.relics, 'yardRepair'))

/** Cannons cost less per rank of the founder friend. */
export const FOUNDER_CUT = 0.08

export const cannonPriceFactorOf = (career: Career): number =>
  1 - rankOf(career, 'founder') * FOUNDER_CUT

/** Pirates settle for less tribute per rank of the good talker. */
export const PARLEY_CUT = 0.15

export const tributeFactorOf = (career: Career): number => 1 - rankOf(career, 'parley') * PARLEY_CUT

/** The navies hunt fewer days per rank of friends at court. */
export const PARDON_CUT = 0.15

export const wantedFactorOf = (career: Career): number =>
  1 - rankOf(career, 'pardoned') * PARDON_CUT

/** Pirate-hunt rewards grow per rank of the bounty hunter. */
export const BOUNTY_PER_RANK = 0.1

export const huntBonusOf = (career: Career): number =>
  1 + rankOf(career, 'bountyHunter') * BOUNTY_PER_RANK

/** Standing earned with a country grows per rank of a friend of the magistrates. */
export const CONNECTED_PER_RANK = 0.15

export const standingFactorOf = (career: Career): number =>
  1 + rankOf(career, 'wellConnected') * CONNECTED_PER_RANK

/** Port dues, cut per rank of the customs men's friend. */
export const CUSTOMS_CUT = 0.08

export const duesFactorOf = (career: Career): number =>
  1 - rankOf(career, 'customsFriend') * CUSTOMS_CUT

/** The sailors' table in the tavern, cheaper per rank of a feel for prices. */
export const PRICE_SENSE_CUT = 0.2

export const rumourFactorOf = (career: Career): number =>
  1 - rankOf(career, 'priceSense') * PRICE_SENSE_CUT

/** Experience for a new port, more per rank of the cartographer. */
export const CARTOGRAPHER_PER_RANK = 0.2

/** Great contracts pay this much more for the merchants' guild. */
export const GUILD_BONUS = 0.15

export const contractFactorOf = (career: Career): number =>
  hasSkill(career, 'guild') ? 1 + GUILD_BONUS : 1

/** A usurer's deposit earns a third more interest per rank. */
export const USURER_PER_RANK = 1 / 3
