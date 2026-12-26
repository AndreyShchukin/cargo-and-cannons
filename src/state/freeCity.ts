import {
  CROWN_IDS,
  FREE_CITY_LEVEL,
  SEAL_GIFTS,
  SEAL_STANDING,
  SEAL_XP,
  SEALS_NEEDED,
  type CrownId,
} from '../data/freeCity.ts'
import type { Need } from '../data/island.ts'
import { PORT_STATE } from '../data/states.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import { standingWith } from '../engine/reputation.ts'
import {
  areGoalsMet,
  cityOf,
  endingOf,
  hasCityFlag,
  withCity,
  type FreeCity,
} from '../engine/village.ts'
import { dockedPort, type GameState } from './game.ts'
import { withoutGoods } from './island.ts'
import { hasBuilding, villageHere, withVillage } from './village.ts'

/** The free city as the captain deals with it: the council's letters, the seals under them, the bell. */

export const cityNow = ({ island }: GameState): FreeCity | undefined =>
  island?.village && cityOf(island.village)

/** A flag the captain can fly for the island. */
export type CaptainFlag = 'city' | 'king' | 'black'

/** The flag at the captain's masthead: the city's, or whichever was raised over it in the end. */
export const flagOf = ({ island }: GameState): CaptainFlag | undefined => {
  if (!island?.village) return undefined
  const ending = endingOf(island.village)?.kind
  if (ending === 'governor') return 'king'
  if (ending === 'pirate') return 'black'
  return hasCityFlag(island.village) ? 'city' : undefined
}

/** The council's letter to one crown, and what still stands between it and the seal. */
export type CrownView = {
  crown: CrownId
  state: 'unwritten' | 'written' | 'sealed'
  standing: number
  /** The country thinks well enough of the captain. */
  isWelcome: boolean
  gift: Need
  /** Units of the gift in the hold, as far as they are asked for. */
  aboard: number
}

export const crownView = (game: GameState, crown: CrownId): CrownView => {
  const letter = cityNow(game)?.letters[crown]
  const standing = standingWith(game.reputation, crown)
  const gift = SEAL_GIFTS[crown]
  const written = letter ? 'written' : 'unwritten'
  return {
    crown,
    state: letter?.sealedOn === undefined ? written : 'sealed',
    standing,
    isWelcome: standing >= SEAL_STANDING,
    gift,
    aboard: Math.min(gift.units, game.player.cargo[gift.goodId].quantity),
  }
}

export const crownViews = (game: GameState): CrownView[] =>
  CROWN_IDS.map((crown) => crownView(game, crown))

/** Crowns whose seals the city has. */
export const sealsOf = ({ letters }: FreeCity): CrownId[] =>
  CROWN_IDS.filter((crown) => letters[crown]?.sealedOn !== undefined)

export const hasAllSeals = (city: FreeCity): boolean => sealsOf(city).length >= SEALS_NEEDED

/** Only a city that answers for itself writes to the crowns. */
export const isCouncilWriting = ({ ending }: FreeCity): boolean =>
  ending === undefined || ending.kind === 'free'

/** The council writes to a crown and hands the letter to the captain. */
export const writeToCrown = (state: GameState, crown: CrownId): GameState => {
  const village = villageHere(state)
  const city = cityNow(state)
  if (!village || !city || !hasBuilding(state, 'hall') || city.letters[crown]) return state
  if (!isCouncilWriting(city)) return state
  const letters = { ...city.letters, [crown]: { writtenOn: state.day } }
  return withVillage(state, withCity(village, { ...city, letters }))
}

/** The letter the captain carries for the country of this port, if there is one. */
export const letterForPort = (state: GameState): CrownView | undefined => {
  const portId = dockedPort(state)
  if (!portId || state.regatta) return undefined
  const city = cityNow(state)
  if (!city || !isCouncilWriting(city)) return undefined
  const crown = CROWN_IDS.find((id) => id === PORT_STATE[portId])
  const view = crown && crownView(state, crown)
  return view?.state === 'written' ? view : undefined
}

export const canGetSeal = ({ isWelcome, aboard, gift }: CrownView): boolean =>
  isWelcome && aboard >= gift.units

/** Hands over the letter with its gift, and gets it back with the seal. */
export const getSeal = (state: GameState): GameState => {
  const view = letterForPort(state)
  const city = cityNow(state)
  const letter = view && city?.letters[view.crown]
  if (!city || !letter || !canGetSeal(view) || !state.island?.village) return state
  const letters = { ...city.letters, [view.crown]: { ...letter, sealedOn: state.day } }
  return withVillage(
    {
      ...withoutGoods(state, view.gift.goodId, view.gift.units),
      career: gainXp(state.career, SEAL_XP),
    },
    withCity(state.island.village, { ...city, letters }),
  )
}

/** The council's works stand and the city is full: the bell only waits for the captain's hand. */
export const isBellReady = (state: GameState): boolean =>
  cityNow(state) !== undefined &&
  state.island?.village !== undefined &&
  areGoalsMet(state.island.village)

/** Only the captain's name is still lacking for the port to become a free city. */
export const isCityAhead = ({ island, career }: GameState): boolean => {
  const village = island?.village
  return (
    village?.town?.port !== undefined &&
    !village.town.port.city &&
    areGoalsMet(village) &&
    levelOf(career) < FREE_CITY_LEVEL
  )
}
