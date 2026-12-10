import { PIRATE_IDS, type PirateId } from '../data/battle.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import { PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { PORT_STATE } from '../data/states.ts'
import { seaMiles } from './passengers.ts'
import { changeStanding, type Reputation } from './reputation.ts'
import { createRng, type Rng } from './rng.ts'
import { freeHoldSpace, removeFromLot, type Player } from './trade.ts'

/** How many taken errand ids are remembered, so none is taken twice. */
export const TAKEN_MEMORY = 30

/** Errands the player may carry at once. */
export const MAX_ERRANDS = 2

/** Errand rewards grow by this share for a friend of the country. */
export const FRIEND_BONUS = 0.25

/** Standing gained for an errand done, by kind. */
export const ERRAND_CREDIT = { dispatch: 4, cargo: 6, supply: 6, hunt: 10 } as const

/**
 * What a magistrate pays for each pirate, by how hard she is to beat: enough
 * that a won fight still pays after the repairs and the days spent at sea.
 */
export const HUNT_BOUNTY = {
  'sale-rover': { min: 1500, max: 2000 },
  'sea-hawk': { min: 2000, max: 2600 },
  'algiers-corsair': { min: 2000, max: 2600 },
  dunkirker: { min: 3000, max: 4000 },
  'maltese-corsair': { min: 3500, max: 4500 },
} as const satisfies Record<PirateId, { min: number; max: number }>

/** Days a pirate hunt allows. */
export const HUNT_DAYS = 40

/** Standing lost for an errand missed. */
export const ERRAND_FAILURE_PENALTY = 10

/** Supply errands pay this many times the good's base price. */
export const SUPPLY_MARKUP = 1.6

/** Days a supply errand allows. */
export const SUPPLY_DAYS = 25

type ErrandBase = {
  /** The port and day it was given, so the same errand is never taken twice. */
  id: string
  /** The port whose magistrate gave it; that country's standing rides on it. */
  from: PortId
  /** Paid when it is done in time. */
  reward: number
  /** The last day it can be done. */
  dueDay: number
}

/** A sealed letter for another port; takes no room. */
export type Dispatch = ErrandBase & { kind: 'dispatch'; to: PortId }

/** Crown goods to carry to another port; they fill the hold and must be paid for if lost. */
export type Consignment = ErrandBase & {
  kind: 'cargo'
  to: PortId
  goodId: GoodId
  quantity: number
  /** What the player owes the crown if the goods never arrive. */
  value: number
}

/**
 * Goods the town wants brought in, bought wherever the player likes. They can
 * only be handed over after a voyage: goods already aboard, or bought in the
 * same harbour, do not count until the ship has been to sea and come back.
 */
export type Supply = ErrandBase & {
  kind: 'supply'
  goodId: GoodId
  quantity: number
  /** Set once the ship has docked anywhere after taking it. */
  voyaged?: boolean
}

/** A pirate the authorities want beaten: sunk or taken, it counts the same. */
export type Hunt = ErrandBase & { kind: 'hunt'; target: PirateId }

export type Errand = Dispatch | Consignment | Supply | Hunt

export type ErrandError =
  | 'no-such-errand'
  | 'already-taken'
  | 'too-many-errands'
  | 'hostile'
  | 'not-enough-hold-space'
  | 'not-enough-goods'
  | 'needs-voyage'

const HOY_SPEED = SHIP_TYPES.hoy.speed

const pick = <T>(items: readonly T[], random: Rng): T | undefined =>
  items[Math.floor(random() * items.length)]

const between = (low: number, high: number, random: Rng): number =>
  low + Math.floor(random() * (high - low + 1))

/**
 * The one errand this port's magistrate offers today, fixed for the day and
 * port. Friends of the country are offered more for the same work.
 */
export const errandIn = (
  portId: PortId,
  day: number,
  isFriend = false,
  huntBonus = 1,
): Errand | undefined => {
  const random = createRng(day * 4241 + PORT_IDS.indexOf(portId) * 71_993 + 5)
  const bonus = isFriend ? 1 + FRIEND_BONUS : 1
  const id = `${portId}-${day}`
  const roll = random()
  if (roll < 1 / 4) {
    const target = pick(PIRATE_IDS, random) ?? 'sale-rover'
    const { min, max } = HUNT_BOUNTY[target]
    const reward = Math.round((min + random() * (max - min)) * bonus * huntBonus)
    return { kind: 'hunt', id, from: portId, target, reward, dueDay: day + HUNT_DAYS }
  }
  if (roll < 1 / 2) {
    const goodId = pick(PORTS[portId].consumes, random) ?? 'grain'
    const quantity = between(10, 25, random)
    const reward = Math.round(quantity * GOODS[goodId].basePrice * SUPPLY_MARKUP * bonus)
    return { kind: 'supply', id, from: portId, goodId, quantity, reward, dueDay: day + SUPPLY_DAYS }
  }
  const to = pick(
    PORT_IDS.filter((each) => each !== portId),
    random,
  )
  const miles = to && seaMiles(portId, to)
  if (!to || miles === undefined) return undefined
  const sailDays = Math.ceil(miles / HOY_SPEED)
  if (roll < 3 / 4) {
    const reward = Math.round((30 + miles / 12) * bonus)
    return { kind: 'dispatch', id, from: portId, to, reward, dueDay: day + sailDays + 4 }
  }
  const goodId = pick(PORTS[portId].produces, random) ?? pick(GOOD_IDS, random) ?? 'grain'
  const quantity = between(10, 30, random)
  return {
    kind: 'cargo',
    id,
    from: portId,
    to,
    goodId,
    quantity,
    reward: Math.round(quantity * (4 + miles / 80) * bonus),
    value: quantity * GOODS[goodId].basePrice,
    dueDay: day + sailDays + 6,
  }
}

