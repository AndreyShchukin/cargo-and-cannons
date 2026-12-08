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

/** Units a player's warehouse in one port holds, all goods counted alike. */
export const WAREHOUSE_CAPACITY = 200

export const workshopsIn = (portId: PortId): Workshop[] =>
  Object.values(WORKSHOPS).filter((workshop: Workshop) => workshop.portId === portId)
