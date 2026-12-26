import { OFFICER_ROLES, type OfficerRole } from '../data/crew.ts'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import type { Location } from './game.ts'
import { createRace, raceStep, wealthOf, type RaceAction } from './regatta.ts'

/**
 * How a race sent by a stranger is judged: the list of commands is read with
 * suspicion, then sailed again by the same rules, and the score is whatever
 * that comes to. What the sender claims to have earned is never asked.
 */

/** Far more commands than sixty days of honest trade take. */
export const MAX_JOURNAL = 1500
/** No hold in a race takes more of anything. */
const MAX_QUANTITY = 10_000

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isIn = <T extends string>(list: readonly T[], value: unknown): value is T =>
  (list as readonly unknown[]).includes(value)

const isQuantity = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) > 0 && Number(value) <= MAX_QUANTITY

const isWithin = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Math.abs(value) <= limit

const isHour = (value: unknown): value is number => isWithin(value, 1) && value >= 0

const readDestination = (value: unknown): Location | undefined => {
  if (!isRaw(value)) return undefined
  if (value.kind === 'port')
    return isIn<PortId>(PORT_IDS, value.portId) ? { kind: 'port', portId: value.portId } : undefined
  if (value.kind !== 'sea' || !isRaw(value.at)) return undefined
  const { lat, lon } = value.at
  return isWithin(lat, 90) && isWithin(lon, 180) ? { kind: 'sea', at: { lat, lon } } : undefined
}

const readAction = (value: unknown): RaceAction | undefined => {
  if (!isRaw(value)) return undefined
  const { kind, goodId, quantity, about, role, hour } = value
  switch (kind) {
    case 'buy':
    case 'sell':
      return isIn<GoodId>(GOOD_IDS, goodId) && isQuantity(quantity)
        ? { kind, goodId, quantity }
        : undefined
    case 'rumour':
      return isIn<PortId>(PORT_IDS, about) ? { kind, about } : undefined
    case 'hire':
    case 'dismiss':
      return isIn<OfficerRole>(OFFICER_ROLES, role) ? { kind, role } : undefined
    case 'hire-sailors':
    case 'dismiss-sailors':
    case 'provisions':
    case 'medicine':
    case 'charges':
      return isQuantity(quantity) ? { kind, quantity } : undefined
    case 'steer': {
      const destination = readDestination(value.destination)
      return destination && isHour(hour) ? { kind, destination, hour } : undefined
    }
    case 'anchor':
      return isHour(hour) ? { kind, hour } : undefined
    case 'fill-stores':
    case 'repair':
    case 'wait':
    case 'sail':
    case 'finish':
      return { kind }
    default:
      return undefined
  }
}

/** The commands of a race out of whatever was sent; undefined if anything in them is amiss. */
export const readJournal = (value: unknown): RaceAction[] | undefined => {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_JOURNAL) return undefined
  const actions = value.map(readAction)
  return actions.every((action) => action !== undefined) ? actions : undefined
}

export type RaceResult = { score: number; wealth: readonly number[] }

/**
 * Sails the race again and tells what it came to; undefined when the rules
 * forbid one of its commands or it never reached an end. Other ships are left
 * out: they have no part in a race's score, and their courses take most of the time.
 */
export const judgeRace = (
  week: number,
  journal: readonly RaceAction[],
): RaceResult | undefined => {
  let state = { ...createRace(week), fleet: [] }
  for (const action of journal) {
    const next = raceStep(state, action)
    if (!next) return undefined
    state = { ...next, fleet: [] }
  }
  return state.regatta?.isOver
    ? { score: wealthOf(state), wealth: state.regatta.wealth }
    : undefined
}
