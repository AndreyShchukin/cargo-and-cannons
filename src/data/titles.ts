import type { ShipTypeId } from './ships.ts'

/** A captain's rank: earned every ten levels, it opens bigger ships at the yards. */
export type Title = {
  /** The level that brings it. */
  level: number
  name: string
  /** Skill points it brings on top of the level's own. */
  bonusPoints: number
}

export const TITLES: readonly Title[] = [
  { level: 1, name: 'Шкіпер', bonusPoints: 0 },
  { level: 10, name: 'Капітан', bonusPoints: 0 },
  { level: 20, name: 'Командор', bonusPoints: 0 },
  { level: 30, name: 'Капітан-генерал', bonusPoints: 0 },
  { level: 40, name: 'Адмірал', bonusPoints: 0 },
  { level: 50, name: 'Адмірал морів', bonusPoints: 1 },
  { level: 60, name: 'Легенда морів', bonusPoints: 1 },
]

/**
 * The level a captain needs before a yard will sell or build a ship of this
 * class: small craft for anyone, the great ships only for proven commanders.
 */
export const SHIP_LEVEL = {
  hoy: 1,
  caravel: 1,
  flyboat: 1,
  dhow: 1,
  pinnace: 1,
  fluyt: 10,
  hulk: 10,
  ghurab: 10,
  xebec: 10,
  junk: 10,
  nava: 20,
  galizabra: 20,
  frigate: 20,
  shuinsen: 20,
  galleon: 30,
  carrack: 40,
  galleass: 40,
} as const satisfies Record<ShipTypeId, number>

/**
 * Ships the crown builds only for a captain it trusts: besides the rank, he
 * must be a friend of the country whose yard builds her (the crown's patent).
 */
export const PATENT_SHIPS: readonly ShipTypeId[] = ['galleon']
