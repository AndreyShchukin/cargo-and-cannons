import type { GoodId } from './goods.ts'
import type { PortId } from './ports.ts'

export const WORKSHOP_IDS = [
  'distillery',
  'sugarMill',
  'potashWorks',
  'brewery',
  'fishRacks',
  'bakery',
  'bodega',
  'sugarRefinery',
  'dyeWorks',
  'tapestryWorks',
  'soapWorks',
  'glassWorks',
  'carpetWorks',
  'velvetWorks',
  'chintzWorks',
  'arrackStill',
  'lacquerWorks',
] as const

export type WorkshopId = (typeof WORKSHOP_IDS)[number]

export type WorkshopInput = {
  goodId: GoodId
  /** Units used up for each unit of output; may be a fraction, like a pinch of dye. */
  perOutput: number
}

export type Workshop = {
  id: WorkshopId
  name: string
  /** The only port where this workshop can be bought. */
  portId: PortId
  /** What it works from, the main stuff first. */
  inputs: readonly [WorkshopInput, ...WorkshopInput[]]
  output: GoodId
  /** Units a day; a fraction adds up, so 2.5 is 2 units one day and 3 the next. */
  outputPerDay: number
  /** Price in ducats; it comes with the player's warehouse in that port. */
  price: number
  /** What rebuilding to the top level costs; each level takes its share of this. */
  rebuildPrice: number
  /**
   * A great workshop is sold only to a friend of the country who has reached
   * this captain's level; left out, to anyone the country is not hostile to.
   */
  captainLevel?: number
}

/** Captain's level the great workshops, from 11,000 ducats up, ask for. */
const GREAT_WORKSHOP_LEVEL = 10

/** The dearest workshop of all asks for a captain of the second title. */
const VELVET_WORKSHOP_LEVEL = 20

