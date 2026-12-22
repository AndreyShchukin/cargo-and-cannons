import {
  COOK_SAVING,
  DESERTION_SHARE,
  FULL_TEAM_FACTOR,
  LIEUTENANT_HELM_BONUS,
  LIEUTENANT_RELOAD_CUT,
  LIEUTENANT_SPREAD_CUT,
  MERCHANT_BUY_DISCOUNT,
  MERCHANT_SPREAD,
  NAVIGATOR_SPEED_BONUS,
  OFFICER_ADVANCE_DAYS,
  OFFICER_CHANCE,
  OFFICER_NAMES,
  OFFICER_ROLES,
  OFFICERS,
  RESCUE_GOLD_BELOW,
  RESCUE_STAKE,
  SAILOR_HIRE_PRICE,
  SAILOR_POOL,
  SAILOR_WAGE,
  SHIPS_MATE_CHANCE,
  SURGEON_HEAL,
  DRIFT_SPEED,
  SPARE_SAILORS,
  type OfficerRole,
} from '../data/crew.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import type { Drill } from './deckBattle.ts'
import type { Prowess } from './battle.ts'
import { createRng } from './rng.ts'
import { STANDARD_TERMS, type Player, type TradeTerms } from './trade.ts'

export type Officer = { role: OfficerRole; name: string }

/** Sailors signed on today in one port, so the tavern's pool runs dry. */
export type DayHire = { portId: PortId; day: number; sailors: number }

/** Sailors lying sick: they eat and draw wages but do not work the ship. */
export type SickBay = { count: number; days: number }

export type Crew = {
  /** Sailors fit to work; the sick are counted apart. */
  sailors: number
  /** The sick, and the days until they are back on their feet; absent when nobody is ill. */
  sick?: SickBay
  /** Today's hiring, if any. */
  hired?: DayHire
  /** Shares of the crew who have come through boarding fights: seasoned men and veterans. */
  drill?: Drill
} & { [role in OfficerRole]?: Officer }

export type CrewError =
  | 'invalid-quantity'
  | 'no-berths'
  | 'no-sailors-left'
  | 'not-enough-sailors'
  | 'not-enough-gold'
  | 'no-such-officer'
  | 'already-aboard'

export type CrewResult = { ok: true; player: Player; crew: Crew } | { ok: false; error: CrewError }

/**
 * The crew grown or shrunk to `sailors`, of whom `old` are the men the drill
 * counts: new hands come aboard green and thin the seasoned men's share.
 */
export const withDrill = (crew: Crew, sailors: number, old: number, drill: Drill | undefined): Crew => {
  const { drill: _was, ...rest } = crew
  if (!drill || sailors <= 0) return { ...rest, sailors }
  const thin = sailors > old ? Math.max(0, old) / sailors : 1
  const next = { seasoned: drill.seasoned * thin, veteran: drill.veteran * thin }
  return next.seasoned > 0 || next.veteran > 0 ? { ...rest, sailors, drill: next } : { ...rest, sailors }
}

/** A new captain's crew: the least the ship needs and a couple of spare hands. */
export const createCrew = (type: ShipTypeId): Crew => {
  const { min, max } = SHIP_TYPES[type].crew
  return { sailors: Math.min(max, min + SPARE_SAILORS) }
}

const portSeed = (portId: PortId, day: number, salt: number): number =>
  day * 7919 + PORT_IDS.indexOf(portId) * 104_729 + salt

/** Sailors looking for a berth in this tavern today, before anyone hires them. */
export const sailorsToHire = (portId: PortId, day: number): number => {
  const random = createRng(portSeed(portId, day, 31))
  const pool = SAILOR_POOL[portId]
  return Math.round(pool / 2 + random() * (pool / 2))
}

/** Sailors still in the tavern today, after the player's own hiring. */
export const sailorsLeft = (crew: Crew, portId: PortId, day: number): number => {
  const { hired } = crew
  const taken = hired && hired.portId === portId && hired.day === day ? hired.sailors : 0
  return Math.max(0, sailorsToHire(portId, day) - taken)
}

/** Who looks for a ship at each of the tavern's two tables, and how often someone does. */
const TAVERN_SEATS = [
  { roles: ['navigator', 'merchant'], chance: OFFICER_CHANCE, salt: 577 },
  { roles: ['cook', 'surgeon', 'lieutenant'], chance: SHIPS_MATE_CHANCE, salt: 811 },
] as const satisfies readonly { roles: readonly OfficerRole[]; chance: number; salt: number }[]

