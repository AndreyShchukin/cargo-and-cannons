import type { PortId } from '../../data/ports.ts'
import { PORT_STATE } from '../../data/states.ts'
import { MAX_ERRANDS, wasTaken, type Errand } from '../../engine/errands.ts'
import { passengersIn, type Passage } from '../../engine/passengers.ts'
import { isHostile } from '../../engine/reputation.ts'
import type { Settlers } from '../../engine/settlers.ts'
import { contractHere, errandHere, type GameState } from '../../state/game.ts'
import { settlersHere } from '../../state/village.ts'

/** What the player looks at beside the notice board: a paper, or a party of travellers. */
export type BoardSpot = { kind: 'notice' | 'party' | 'settlers'; id: string }

/** A paper on the board or in the player's bag. */
export type Notice = { errand: Errand; isTaken: boolean }

/** Travellers on the bench or already aboard. */
export type Party = { passage: Passage; isAboard: boolean }

export type BoardView = {
  /** Papers still pinned up today. */
  pinned: readonly Errand[]
  /** Papers the player carries. */
  carried: readonly Errand[]
  waiting: readonly Passage[]
  aboard: readonly Passage[]
  settlers: Settlers | undefined
  /** The country will not deal with the player, so its papers are kept from them. */
  isDistrusted: boolean
}

export const boardAt = (game: GameState, portId: PortId): BoardView => {
  const { player } = game
  const isDistrusted = isHostile(game.reputation, PORT_STATE[portId])
  const offers = isDistrusted ? [] : [errandHere(game, portId), contractHere(game, portId)]
  const aboard = player.passengers ?? []
  return {
    pinned: offers.filter((offer) => offer !== undefined && !wasTaken(player, offer.id)) as Errand[],
    carried: player.errands ?? [],
    waiting: passengersIn(portId, game.day).filter(({ id }) => !aboard.some((each) => each.id === id)),
    aboard,
    settlers: settlersHere(game),
    isDistrusted,
  }
}

export type BoardFind =
  | ({ kind: 'notice' } & Notice)
  | ({ kind: 'party' } & Party)
  | { kind: 'settlers'; group: Settlers }

/** What stands at a spot now; nothing once the paper is handed in or the people have left. */
export const findAt = (view: BoardView, spot: BoardSpot | undefined): BoardFind | undefined => {
  if (!spot) return undefined
  const isIt = ({ id }: { id: string }) => id === spot.id
  if (spot.kind === 'settlers')
    return view.settlers && isIt(view.settlers) ? { kind: 'settlers', group: view.settlers } : undefined
  if (spot.kind === 'notice') {
    const taken = view.carried.find(isIt)
    const errand = taken ?? view.pinned.find(isIt)
    return errand && { kind: 'notice', errand, isTaken: taken !== undefined }
  }
  const boarded = view.aboard.find(isIt)
  const passage = boarded ?? view.waiting.find(isIt)
  return passage && { kind: 'party', passage, isAboard: boarded !== undefined }
}

export type HandIn = Extract<Errand, { kind: 'supply' | 'contract' }>

/** Whether the errand's goods are handed over in this port. */
export const isHandedInAt = (errand: Errand, portId: PortId): errand is HandIn =>
  (errand.kind === 'supply' || errand.kind === 'contract') && errand.from === portId

export const canHandIn = (game: GameState, errand: Errand, portId: PortId): boolean =>
  isHandedInAt(errand, portId) &&
  errand.voyaged === true &&
  game.player.cargo[errand.goodId].quantity >= errand.quantity

export const isBagFull = ({ carried }: BoardView): boolean => carried.length >= MAX_ERRANDS
