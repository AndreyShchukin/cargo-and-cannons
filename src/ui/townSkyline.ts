import type { PortId } from '../data/ports.ts'

/** A port's row of houses and towers, the same on every visit. */

type Skyline = 'spires' | 'domes'

/** Northern and Catholic towns bristle with spires; Alexandria rises in domes and minarets. */
const SKYLINE = {
  lisbon: 'spires',
  antwerp: 'spires',
  genoa: 'spires',
  gdansk: 'spires',
  madeira: 'spires',
  alexandria: 'domes',
  amsterdam: 'spires',
  london: 'spires',
  seville: 'spires',
  venice: 'spires',
  marseille: 'spires',
  lubeck: 'spires',
  bergen: 'spires',
  istanbul: 'domes',
  angra: 'spires',
  ribeiraGrande: 'spires',
  elmina: 'spires',
  arkhangelsk: 'domes',
  havana: 'spires',
  veracruz: 'spires',
  cartagena: 'spires',
  salvador: 'spires',
  recife: 'spires',
  mozambique: 'spires',
  mocha: 'domes',
  hormuz: 'domes',
  surat: 'domes',
  goa: 'spires',
  cochin: 'spires',
  colombo: 'spires',
  malacca: 'spires',
  bantam: 'domes',
  ambon: 'spires',
  macao: 'spires',
  nagasaki: 'spires',
  manila: 'spires',
  acapulco: 'spires',
} as const satisfies Record<PortId, Skyline>

/** A small seeded sequence, so every port keeps its own skyline from visit to visit. */
const sequence = (seed: number) => {
  let state = seed * 9301 + 49297
  return () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

const PORT_SEEDS = {
  lisbon: 3,
  antwerp: 7,
  genoa: 11,
  gdansk: 5,
  madeira: 13,
  alexandria: 17,
  amsterdam: 19,
  london: 23,
  seville: 29,
  venice: 31,
  marseille: 37,
  lubeck: 41,
  bergen: 43,
  istanbul: 47,
  angra: 53,
  ribeiraGrande: 59,
  elmina: 61,
  arkhangelsk: 67,
  havana: 71,
  veracruz: 73,
  cartagena: 79,
  salvador: 83,
  recife: 89,
  mozambique: 97,
  mocha: 101,
  hormuz: 103,
  surat: 107,
  goa: 109,
  cochin: 113,
  colombo: 127,
  malacca: 131,
  bantam: 137,
  ambon: 139,
  macao: 149,
  nagasaki: 151,
  manila: 157,
  acapulco: 163,
} as const satisfies Record<PortId, number>

export type Building = {
  x: number
  width: number
  height: number
  tower: 'none' | 'spire' | 'dome' | 'minaret'
}

export const buildingsOf = (portId: PortId): Building[] => {
  const next = sequence(PORT_SEEDS[portId])
  const skyline = SKYLINE[portId]
  const buildings: Building[] = []
  let x = 150
  while (x < 590) {
    const width = 14 + next() * 18
    const roll = next()
    const tower =
      roll < 0.22 ? (skyline === 'spires' ? 'spire' : 'minaret') : roll < 0.34 ? 'dome' : 'none'
    buildings.push({ x, width, height: 14 + next() * 22, tower })
    x += width - 2
  }
  return buildings
}