/** The helpers looking for a ship in this tavern today: none, one or two, never of the same name. */
export const officersInTavern = (portId: PortId, day: number): Officer[] => {
  const seated: Officer[] = []
  for (const { roles, chance, salt } of TAVERN_SEATS) {
    const random = createRng(portSeed(portId, day, salt))
    if (random() >= chance) continue
    const role = roles[Math.floor(random() * roles.length)] ?? roles[0]
    const names = OFFICER_NAMES[portId].filter((name) => seated.every((other) => other.name !== name))
    const name = names[Math.floor(random() * names.length)] ?? 'Боцман'
    seated.push({ role, name })
  }
  return seated
}

/** Helpers aboard, of the five a ship can have. */
export const officersAboard = (crew: Crew): Officer[] =>
  OFFICER_ROLES.flatMap((role) => crew[role] ?? [])

export const isFullTeam = (crew: Crew): boolean =>
  officersAboard(crew).length === OFFICER_ROLES.length

/** How well this helper does his work: 0 without him, 1 with him, more once every place is filled. */
export const helpOf = (crew: Crew, role: OfficerRole): number =>
  !crew[role] ? 0 : isFullTeam(crew) ? FULL_TEAM_FACTOR : 1

export const officerAdvance = (role: OfficerRole): number =>
  OFFICERS[role].wage * OFFICER_ADVANCE_DAYS

/** Most sailors the player could sign on here now: berths, the tavern, and the purse. */
export const maxHirable = (
  player: Player,
  crew: Crew,
  type: ShipTypeId,
  portId: PortId,
  day: number,
): number =>
  Math.max(
    0,
    Math.min(
      SHIP_TYPES[type].crew.max - crew.sailors,
      sailorsLeft(crew, portId, day),
      Math.floor(player.gold / SAILOR_HIRE_PRICE),
    ),
  )

type HireOrder = {
  player: Player
  crew: Crew
  type: ShipTypeId
  portId: PortId
  day: number
  quantity: number
}

export const hireSailors = ({
  player,
  crew,
  type,
  portId,
  day,
  quantity,
}: HireOrder): CrewResult => {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, error: 'invalid-quantity' }
  if (crew.sailors + quantity > SHIP_TYPES[type].crew.max) return { ok: false, error: 'no-berths' }
  const left = sailorsLeft(crew, portId, day)
  if (quantity > left) return { ok: false, error: 'no-sailors-left' }
  const cost = quantity * SAILOR_HIRE_PRICE
  if (cost > player.gold) return { ok: false, error: 'not-enough-gold' }
  const taken = sailorsToHire(portId, day) - left
  return {
    ok: true,
    player: { ...player, gold: player.gold - cost },
    crew: {
      ...withDrill(crew, crew.sailors + quantity, crew.sailors, crew.drill),
      hired: { portId, day, sailors: taken + quantity },
    },
  }
}

/** Sailors put ashore go back to the tavern for others to hire. */
export const dismissSailors = (player: Player, crew: Crew, quantity: number): CrewResult => {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, error: 'invalid-quantity' }
  if (quantity > crew.sailors) return { ok: false, error: 'not-enough-sailors' }
  const { hired } = crew
  const back = hired ? { ...hired, sailors: Math.max(0, hired.sailors - quantity) } : undefined
  const { hired: _old, ...rest } = crew
  return {
    ok: true,
    player,
    crew: { ...rest, sailors: crew.sailors - quantity, ...(back && { hired: back }) },
  }
}

export const hireOfficer = (
  player: Player,
  crew: Crew,
  portId: PortId,
  day: number,
  role: OfficerRole,
): CrewResult => {
  const officer = officersInTavern(portId, day).find((each) => each.role === role)
  if (!officer) return { ok: false, error: 'no-such-officer' }
  if (crew[officer.role]) return { ok: false, error: 'already-aboard' }
  const advance = officerAdvance(officer.role)
  if (advance > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - advance },
    crew: { ...crew, [officer.role]: officer },
  }
}

export const dismissOfficer = (player: Player, crew: Crew, role: OfficerRole): CrewResult => {
  if (!crew[role]) return { ok: false, error: 'no-such-officer' }
  const { [role]: _gone, ...rest } = crew
  return { ok: true, player, crew: rest }
}

/** Ducats the whole crew is paid each day. */
export const dailyWages = (crew: Crew, sailorFactor = 1): number =>
  Math.round((crew.sailors * sailorFactor + sickCount(crew)) * SAILOR_WAGE) +
  OFFICER_ROLES.reduce((sum, role) => sum + (crew[role] ? OFFICERS[role].wage : 0), 0)

export type PayDay = { player: Player; crew: Crew; deserted: number }

/**
 * Wages are paid from the purse each day. When it cannot cover them, the
 * crew goes unpaid; in port a share of the sailors and every officer walk off.
 */
