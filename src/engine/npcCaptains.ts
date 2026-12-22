import { FULL_TEAM_FACTOR, NAVIGATOR_SPEED_BONUS, type OfficerRole } from '../data/crew.ts'
import { NPCS, type NpcId, type NpcKind } from '../data/fleet.ts'
import { MAX_LEVEL, SKILLS, type SkillId } from '../data/skills.ts'
import { NO_PROWESS, type Prowess } from './battle.ts'
import {
  freePoints,
  learnSkill,
  levelOf,
  prowessOf,
  rankOf,
  speedFactor,
  xpForLevel,
  type Career,
} from './career.ts'
import { withHelpers } from './crew.ts'

/**
 * The captains of the world's other ships: each has a level and skills from
 * the same table as the player's, learnt by the habits of his trade. A
 * famous corsair is always the same man; any other captain is drawn afresh
 * whenever a new ship takes the place of a lost one.
 */
export type NpcCaptain = {
  xp: number
  skills: SkillId[]
  /** How many captains this ship has had: the first is 0, each new ship's one more. */
  generation: number
}

/** Levels the captains of each trade come in, when no famous man commands. */
export const CAPTAIN_LEVELS: Record<NpcKind, { min: number; max: number }> = {
  trader: { min: 2, max: 16 },
  pirate: { min: 6, max: 22 },
  navy: { min: 10, max: 30 },
}

/** The highest a captain of the world's ships climbs by his victories. */
export const NPC_MAX_LEVEL = 50

/** The most a captain's skill adds to a ship's fighting weight, at the top level. */
export const CAPTAIN_EDGE = 0.3

/**
 * The skills each trade spends its points on, rank by rank, in this order, as
 * each row opens: corsairs fight and run, warships fight in line, merchants
 * sail and haggle.
 */
export const CAPTAIN_HABITS: Record<NpcKind, readonly SkillId[]> = {
  pirate: [
    'gunner',
    'boarder',
    'slippery',
    'selfTaught',
    'privateer',
    'loader',
    'topmen',
    'parley',
    'carpenter',
    'tactician',
    'bountyHunter',
    'ironDiscipline',
    'dreaded',
    'founder',
    'pardoned',
    'flagship',
  ],
  navy: [
    'gunner',
    'loader',
    'carpenter',
    'boarder',
    'topmen',
    'tactician',
    'founder',
    'slippery',
    'ironDiscipline',
    'parley',
    'flagship',
    'selfTaught',
    'oldSalt',
    'sharpLookout',
  ],
  trader: [
    'selfTaught',
    'slippery',
    'haggler',
    'dealer',
    'oldSalt',
    'sharpLookout',
    'windCatcher',
    'gunner',
    'carpenter',
    'parley',
    'cleanHold',
    'pilot',
  ],
}

/** Levels at which a captain of another ship takes on his first helper, his second and his third. */
export const MATE_LEVELS = [10, 18, 28] as const

/** With all three aboard, as with the player's five, each does this much more. */
export const TEAM_OF_THREE = MATE_LEVELS.length

/** Of these helpers, in order, those a captain of this level has gathered. */
export const matesAt = <T extends OfficerRole>(order: readonly T[], level: number): T[] =>
  order.slice(0, MATE_LEVELS.filter((from) => level >= from).length)

/** How well a helper among these mates does his work, as `helpOf` counts it for the player's crew. */
export const mateHelp = (mates: readonly OfficerRole[], role: OfficerRole): number =>
  !mates.includes(role) ? 0 : mates.length >= TEAM_OF_THREE ? FULL_TEAM_FACTOR : 1

/** Whom a captain of each trade takes on first: only those who tell against the player. */
export const NPC_MATES = {
  pirate: ['lieutenant', 'navigator', 'surgeon'],
  navy: ['lieutenant', 'surgeon', 'navigator'],
  trader: ['navigator', 'surgeon', 'lieutenant'],
} as const satisfies Record<NpcKind, readonly OfficerRole[]>

/** The helpers aboard another captain's ship. */
export const npcMates = (ship: { id: NpcId; captain?: NpcCaptain }): OfficerRole[] =>
  matesAt<OfficerRole>(NPC_MATES[NPCS[ship.id].kind], captainLevel(ship))

/** A number from 0 to 1 that is always the same for this ship and this captain. */
const steady = (id: NpcId, generation: number): number => {
  let hash = 2166136261
  for (const char of `${id}:${generation}`) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 2 ** 32
}

/** Every free point spent by the trade's habits, rank by rank. */
const trained = (career: Career, habits: readonly SkillId[]): SkillId[] => {
  let next = career
  for (let guard = 0; guard < 200 && freePoints(next) > 0; guard++) {
    const learnt = habits.map((skill) => learnSkill(next, skill)).find((outcome) => outcome.ok)
    if (!learnt?.ok) break
    next = learnt.career
  }
  return [...next.skills]
}

