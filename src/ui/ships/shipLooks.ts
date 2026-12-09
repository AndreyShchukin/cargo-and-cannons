import type { ShipTypeId } from '../../data/ships.ts'

/** Inks for one ship: her hull, her sails and the pennants at her mastheads. */
export type ShipLook = {
  hull: string
  hullDark: string
  sail: string
  pennant: string
  trim?: string
}

/** The player's colours: walnut hull, gilt trim and a red pennant, so she stands out. */
export const PLAYER_LOOK: ShipLook = {
  hull: '#7a4a22',
  hullDark: '#3d2410',
  sail: '#f6ecd2',
  pennant: '#a3271d',
  trim: '#c99a3b',
}

/** How big each type stands on the map, relative to a mid-sized ship. */
export const SHIP_SCALE = {
  hoy: 0.8,
  caravel: 0.88,
  flyboat: 0.9,
  pinnace: 0.92,
  fluyt: 1,
  xebec: 0.95,
  hulk: 1.02,
  frigate: 1,
  nava: 1.05,
  galleon: 1.1,
  carrack: 1.15,
  galleass: 1.12,
} as const satisfies Record<ShipTypeId, number>
