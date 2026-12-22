import type { GoodId } from '../../data/goods.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import type { SeaEventKind } from '../../engine/events.ts'
import { shipSize } from '../ships/shipBuilds.ts'

/** How long each event plays out before its outcome shows, in milliseconds. */
export const SCENE_MS = {
  storm: 3000,
  'fair-wind': 2000,
  wreck: 3000,
  sickness: 1800,
} as const satisfies Record<SeaEventKind, number>

/** How big the player's ship stands on the scene: tall ships are drawn a little smaller. */
export const sceneScale = (type: ShipTypeId): number => Math.min(4, 92 / shipSize(type).height)

/** Barrels for drink and fish, sacks for dry goods, bales for cloth and furs, a bundle of planks for wood. */
export type Parcel = 'barrel' | 'sack' | 'bale' | 'planks'

export const PARCEL_OF = {
  grain: 'sack',
  wood: 'planks',
  wine: 'barrel',
  cloth: 'bale',
  sugar: 'sack',
  spices: 'sack',
  salt: 'sack',
  fish: 'barrel',
  furs: 'bale',
  brandy: 'barrel',
  rum: 'barrel',
  ivory: 'bale',
  tobacco: 'bale',
  silver: 'barrel',
  cochineal: 'sack',
  cocoa: 'sack',
  calico: 'bale',
  indigo: 'sack',
  coffee: 'sack',
  fineSpices: 'barrel',
  silk: 'bale',
  porcelain: 'barrel',
  potash: 'barrel',
  beer: 'barrel',
  stockfish: 'bale',
  biscuit: 'sack',
  sherry: 'barrel',
  refinedSugar: 'sack',
  dyedCloth: 'bale',
  tapestry: 'bale',
  soda: 'sack',
  oliveOil: 'barrel',
  soap: 'sack',
  glass: 'barrel',
  carpets: 'bale',
  velvet: 'bale',
  chintz: 'bale',
  arrack: 'barrel',
  lacquer: 'planks',
} as const satisfies Record<GoodId, Parcel>