export const payWages = (
  player: Player,
  crew: Crew,
  isInPort: boolean,
  /** The share of the sailors' pay a good boatswain still has to find. */
  sailorFactor = 1,
): PayDay => {
  const due = dailyWages(crew, sailorFactor)
  if (player.gold >= due)
    return { player: { ...player, gold: player.gold - due }, crew, deserted: 0 }
  const broke = { ...player, gold: 0 }
  if (!isInPort) return { player: broke, crew, deserted: 0 }
  const leaving = Math.min(crew.sailors, Math.max(1, Math.ceil(crew.sailors * DESERTION_SHARE)))
  const { sailors, sick, hired } = crew
  return {
    player: broke,
    crew: { sailors: sailors - leaving, ...(sick && { sick }), ...(hired && { hired }) },
    deserted: leaving,
  }
}

/** Hands beyond what a new ship can berth are put ashore. */
export const fitCrew = (crew: Crew, type: ShipTypeId): Crew => ({
  ...crew,
  sailors: Math.min(crew.sailors, SHIP_TYPES[type].crew.max),
})

/** Fewer sailors than the ship needs to work her sails: she cannot be steered, only drift. */
export const isShortHanded = (crew: Crew, type: ShipTypeId): boolean =>
  crew.sailors < SHIP_TYPES[type].crew.min

/** Share of her speed a ship makes with this crew: a navigator speeds her, short-handed she drifts. */
export const crewSpeedFactor = (crew: Crew, type: ShipTypeId): number => {
  if (isShortHanded(crew, type)) return Math.min(1, DRIFT_SPEED / SHIP_TYPES[type].speed)
  return 1 + NAVIGATOR_SPEED_BONUS * helpOf(crew, 'navigator')
}

/** Nautical miles a day the ship makes with this crew. */
export const shipSpeedWith = (crew: Crew, type: ShipTypeId): number =>
  Math.round(SHIP_TYPES[type].speed * crewSpeedFactor(crew, type))

/** The prices a merchant aboard gets the player. */
export const tradeTerms = (crew: Crew): TradeTerms => {
  const help = helpOf(crew, 'merchant')
  if (help === 0) return STANDARD_TERMS
  const cut = (STANDARD_TERMS.spread - MERCHANT_SPREAD) * help
  return {
    buyDiscount: MERCHANT_BUY_DISCOUNT * help,
    spread: Math.max(0, STANDARD_TERMS.spread - cut),
  }
}

/** Share of the usual rations the crew eats with this cook. */
export const cookFactor = (crew: Crew): number => 1 - COOK_SAVING * helpOf(crew, 'cook')

/**
 * What a lieutenant and a surgeon add to a captain's own skill in a fight,
 * each by how well he does his work (see `helpOf`; 0 for nobody).
 */
export const withHelpers = (
  prowess: Prowess,
  help: { lieutenant: number; surgeon: number },
): Prowess => ({
  ...prowess,
  reload: prowess.reload * (1 - LIEUTENANT_RELOAD_CUT * help.lieutenant),
  spread: prowess.spread * (1 - LIEUTENANT_SPREAD_CUT * help.lieutenant),
  helm: prowess.helm * (1 + LIEUTENANT_HELM_BONUS * help.lieutenant),
  heal: prowess.heal + SURGEON_HEAL * help.surgeon,
})

/**
 * Arriving broke in port: the ship gets her least crew for free and, with
 * nothing to sell, a small stake, so a run of bad luck never ends the game.
 */
export const rescueBroke = (
  player: Player,
  crew: Crew,
  type: ShipTypeId,
): { player: Player; crew: Crew } => {
  if (player.gold >= RESCUE_GOLD_BELOW) return { player, crew }
  const sailors = Math.max(crew.sailors, SHIP_TYPES[type].crew.min)
  const isHoldEmpty = Object.values(player.cargo).every((lot) => lot.quantity === 0)
  const gold = isHoldEmpty ? Math.max(player.gold, RESCUE_STAKE) : player.gold
  return { player: { ...player, gold }, crew: { ...crew, sailors } }
}

/** Sailors lying sick right now. */
export const sickCount = (crew: Crew): number => crew.sick?.count ?? 0

/** Sailors fall ill: they leave the work for so many days (the longer stay wins). */
export const layUp = (crew: Crew, count: number, days: number): Crew => {
  if (count <= 0) return crew
  const sick = crew.sick
  return {
    ...crew,
    sailors: crew.sailors - count,
    sick: { count: (sick?.count ?? 0) + count, days: Math.max(sick?.days ?? 0, days) },
  }
}

/** Everyone sick is back at work. */
export const recoverAll = (crew: Crew): Crew => {
  if (!crew.sick) return crew
  const { sick, ...rest } = crew
  return { ...rest, sailors: crew.sailors + sick.count }
}

/** A day passes in the sick bay; on the last one the sick get up. */
export const recoverDay = (crew: Crew): Crew => {
  if (!crew.sick) return crew
  if (crew.sick.days <= 1) return recoverAll(crew)
  return { ...crew, sick: { ...crew.sick, days: crew.sick.days - 1 } }
}