/** Whether this errand was ever taken, done or still carried. */
export const wasTaken = (player: Player, id: string): boolean =>
  (player.errandsTaken ?? []).includes(id) || (player.errands ?? []).some((each) => each.id === id)

/** Takes an errand from the magistrate's table. */
export const takeErrand = (
  player: Player,
  offer: Errand | undefined,
  id: string,
  isHostile: boolean,
): { ok: true; player: Player } | { ok: false; error: ErrandError } => {
  if (isHostile) return { ok: false, error: 'hostile' }
  if (!offer || offer.id !== id) return { ok: false, error: 'no-such-errand' }
  const errands = player.errands ?? []
  if (wasTaken(player, id)) return { ok: false, error: 'already-taken' }
  if (errands.length >= MAX_ERRANDS) return { ok: false, error: 'too-many-errands' }
  if (offer.kind === 'cargo' && offer.quantity > freeHoldSpace(player))
    return { ok: false, error: 'not-enough-hold-space' }
  return {
    ok: true,
    player: {
      ...player,
      errands: [...errands, offer],
      errandsTaken: [...(player.errandsTaken ?? []), id].slice(-TAKEN_MEMORY),
    },
  }
}

/** An errand settled, for good or ill, and what it brought or cost. */
export type ErrandResult = { errand: Errand; gold: number }

type Settled = { player: Player; reputation: Reputation; results: ErrandResult[] }

const credit = (reputation: Reputation, errand: Errand, change: number): Reputation =>
  changeStanding(reputation, PORT_STATE[errand.from], change)

/**
 * The ship docks after a voyage: letters and crown goods for this port are
 * handed over and paid for, and goods for supply errands may now be given in.
 */
export const deliverErrands = (player: Player, reputation: Reputation, portId: PortId): Settled => {
  const errands = (player.errands ?? []).map((errand) =>
    errand.kind === 'supply' && !errand.voyaged ? { ...errand, voyaged: true } : errand,
  )
  const done = errands.filter(
    (errand) => (errand.kind === 'dispatch' || errand.kind === 'cargo') && errand.to === portId,
  )
  if (done.length === 0)
    return { player: player.errands ? { ...player, errands } : player, reputation, results: [] }
  return {
    player: {
      ...player,
      gold: done.reduce((sum, errand) => sum + errand.reward, player.gold),
      errands: errands.filter((errand) => !done.includes(errand)),
    },
    reputation: done.reduce(
      (standing, errand) => credit(standing, errand, ERRAND_CREDIT[errand.kind]),
      reputation,
    ),
    results: done.map((errand) => ({ errand, gold: errand.reward })),
  }
}

/** A pirate beaten in battle: every hunt for her is done and paid. */
export const huntDone = (player: Player, reputation: Reputation, foe: string): Settled => {
  const errands = player.errands ?? []
  const done = errands.filter((errand) => errand.kind === 'hunt' && errand.target === foe)
  if (done.length === 0) return { player, reputation, results: [] }
  return {
    player: {
      ...player,
      gold: done.reduce((sum, errand) => sum + errand.reward, player.gold),
      errands: errands.filter((errand) => !done.includes(errand)),
    },
    reputation: done.reduce(
      (standing, errand) => credit(standing, errand, ERRAND_CREDIT.hunt),
      reputation,
    ),
    results: done.map((errand) => ({ errand, gold: errand.reward })),
  }
}

/** Hands the town the goods it asked for, out of the hold. */
export const supplyErrand = (
  player: Player,
  reputation: Reputation,
  portId: PortId,
  id: string,
): { ok: true; settled: Settled } | { ok: false; error: ErrandError } => {
  const errands = player.errands ?? []
  const errand = errands.find((each) => each.id === id)
  if (!errand || errand.kind !== 'supply' || errand.from !== portId)
    return { ok: false, error: 'no-such-errand' }
  if (!errand.voyaged) return { ok: false, error: 'needs-voyage' }
  const lot = player.cargo[errand.goodId]
  if (lot.quantity < errand.quantity) return { ok: false, error: 'not-enough-goods' }
  return {
    ok: true,
    settled: {
      player: {
        ...player,
        gold: player.gold + errand.reward,
        cargo: { ...player.cargo, [errand.goodId]: removeFromLot(lot, errand.quantity) },
        errands: errands.filter((each) => each !== errand),
      },
      reputation: credit(reputation, errand, ERRAND_CREDIT.supply),
      results: [{ errand, gold: errand.reward }],
    },
  }
}

/**
 * Errands past their day are given up: the country thinks less of the
 * player, and crown goods still aboard are paid for out of the purse.
 */
export const lapseErrands = (player: Player, reputation: Reputation, day: number): Settled => {
  const errands = player.errands ?? []
  const lapsed = errands.filter((errand) => errand.dueDay < day)
  if (lapsed.length === 0) return { player, reputation, results: [] }
  let gold = player.gold
  const results = lapsed.map((errand) => {
    const owed = errand.kind === 'cargo' ? Math.min(gold, errand.value) : 0
    gold -= owed
    return { errand, gold: -owed }
  })
  return {
    player: { ...player, gold, errands: errands.filter((errand) => !lapsed.includes(errand)) },
    reputation: lapsed.reduce(
      (standing, errand) => credit(standing, errand, -ERRAND_FAILURE_PENALTY),
      reputation,
    ),
    results,
  }
}
