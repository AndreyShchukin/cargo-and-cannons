import { createContext, useContext } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import type { AllyColours } from '../../data/bellNight.ts'
import type { NpcKind } from '../../data/fleet.ts'
import type { CaptainFlag } from '../../state/freeCity.ts'

/** Inks for one ship: her hull, her sails and the pennants at her mastheads. */
export type ShipLook = {
  hull: string
  hullDark: string
  sail: string
  pennant: string
  trim?: string
  /** The stripe on the ensign, where it is not sailcloth. */
  stripe?: string
}

/** The player's colours: walnut hull, gilt trim and a red pennant, so she stands out. */
export const PLAYER_LOOK: ShipLook = {
  hull: '#7a4a22',
  hullDark: '#3d2410',
  sail: '#f6ecd2',
  pennant: '#a3271d',
  trim: '#c99a3b',
}

/** The same ship once the free city has a flag: slate blue with the gold of its bell. */
export const CITY_LOOK: ShipLook = { ...PLAYER_LOOK, pennant: '#3f5566', stripe: '#dcb45c' }

/** Under the king of Spain: the ragged red cross on white. */
export const KING_LOOK: ShipLook = { ...PLAYER_LOOK, pennant: '#eee4cc', stripe: '#8a3428' }

/** Under the pirates' black. */
export const BLACK_LOOK: ShipLook = { ...PLAYER_LOOK, pennant: '#2b2526', stripe: '#d8ccb0' }

const LOOK_OF_FLAG: Record<CaptainFlag, ShipLook> = {
  city: CITY_LOOK,
  king: KING_LOOK,
  black: BLACK_LOOK,
}

/** The flag the captain sails under, once the island has one. */
export const CaptainColours = createContext<CaptainFlag | undefined>(undefined)

/** The captain's own colours today. */
export const usePlayerLook = (): ShipLook => {
  const flag = useContext(CaptainColours)
  return flag ? LOOK_OF_FLAG[flag] : PLAYER_LOOK
}

/** How big each type stands on the map, relative to a mid-sized ship. */
export const SHIP_SCALE = {
  hoy: 0.8,
  caravel: 0.88,
  flyboat: 0.9,
  pinnace: 0.92,
  dhow: 0.85,
  fluyt: 1,
  galizabra: 0.93,
  ghurab: 0.98,
  junk: 1,
  shuinsen: 1,
  xebec: 0.95,
  hulk: 1.02,
  frigate: 1,
  nava: 1.05,
  galleon: 1.1,
  carrack: 1.15,
  galleass: 1.12,
} as const satisfies Record<ShipTypeId, number>

/** Muted old-map inks: walnut merchants, slate navies, tarred pirates. */
export const NPC_LOOKS = {
  trader: { hull: '#7a5230', hullDark: '#4a3019', sail: '#efe3c4', pennant: '#5f6b33' },
  navy: {
    hull: '#4e3b28',
    hullDark: '#2c2116',
    sail: '#e9dcbc',
    pennant: '#3f5a66',
    trim: '#a98a4a',
  },
  pirate: { hull: '#2f2a26', hullDark: '#171412', sail: '#7d6a52', pennant: '#1d1a17' },
} as const satisfies Record<NpcKind, ShipLook>

/** Who fights beside the captain: the city's ships, Kruk's tarred ones, and friends from other countries. */
export const ALLY_LOOKS = {
  city: CITY_LOOK,
  kruk: NPC_LOOKS.pirate,
  crown: { ...NPC_LOOKS.trader, pennant: '#dcb45c', trim: '#c99a3b' },
} as const satisfies Record<AllyColours, ShipLook>
