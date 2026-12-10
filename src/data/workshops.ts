import type { GoodId } from './goods.ts'
import type { PortId } from './ports.ts'

export const WORKSHOP_IDS = ['distillery', 'sugarMill'] as const

export type WorkshopId = (typeof WORKSHOP_IDS)[number]

export type Workshop = {
  id: WorkshopId
  name: string
  /** The only port where this workshop can be bought. */
  portId: PortId
  input: GoodId
  output: GoodId
  /** Units of input used up for each unit of output. */
  inputPerOutput: number
  /** Most output units made in one day, when there is enough input. */
  outputPerDay: number
  /** Price in ducats; it comes with the player's warehouse in that port. */
  price: number
}

export const WORKSHOPS = {
  distillery: {
    id: 'distillery',
    name: 'Винокурня',
    portId: 'gdansk',
    input: 'grain',
    output: 'brandy',
    inputPerOutput: 2,
    outputPerDay: 10,
    price: 2000,
  },
  sugarMill: {
    id: 'sugarMill',
    name: 'Цукроварня',
    portId: 'madeira',
    input: 'sugar',
    output: 'rum',
    inputPerOutput: 1,
    outputPerDay: 10,
    price: 2000,
  },
} as const satisfies Record<WorkshopId, Workshop>

export type WarehouseLevel = {
  /** Units the warehouse holds, all goods counted alike. */
  capacity: number
  /** Ducats to buy the warehouse (first level) or to extend it to this level. */
  price: number
}

/** A warehouse grows from a shed to a great storehouse; index 0 is level 1. */
export const WAREHOUSE_LEVELS = [
  { capacity: 200, price: 600 },
  { capacity: 400, price: 1200 },
  { capacity: 800, price: 2400 },
] as const satisfies readonly WarehouseLevel[]

export const MAX_WAREHOUSE_LEVEL = WAREHOUSE_LEVELS.length

/** Units a first-level warehouse holds; the one a workshop comes with. */
export const WAREHOUSE_CAPACITY = WAREHOUSE_LEVELS[0].capacity

/** Ducats a day each warehouse level costs to keep: watchmen, rent, repairs. */
export const WAREHOUSE_UPKEEP_PER_LEVEL = 1

/** The warehouse level description for level 1..MAX_WAREHOUSE_LEVEL. */
export const warehouseLevel = (level: number): WarehouseLevel =>
  WAREHOUSE_LEVELS[Math.min(Math.max(level, 1), MAX_WAREHOUSE_LEVEL) - 1] ?? WAREHOUSE_LEVELS[0]

export const workshopsIn = (portId: PortId): Workshop[] =>
  Object.values(WORKSHOPS).filter((workshop: Workshop) => workshop.portId === portId)