const atLevel = (id: NpcId, level: number, generation: number): NpcCaptain => {
  const xp = xpForLevel(level)
  return { xp, skills: trained({ xp, skills: [] }, CAPTAIN_HABITS[NPCS[id].kind]), generation }
}

/** The level this ship's captain starts at: a famous man's own, or one of his trade's. */
export const startingLevel = (id: NpcId, generation: number): number => {
  const spec = NPCS[id]
  const famous = 'captain' in spec ? spec.captain : undefined
  if (famous && generation === 0) return famous.level
  const { min, max } = CAPTAIN_LEVELS[spec.kind]
  return min + Math.floor(steady(id, generation) * (max - min + 1))
}

/** The captain a ship gets when she first sails, or when a new ship replaces her. */
export const freshCaptain = (id: NpcId, generation = 0): NpcCaptain =>
  atLevel(id, startingLevel(id, generation), generation)

/** The captain aboard: the one the save keeps, or the first one she ever had. */
export const captainOf = (ship: { id: NpcId; captain?: NpcCaptain }): NpcCaptain =>
  ship.captain ?? freshCaptain(ship.id)

export const captainLevel = (ship: { id: NpcId; captain?: NpcCaptain }): number =>
  levelOf(captainOf(ship))

/** A famous captain's name, while the man himself still commands her. */
export const famousName = (ship: { id: NpcId; captain?: NpcCaptain }): string | undefined => {
  const spec = NPCS[ship.id]
  if (!('captain' in spec) || !spec.captain) return undefined
  return captainOf(ship).generation === 0 ? spec.captain.name : undefined
}

/** The captain after a victory: a level higher, his new points spent by his habits. */
export const victor = (ship: { id: NpcId; captain?: NpcCaptain }): NpcCaptain => {
  const captain = captainOf(ship)
  const level = levelOf(captain)
  if (level >= NPC_MAX_LEVEL) return captain
  const xp = xpForLevel(level + 1)
  return {
    ...captain,
    xp,
    skills: trained({ xp, skills: captain.skills }, CAPTAIN_HABITS[NPCS[ship.id].kind]),
  }
}

/** How much heavier the captain makes his ship in a fight the player does not see. */
export const captainEdge = (ship: { id: NpcId; captain?: NpcCaptain }): number =>
  1 + (CAPTAIN_EDGE * (captainLevel(ship) - 1)) / (MAX_LEVEL - 1)

/**
 * What the captain's skills do in a battle with the player, held within the
 * edge a captain can give: his volleys, his boarders, his helm, his men. His
 * lieutenant's drill counts within that edge; straighter shooting and the
 * surgeon's care come on top.
 */
export const npcProwess = (ship: { id: NpcId; captain?: NpcCaptain }): Prowess => {
  const mates = npcMates(ship)
  const skilled = withHelpers(prowessOf(captainOf(ship)), {
    lieutenant: mateHelp(mates, 'lieutenant'),
    surgeon: mateHelp(mates, 'surgeon'),
  })
  const most = 1 + CAPTAIN_EDGE
  const firepower = skilled.gunnery / skilled.reload
  const gunnery = firepower > most ? (skilled.gunnery * most) / firepower : skilled.gunnery
  return {
    ...NO_PROWESS,
    gunnery,
    reload: skilled.reload,
    grape: Math.min(most, skilled.grape),
    boarding: Math.min(most, skilled.boarding),
    helm: Math.min(most, skilled.helm),
    losses: Math.max(1 / most, skilled.losses),
    escape: Math.min(CAPTAIN_EDGE, skilled.escape),
    spread: skilled.spread,
    heal: skilled.heal,
  }
}

/** How much faster than the usual her captain gets her to sail when she gives chase. */
export const npcSpeedFactor = (ship: { id: NpcId; captain?: NpcCaptain }): number =>
  Math.min(
    1 + CAPTAIN_EDGE,
    speedFactor(captainOf(ship)) *
      (1 + NAVIGATOR_SPEED_BONUS * mateHelp(npcMates(ship), 'navigator')),
  )

/** The skills he is best at, most ranks first: what a sharp lookout or the taverns can tell. */
export const bestSkills = (captain: NpcCaptain, count = 3): SkillId[] =>
  [...new Set(captain.skills)]
    .sort((a, b) => rankOf(captain, b) - rankOf(captain, a))
    .slice(0, count)
    .filter((skill) => SKILLS[skill] !== undefined)

/**
 * The level as the player's lookouts make it out: a span, narrowing with each
 * rank of the sharp lookout, until the third rank reads it exactly.
 */
export const levelAsSeen = (level: number, lookoutRank: number): { from: number; to: number } => {
  const width = [10, 6, 4][lookoutRank] ?? 0
  if (width === 0) return { from: level, to: level }
  const from = Math.max(1, Math.floor((level - 1) / width) * width + 1)
  return { from, to: Math.min(NPC_MAX_LEVEL, from + width - 1) }
}

/** Whether the lookouts can read his skills too: from the second rank of the sharp lookout. */
export const seesSkills = (lookoutRank: number): boolean => lookoutRank >= 2