export const WORKSHOPS = {
  distillery: {
    id: 'distillery',
    name: 'Винокурня',
    portId: 'gdansk',
    inputs: [{ goodId: 'grain', perOutput: 2 }],
    output: 'brandy',
    outputPerDay: 10,
    price: 2000,
    rebuildPrice: 5000,
  },
  sugarMill: {
    id: 'sugarMill',
    name: 'Цукроварня',
    portId: 'madeira',
    inputs: [{ goodId: 'sugar', perOutput: 1 }],
    output: 'rum',
    outputPerDay: 10,
    price: 2000,
    rebuildPrice: 5000,
  },
  potashWorks: {
    id: 'potashWorks',
    name: 'Поташня',
    portId: 'gdansk',
    inputs: [{ goodId: 'wood', perOutput: 1.5 }],
    output: 'potash',
    outputPerDay: 10,
    price: 7000,
    rebuildPrice: 7000,
  },
  brewery: {
    id: 'brewery',
    name: 'Броварня',
    portId: 'lubeck',
    inputs: [{ goodId: 'grain', perOutput: 0.5 }],
    output: 'beer',
    outputPerDay: 20,
    price: 6000,
    rebuildPrice: 6000,
  },
  fishRacks: {
    id: 'fishRacks',
    name: 'Сушарня тріски',
    portId: 'bergen',
    inputs: [{ goodId: 'fish', perOutput: 2 }],
    output: 'stockfish',
    outputPerDay: 10,
    price: 9000,
    rebuildPrice: 9000,
  },
  bakery: {
    id: 'bakery',
    name: 'Королівська пекарня',
    portId: 'lisbon',
    inputs: [{ goodId: 'grain', perOutput: 1 }],
    output: 'biscuit',
    outputPerDay: 14,
    price: 6000,
    rebuildPrice: 6000,
  },
  bodega: {
    id: 'bodega',
    name: 'Хересна бодега',
    portId: 'seville',
    inputs: [{ goodId: 'wine', perOutput: 1.2 }],
    output: 'sherry',
    outputPerDay: 10,
    price: 8000,
    rebuildPrice: 8000,
  },
  sugarRefinery: {
    id: 'sugarRefinery',
    name: 'Цукрорафінадня',
    portId: 'amsterdam',
    inputs: [{ goodId: 'sugar', perOutput: 1.2 }],
    output: 'refinedSugar',
    outputPerDay: 8,
    price: 14000,
    rebuildPrice: 14000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  dyeWorks: {
    id: 'dyeWorks',
    name: 'Фарбарня',
    portId: 'london',
    inputs: [
      { goodId: 'cloth', perOutput: 1 },
      { goodId: 'indigo', perOutput: 0.05 },
    ],
    output: 'dyedCloth',
    outputPerDay: 8,
    price: 13000,
    rebuildPrice: 13000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  tapestryWorks: {
    id: 'tapestryWorks',
    name: 'Гобеленова майстерня',
    portId: 'antwerp',
    inputs: [
      { goodId: 'cloth', perOutput: 2 },
      { goodId: 'cochineal', perOutput: 0.05 },
    ],
    output: 'tapestry',
    outputPerDay: 3,
    price: 14000,
    rebuildPrice: 14000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  soapWorks: {
    id: 'soapWorks',
    name: 'Миловарня',
    portId: 'marseille',
    inputs: [
      { goodId: 'oliveOil', perOutput: 0.7 },
      { goodId: 'soda', perOutput: 0.3 },
    ],
    output: 'soap',
    outputPerDay: 14,
    price: 11000,
    rebuildPrice: 11000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  glassWorks: {
    id: 'glassWorks',
    name: 'Склоробня Мурано',
    portId: 'venice',
    inputs: [
      { goodId: 'soda', perOutput: 1 },
      { goodId: 'wood', perOutput: 1 },
    ],
    output: 'glass',
    outputPerDay: 8,
    price: 14000,
    rebuildPrice: 14000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  carpetWorks: {
    id: 'carpetWorks',
    name: 'Килимарня',
    portId: 'istanbul',
    inputs: [
      { goodId: 'cloth', perOutput: 1.5 },
      { goodId: 'indigo', perOutput: 0.05 },
    ],
    output: 'carpets',
    outputPerDay: 4,
    price: 15000,
    rebuildPrice: 15000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  velvetWorks: {
    id: 'velvetWorks',
    name: 'Оксамитова мануфактура',
    portId: 'genoa',
    inputs: [{ goodId: 'silk', perOutput: 0.2 }],
    output: 'velvet',
    outputPerDay: 2.5,
    price: 22000,
    rebuildPrice: 22000,
    captainLevel: VELVET_WORKSHOP_LEVEL,
  },
  chintzWorks: {
    id: 'chintzWorks',
    name: 'Ситценабивна майстерня',
    portId: 'surat',
    inputs: [
      { goodId: 'calico', perOutput: 1 },
      { goodId: 'indigo', perOutput: 0.1 },
    ],
    output: 'chintz',
    outputPerDay: 8,
    price: 13000,
    rebuildPrice: 13000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  arrackStill: {
    id: 'arrackStill',
    name: 'Аракова гуральня',
    portId: 'bantam',
    inputs: [{ goodId: 'sugar', perOutput: 1 }],
    output: 'arrack',
    outputPerDay: 10,
    price: 11000,
    rebuildPrice: 11000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
  },
  lacquerWorks: {
    id: 'lacquerWorks',
    name: 'Лакова майстерня',
    portId: 'nagasaki',
    inputs: [
      { goodId: 'wood', perOutput: 2 },
      { goodId: 'silver', perOutput: 0.1 },
    ],
    output: 'lacquer',
    outputPerDay: 4,
    price: 15000,
    rebuildPrice: 15000,
    captainLevel: GREAT_WORKSHOP_LEVEL,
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

export type WorkshopLevel = {
  /** Output per day compared with a new workshop. */
  outputFactor: number
  /** Input used per unit of output compared with a new workshop. */
  inputFactor: number
  /** Share of the workshop's `rebuildPrice` the builders ask to reach this level. */
  priceShare: number
  /** Days the rebuilding takes; the workshop keeps working meanwhile. */
  buildDays: number
}

/** Index 0 is the workshop as bought. */
export const WORKSHOP_LEVELS = [
  { outputFactor: 1, inputFactor: 1, priceShare: 0, buildDays: 0 },
  { outputFactor: 1.5, inputFactor: 1, priceShare: 0.5, buildDays: 7 },
  { outputFactor: 2, inputFactor: 0.9, priceShare: 1, buildDays: 14 },
] as const satisfies readonly WorkshopLevel[]

export const MAX_WORKSHOP_LEVEL = WORKSHOP_LEVELS.length

export const workshopLevel = (level: number): WorkshopLevel =>
  WORKSHOP_LEVELS[Math.min(Math.max(level, 1), MAX_WORKSHOP_LEVEL) - 1] ?? WORKSHOP_LEVELS[0]

/** Ducats to rebuild this workshop up to a level from the one before. */
export const rebuildPrice = (workshopId: WorkshopId, level: number): number =>
  Math.round(WORKSHOPS[workshopId].rebuildPrice * workshopLevel(level).priceShare)

const atFactor = ({ goodId, perOutput }: WorkshopInput, factor: number): WorkshopInput => ({
  goodId,
  perOutput: Math.round(perOutput * factor * 1000) / 1000,
})

/** The workshop as it works at this level: more output, and at the top less input. */
export const workshopAtLevel = (workshopId: WorkshopId, level: number): Workshop => {
  const base: Workshop = WORKSHOPS[workshopId]
  const { outputFactor, inputFactor } = workshopLevel(level)
  const outputPerDay = base.outputPerDay * outputFactor
  const [main, ...rest] = base.inputs
  return {
    ...base,
    outputPerDay: Number.isInteger(base.outputPerDay) ? Math.round(outputPerDay) : outputPerDay,
    inputs: [atFactor(main, inputFactor), ...rest.map((input) => atFactor(input, inputFactor))],
  }
}

export const workshopsIn = (portId: PortId): Workshop[] =>
  Object.values(WORKSHOPS).filter((workshop: Workshop) => workshop.portId === portId)

/** Everything a workshop takes in and gives out, its main input first. */
export const workshopGoods = ({ inputs, output }: Workshop): GoodId[] => [
  ...inputs.map((input) => input.goodId),
  output,
]
