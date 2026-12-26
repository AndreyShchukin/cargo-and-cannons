import {
  NIGHT_LIGHTS,
  NIGHT_XP,
  type Ally,
  type NightWay,
} from '../data/bellNight.ts'
import type { SquadronId } from '../data/fleet.ts'
import { SEALS_NEEDED, type CrownId } from '../data/freeCity.ts'
import type { Encounter } from '../engine/battle.ts'
import {
  alliesOf,
  asEscort,
  coursesOf,
  nightSeaOf,
  squadronOf,
  type BellNight,
} from '../engine/bellNight.ts'
import { gainXp } from '../engine/career.ts'
import { standingWith } from '../engine/reputation.ts'
import { zoneOf } from '../engine/secrecy.ts'
import {
  hasFind,
  raidersOf,
  saldanaOf,
  secrecyOf,
  withCity,
  withDawn,
  type FreeCity,
} from '../engine/village.ts'
import { cityNow, hasAllSeals, isBellReady, sealsOf } from './freeCity.ts'
import type { GameState } from './game.ts'
import { villageHere, withVillage } from './village.ts'

/** The night of the bell as the captain lives through it, on the island. */

export const nightNow = (state: GameState): BellNight | undefined => cityNow(state)?.night

/** The bell can be struck: the works stand, the city is full, and no night has been won yet. */
export const canStrikeBell = (state: GameState): boolean => {
  const city = cityNow(state)
  return city !== undefined && !city.night && !city.held && !city.ending && isBellReady(state)
}

const withNight = (state: GameState, change: Partial<FreeCity>): GameState => {
  const village = villageHere(state)
  const city = cityNow(state)
  return village && city ? withVillage(state, withCity(village, { ...city, ...change })) : state
}

/** The ships that would answer the bell today. */
export const squadronAhead = (state: GameState): readonly SquadronId[] => {
  const village = state.island?.village
  const secrecy = village && secrecyOf(village)
  return squadronOf(
    secrecy && zoneOf(secrecy),
    village && saldanaOf(village),
    cityNow(state)?.lostOn?.length ?? 0,
  )
}

/** Don Enrique warned the captain who had told him the truth; anybody else learns the number at night. */
export const isWarned = ({ island }: GameState): boolean =>
  island?.village !== undefined && saldanaOf(island.village)?.deal?.answer === 'true'

export const strikeBell = (state: GameState): GameState =>
  villageHere(state) && canStrikeBell(state)
    ? withNight(state, { night: { struckOn: state.day, squadron: squadronAhead(state) } })
    : state

/** The king's letter goes into the candle: from here on the squadron has its answer. */
export const burnKingsLetter = (state: GameState): GameState => {
  const night = nightNow(state)
  return night && !night.isRefused
    ? withNight(state, { night: { ...night, isRefused: true } })
    : state
}

/** The city saw the dawn. */
const heldBy = (state: GameState, way: NightWay): GameState => {
  const village = villageHere(state)
  if (!village) return state
  return withVillage(
    { ...state, career: gainXp(state.career, NIGHT_XP) },
    withDawn(village, { day: state.day, way }),
  )
}

/** What each of the three ways has ready: tonight, or if the bell were struck today. */
export type NightView = {
  ships: number
  seals: { have: number; need: number; crowns: readonly CrownId[] }
  lights: { count: number; hasChart: boolean; areSpent: boolean }
  allies: readonly Ally[]
}

export const nightView = (state: GameState): NightView | undefined => {
  const village = state.island?.village
  const city = cityNow(state)
  const night = city?.night
  const secrecy = village && secrecyOf(village)
  if (!village || !city) return undefined
  const crowns = [...sealsOf(city)].sort(
    (a, b) => (city.letters[a]?.sealedOn ?? 0) - (city.letters[b]?.sealedOn ?? 0),
  )
  return {
    ships: (night?.squadron ?? squadronAhead(state)).length,
    seals: { have: crowns.length, need: SEALS_NEEDED, crowns: crowns.slice(0, SEALS_NEEDED) },
    lights: {
      count: secrecy ? NIGHT_LIGHTS[zoneOf(secrecy)] : NIGHT_LIGHTS.known,
      hasChart: hasFind(village, 'pilot'),
      areSpent: night?.areLightsSpent === true,
    },
    allies: alliesOf(raidersOf(village), (crown) => standingWith(state.reputation, crown)),
  }
}

/** Three crowns' flags over the pier: the squadron has nobody to fire on. */
export const raiseSeals = (state: GameState): GameState => {
  const city = cityNow(state)
  return city?.night?.isRefused && hasAllSeals(city) ? heldBy(state, 'seals') : state
}

/** The lights are lit where the captain set them: whoever follows one onto the reefs is out of the night. */
export const lightFalseLights = (state: GameState, lights: readonly number[]): GameState => {
  const night = nightNow(state)
  const view = nightView(state)
  if (!night?.isRefused || !view?.lights.hasChart || view.lights.areSpent) return state
  const courses = coursesOf(nightSeaOf(night), night.squadron.length, lights.slice(0, view.lights.count))
  const squadron = night.squadron.filter((_, index) => courses[index]?.end !== 'reef')
  return squadron.length === 0
    ? heldBy(state, 'lights')
    : withNight(state, { night: { ...night, squadron, areLightsSpent: true } })
}

/** Out to meet the squadron, with everybody who came. */
export const meetSquadron = (state: GameState): GameState => {
  const night = nightNow(state)
  const view = nightView(state)
  const [lead, ...others] = night?.squadron ?? []
  if (!night?.isRefused || !view || !lead || state.encounter || !villageHere(state)) return state
  const encounter: Encounter = {
    foe: lead,
    harbour: true,
    allies: view.allies,
    ...(others.length > 0 && { escorts: others.map(asEscort) }),
  }
  return { ...state, encounter }
}
