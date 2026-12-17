import {
  LICENCE_DAYS,
  LICENCE_PRICE,
  LICENCE_STATE,
  SMUGGLER_CUT,
  SMUGGLING_STANDING_LOSS,
  isColonialPort,
} from '../data/licences.ts'
import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { changeStanding, isFriendly, type Reputation } from './reputation.ts'
import { removeFromLot, type Player, type TradeTerms } from './trade.ts'

/** How a captain may trade in a port: openly, by friendship, by licence, or only through smugglers. */
export type TradeRight = 'open' | 'friend' | 'licence' | 'smuggling'

/** What decides the right: standing with Spain and the day the licence runs out. */
export type RightInput = { reputation: Reputation; licenceUntil?: number; day: number }

export const tradeRightIn = (portId: PortId, input: RightInput): TradeRight => {
  if (!isColonialPort(portId)) return 'open'
  if (isFriendly(input.reputation, LICENCE_STATE)) return 'friend'
  if ((input.licenceUntil ?? 0) > input.day) return 'licence'
  return 'smuggling'
}

/** Smugglers' terms: dearer to buy, cheaper to sell. */
export const smugglersTerms = (terms: TradeTerms): TradeTerms => ({
  smuggling: true,
  buyDiscount: terms.buyDiscount - SMUGGLER_CUT,
  spread: terms.spread + SMUGGLER_CUT,
})

/** Every smuggled deal that comes to light costs some standing with Spain. */
export const afterSmuggling = (reputation: Reputation): Reputation =>
  changeStanding(reputation, LICENCE_STATE, -SMUGGLING_STANDING_LOSS)

export type LicenceError = 'not-colony' | 'not-enough-gold'

export type LicenceOutcome =
  | { ok: true; player: Player; licenceUntil: number }
  | { ok: false; error: LicenceError }

/** Buys a year's licence, or a year more on top of the one held. */
export const buyLicence = (
  portId: PortId,
  player: Player,
  day: number,
  licenceUntil: number | undefined,
): LicenceOutcome => {
  if (!isColonialPort(portId)) return { ok: false, error: 'not-colony' }
  if (player.gold < LICENCE_PRICE) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - LICENCE_PRICE },
    licenceUntil: Math.max(day, licenceUntil ?? 0) + LICENCE_DAYS,
  }
}

/** The guard takes only the smuggled units in each lot. */
export const confiscate = (player: Player, contraband: readonly GoodId[]): Player => {
  const cargo = { ...player.cargo }
  for (const goodId of contraband) {
    const lot = cargo[goodId]
    cargo[goodId] = removeFromLot(lot, lot.smuggled ?? 0)
  }
  return { ...player, cargo }
}
