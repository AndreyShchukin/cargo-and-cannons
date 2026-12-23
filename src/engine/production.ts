import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import {
  MAX_WAREHOUSE_LEVEL,
  WAREHOUSE_CAPACITY,
  WAREHOUSE_UPKEEP_PER_LEVEL,
  MAX_WORKSHOP_LEVEL,
  WORKSHOP_IDS,
  warehouseLevel,
  workshopAtLevel,
  workshopLevel,
  WORKSHOPS,
  rebuildPrice,
  type Workshop,
  type WorkshopId,
  type WorkshopInput,
} from '../data/workshops.ts'
import { buyCost, pricingAt, sellRevenue, type PortStocks } from './market.ts'
import { isFriendly, isHostile, type Reputation } from './reputation.ts'
import type { Holdings } from './realEstate.ts'
import type { Stewards } from './stewards.ts'
import {
  TRADE_SPREAD,
  addToLot,
  emptyCargo,
  freeHoldSpace,
  isValidQuantity,
  removeFromLot,
  transferLot,
  totalUnits,
  type Cargo,
  type Player,
} from './trade.ts'

/** What the player owns on land: workshops and the warehouses that come with them. */
export type Estate = {
  workshops: readonly WorkshopId[]
  /** A warehouse per port, holding lots with their average cost like the ship's hold. */
  warehouses: Partial<Record<PortId, Cargo>>
  /**
   * How far each warehouse has been extended. A warehouse missing here is
   * level 1, so saves from before levels existed need no change.
   */
  warehouseLevels?: Partial<Record<PortId, number>>
  /** How far each workshop has been rebuilt; missing means level 1. */
  workshopLevels?: Partial<Record<WorkshopId, number>>
  /** Workshops being rebuilt, and the day the builders finish. */
  rebuilding?: Partial<Record<WorkshopId, number>>
  /**
   * What is left of a unit of input each workshop has started on, 0–1: a unit
   * of dye taken from the warehouse lasts the dyers several days. Under its own
   * good, the part of the next unit a workshop has already made.
   */
  opened?: Partial<Record<WorkshopId, OpenedInputs>>
  /** Rented houses and land the player owns in towns. */
  holdings?: Holdings
  /** Stewards hired to run the player's holdings, one per town. */
  stewards?: Stewards
  /**
   * What the captain's merchant skills do for the estate, written here when a
   * skill is learnt (there is no unlearning), so the estate's own rules see it.
   */
  perks?: EstatePerks
}

export type OpenedInputs = Partial<Record<GoodId, number>>

export type EstatePerks = {
  /** Warehouse room against the usual. */
  storeFactor: number
  /** Rent against the usual. */
  rentFactor: number
  /** Stewards' share of their sales, when not the usual. */
  commission?: number
  /** What convoys and stewards take for their sales, against the usual. */
  takings?: number
  /** Convoy ships' speed against the usual. */
  convoySpeed?: number
  /** Convoy ships' upkeep against the usual. */
  convoyUpkeep?: number
}

export type UpgradeWorkshopError =
  | 'wrong-port'
  | 'not-owned'
  | 'max-level'
  | 'already-rebuilding'
  | 'not-enough-gold'

export type WarehouseError = 'already-owned' | 'no-warehouse' | 'max-level' | 'not-enough-gold'

/** Why a country would not sell the player a workshop, money aside. */
export type WorkshopBar = 'not-trusted' | 'not-friendly' | 'level-too-low'

export type BuyWorkshopError = 'wrong-port' | 'already-owned' | 'not-enough-gold' | WorkshopBar

export type StorageError =
  | 'invalid-quantity'
  | 'no-warehouse'
  | 'not-enough-cargo'
  | 'not-enough-warehouse-space'
  | 'not-enough-stored'
  | 'not-enough-hold-space'

export type EstateResult<E> = { ok: true; estate: Estate; player: Player } | { ok: false; error: E }

export type BuyWorkshopOrder = {
  estate: Estate
  player: Player
  portId: PortId
  workshopId: WorkshopId
  /** How countries see the player; left out, every one is neutral. */
  reputation?: Reputation
  /** The captain's level; left out, a beginner. */
  level?: number
}

export type StorageOrder = {
  estate: Estate
  player: Player
  portId: PortId
  goodId: GoodId
  quantity: number
}

/** Output units each workshop made on one day; workshops that made nothing are left out. */
export type ProductionReport = Partial<Record<WorkshopId, number>>

export const createEstate = (): Estate => ({ workshops: [], warehouses: {} })

export const ownsWorkshop = (estate: Estate, workshopId: WorkshopId): boolean =>
  estate.workshops.includes(workshopId)

export const warehouseIn = (estate: Estate, portId: PortId): Cargo | undefined =>
  estate.warehouses[portId]

/** The level of one of the player's workshops; 0 when it isn't theirs. */
export const workshopLevelOf = (estate: Estate, workshopId: WorkshopId): number =>
  ownsWorkshop(estate, workshopId) ? (estate.workshopLevels?.[workshopId] ?? 1) : 0

/** The player's workshop as it works now, at the level it has been rebuilt to. */
export const ownedWorkshop = (estate: Estate, workshopId: WorkshopId): Workshop =>
  workshopAtLevel(workshopId, Math.max(1, workshopLevelOf(estate, workshopId)))

/** The day the rebuilding of this workshop ends, while it is going on. */
export const rebuildDoneDay = (estate: Estate, workshopId: WorkshopId): number | undefined =>
  estate.rebuilding?.[workshopId]

/** What the next rebuilding costs, or undefined at the top level. */
export const nextWorkshopLevel = (estate: Estate, workshopId: WorkshopId) => {
  const level = workshopLevelOf(estate, workshopId)
  if (level === 0 || level >= MAX_WORKSHOP_LEVEL) return undefined
  return { ...workshopLevel(level + 1), price: rebuildPrice(workshopId, level + 1) }
}

type UpgradeOrder = {
  estate: Estate
  player: Player
  portId: PortId
  workshopId: WorkshopId
  /** Today, to know when the builders finish. */
  day: number
}

const upgradeError = (order: UpgradeOrder): UpgradeWorkshopError | undefined => {
  const { estate, player, portId, workshopId } = order
  if (WORKSHOPS[workshopId].portId !== portId) return 'wrong-port'
  if (!ownsWorkshop(estate, workshopId)) return 'not-owned'
  if (rebuildDoneDay(estate, workshopId) !== undefined) return 'already-rebuilding'
  const next = nextWorkshopLevel(estate, workshopId)
  if (!next) return 'max-level'
  if (next.price > player.gold) return 'not-enough-gold'
  return undefined
}

/** Pays the builders; the workshop reaches its next level when they finish. */
export const upgradeWorkshop = (order: UpgradeOrder): EstateResult<UpgradeWorkshopError> => {
  const error = upgradeError(order)
  if (error) return { ok: false, error }
  const { estate, player, workshopId, day } = order
  const level = workshopLevelOf(estate, workshopId) + 1
  return {
    ok: true,
    estate: {
      ...estate,
      rebuilding: { ...estate.rebuilding, [workshopId]: day + workshopLevel(level).buildDays },
    },
    player: { ...player, gold: player.gold - rebuildPrice(workshopId, level) },
  }
}

/** Workshops whose builders are done by this day go up a level; returns which. */
export const finishRebuilding = (
  estate: Estate,
  day: number,
): { estate: Estate; finished: WorkshopId[] } => {
  const finished = WORKSHOP_IDS.filter((id) => {
    const done = estate.rebuilding?.[id]
    return done !== undefined && done <= day
  })
  if (finished.length === 0) return { estate, finished }
  const rebuilding = { ...estate.rebuilding }
  const workshopLevels = { ...estate.workshopLevels }
  for (const id of finished) {
    delete rebuilding[id]
    workshopLevels[id] = workshopLevelOf(estate, id) + 1
  }
  return { estate: { ...estate, rebuilding, workshopLevels }, finished }
}

/** The level of the player's warehouse in this port, or 0 when there is none. */
export const warehouseLevelIn = (estate: Estate, portId: PortId): number =>
  estate.warehouses[portId] ? (estate.warehouseLevels?.[portId] ?? 1) : 0

/** Units the player's warehouse in this port holds; 0 when there is none. */
export const warehouseCapacityIn = (estate: Estate, portId: PortId): number => {
  const level = warehouseLevelIn(estate, portId)
  if (level === 0) return 0
  return Math.round(warehouseLevel(level).capacity * (estate.perks?.storeFactor ?? 1))
}

export const freeWarehouseSpace = (
  warehouse: Cargo,
  capacity: number = WAREHOUSE_CAPACITY,
): number => Math.max(0, capacity - totalUnits(warehouse))

/** What it costs to buy the warehouse here, or to extend it a level; undefined at the top. */
export const nextWarehousePrice = (estate: Estate, portId: PortId): number | undefined => {
  const level = warehouseLevelIn(estate, portId)
  return level >= MAX_WAREHOUSE_LEVEL ? undefined : warehouseLevel(level + 1).price
}

/** Ducats a day all the player's warehouses cost to keep. */
export const warehouseUpkeep = (estate: Estate): number =>
  (Object.keys(estate.warehouses) as PortId[]).reduce(
    (sum, portId) => sum + warehouseLevelIn(estate, portId) * WAREHOUSE_UPKEEP_PER_LEVEL,
    0,
  )

/**
 * Pays the warehouses' keep from the purse. A captain who can't pay keeps the
 * warehouses: the watchmen grumble, and the purse is simply emptied.
 */
export const payWarehouseUpkeep = (estate: Estate, player: Player): Player => {
  const due = warehouseUpkeep(estate)
  return due === 0 ? player : { ...player, gold: Math.max(0, player.gold - due) }
}

type WarehouseOrder = { estate: Estate; player: Player; portId: PortId }

const withLevel = (estate: Estate, portId: PortId, level: number): Estate => ({
  ...estate,
  warehouses: { ...estate.warehouses, [portId]: estate.warehouses[portId] ?? emptyCargo() },
  warehouseLevels: { ...estate.warehouseLevels, [portId]: level },
})

/** Buys a first-level warehouse in this port, where the player has none yet. */
export const buyWarehouse = ({
  estate,
  player,
  portId,
}: WarehouseOrder): EstateResult<WarehouseError> => {
  if (estate.warehouses[portId]) return { ok: false, error: 'already-owned' }
  const { price } = warehouseLevel(1)
  if (price > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    estate: withLevel(estate, portId, 1),
    player: { ...player, gold: player.gold - price },
  }
}

/** Extends the player's warehouse in this port by one level. */
export const upgradeWarehouse = ({
  estate,
  player,
  portId,
}: WarehouseOrder): EstateResult<WarehouseError> => {
  const level = warehouseLevelIn(estate, portId)
  if (level === 0) return { ok: false, error: 'no-warehouse' }
  const price = nextWarehousePrice(estate, portId)
  if (price === undefined) return { ok: false, error: 'max-level' }
  if (price > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    estate: withLevel(estate, portId, level + 1),
    player: { ...player, gold: player.gold - price },
  }
}

export const workshopBar = (
  { portId, captainLevel }: Workshop,
  reputation: Reputation,
  level: number,
): WorkshopBar | undefined => {
  const stateId = PORT_STATE[portId]
  if (isHostile(reputation, stateId)) return 'not-trusted'
  if (captainLevel === undefined) return undefined
  if (level < captainLevel) return 'level-too-low'
  return isFriendly(reputation, stateId) ? undefined : 'not-friendly'
}

const buyWorkshopError = (order: BuyWorkshopOrder): BuyWorkshopError | undefined => {
  const { estate, player, portId, workshopId, reputation = {}, level = 1 } = order
  const workshop: Workshop = WORKSHOPS[workshopId]
  if (workshop.portId !== portId) return 'wrong-port'
  if (ownsWorkshop(estate, workshopId)) return 'already-owned'
  const bar = workshopBar(workshop, reputation, level)
  if (bar) return bar
  if (workshop.price > player.gold) return 'not-enough-gold'
  return undefined
}

/**
 * Buys a workshop in the port the player is in, if the country will sell it; the
 * first one there brings a warehouse.
 */
export const buyWorkshop = (order: BuyWorkshopOrder): EstateResult<BuyWorkshopError> => {
  const error = buyWorkshopError(order)
  if (error) return { ok: false, error }
  const { estate, player, portId, workshopId } = order
  return {
    ok: true,
    estate: {
      ...estate,
      workshops: [...estate.workshops, workshopId],
      warehouses: {
        ...estate.warehouses,
        [portId]: estate.warehouses[portId] ?? emptyCargo(),
      },
    },
    player: { ...player, gold: player.gold - WORKSHOPS[workshopId].price },
  }
}

const withWarehouse = (estate: Estate, portId: PortId, warehouse: Cargo): Estate => ({
  ...estate,
  warehouses: { ...estate.warehouses, [portId]: warehouse },
})

/** Unloads goods from the ship's hold into the player's warehouse in this port. */
export const storeGoods = (order: StorageOrder): EstateResult<StorageError> => {
  const { estate, player, portId, goodId, quantity } = order
  if (!isValidQuantity(quantity)) return { ok: false, error: 'invalid-quantity' }
  const warehouse = warehouseIn(estate, portId)
  if (!warehouse) return { ok: false, error: 'no-warehouse' }
  const lot = player.cargo[goodId]
  if (quantity > lot.quantity) return { ok: false, error: 'not-enough-cargo' }
  if (quantity > freeWarehouseSpace(warehouse, warehouseCapacityIn(estate, portId))) {
    return { ok: false, error: 'not-enough-warehouse-space' }
  }
  const { left, received } = transferLot(lot, warehouse[goodId], quantity)
  return {
    ok: true,
    estate: withWarehouse(estate, portId, { ...warehouse, [goodId]: received }),
    player: { ...player, cargo: { ...player.cargo, [goodId]: left } },
  }
}

/** Loads goods from the player's warehouse in this port onto the ship. */
export const takeGoods = (order: StorageOrder): EstateResult<StorageError> => {
  const { estate, player, portId, goodId, quantity } = order
  if (!isValidQuantity(quantity)) return { ok: false, error: 'invalid-quantity' }
  const warehouse = warehouseIn(estate, portId)
  if (!warehouse) return { ok: false, error: 'no-warehouse' }
  const lot = warehouse[goodId]
  if (quantity > lot.quantity) return { ok: false, error: 'not-enough-stored' }
  if (quantity > freeHoldSpace(player)) return { ok: false, error: 'not-enough-hold-space' }
  const { left, received } = transferLot(lot, player.cargo[goodId], quantity)
  return {
    ok: true,
    estate: withWarehouse(estate, portId, { ...warehouse, [goodId]: left }),
    player: { ...player, cargo: { ...player.cargo, [goodId]: received } },
  }
}

/** Fractions add up with rounding noise; anything this close to a whole unit is one. */
const ROUNDING = 1e-6

/** What this workshop has left of the units of input it has started on. */
export const openedIn = (estate: Estate, workshopId: WorkshopId): OpenedInputs =>
  estate.opened?.[workshopId] ?? {}

/** Whole output units one input is enough for, with what is left of an opened unit. */
const unitsFrom = (
  { goodId, perOutput }: WorkshopInput,
  warehouse: Cargo,
  opened: OpenedInputs,
): number =>
  Math.floor((warehouse[goodId].quantity + (opened[goodId] ?? 0)) / perOutput + ROUNDING)

/** Whole output units all the inputs together are enough for: the scarcest one decides. */
const unitsFromInputs = (workshop: Workshop, warehouse: Cargo, opened: OpenedInputs): number =>
  Math.min(...workshop.inputs.map((input) => unitsFrom(input, warehouse, opened)))

/** Whole units a day's work finishes, with the part of a unit made before. */
const fullDayOutput = ({ output, outputPerDay }: Workshop, opened: OpenedInputs): number =>
  Math.floor(outputPerDay + (opened[output] ?? 0) + ROUNDING)

/** Whole units of an input that leave the warehouse to make this much. */
const unitsUsed = ({ goodId, perOutput }: WorkshopInput, made: number, opened: OpenedInputs): number =>
  Math.max(0, Math.ceil(made * perOutput - (opened[goodId] ?? 0) - ROUNDING))

const inputsUsed = ({ inputs }: Workshop, made: number, opened: OpenedInputs): number =>
  inputs.reduce((sum, input) => sum + unitsUsed(input, made, opened), 0)

/**
 * Output units the workshop will make today from the inputs in its warehouse,
 * as far as they fit in the places the inputs leave free.
 */
export const dailyOutput = (
  workshop: Workshop,
  warehouse: Cargo,
  opened: OpenedInputs = {},
  /** Free places in the warehouse; left out, there is always room. */
  room = Infinity,
): number => {
  const most = Math.min(fullDayOutput(workshop, opened), unitsFromInputs(workshop, warehouse, opened))
  for (let made = most; made > 0; made--)
    if (made - inputsUsed(workshop, made, opened) <= room) return made
  return 0
}

/** Days the workshop keeps working on the inputs it has; a short last day counts. */
export const daysOfInputLeft = (
  workshop: Workshop,
  warehouse: Cargo,
  opened: OpenedInputs = {},
): number => Math.ceil(unitsFromInputs(workshop, warehouse, opened) / workshop.outputPerDay)

/** Inputs there is too little of for a single unit of output: what the workshop waits for. */
export const missingInputs = (
  workshop: Workshop,
  warehouse: Cargo,
  opened: OpenedInputs = {},
): GoodId[] =>
  workshop.inputs
    .filter((input) => unitsFrom(input, warehouse, opened) === 0)
    .map((input) => input.goodId)

/**
 * One day of work: inputs are used up and output appears in the same warehouse.
 * Output costs what its inputs cost, so selling it shows the real margin. Only
 * whole units leave the warehouse; the rest of an opened one waits for tomorrow.
 */
export const runWorkshop = (
  workshop: Workshop,
  warehouse: Cargo,
  opened: OpenedInputs = {},
  room = Infinity,
): { warehouse: Cargo; opened: OpenedInputs } => {
  const made = dailyOutput(workshop, warehouse, opened, room)
  if (made === 0) return { warehouse, opened }
  const next = { ...warehouse }
  const left: OpenedInputs = {}
  let cost = 0
  for (const input of workshop.inputs) {
    const { goodId, perOutput } = input
    const used = unitsUsed(input, made, opened)
    const rest = used + (opened[goodId] ?? 0) - made * perOutput
    if (rest > ROUNDING) left[goodId] = rest
    cost += warehouse[goodId].averageCost * used
    next[goodId] = removeFromLot(warehouse[goodId], used)
  }
  next[workshop.output] = addToLot(next[workshop.output], made, cost)
  const begun = opened[workshop.output] ?? 0
  const unfinished =
    made === fullDayOutput(workshop, opened) ? begun + workshop.outputPerDay - made : begun
  if (unfinished > ROUNDING) left[workshop.output] = unfinished
  return { warehouse: next, opened: left }
}

/**
 * One day's work in every workshop. `bonus` is a share of extra output a
 * skilled master gets out of the same raw stuff, as far as the warehouse holds it.
 */
export const produceDay = (
  estate: Estate,
  bonus = 0,
): { estate: Estate; made: ProductionReport } => {
  let next = estate
  const made: ProductionReport = {}
  for (const workshopId of estate.workshops) {
    const workshop = ownedWorkshop(next, workshopId)
    const warehouse = warehouseIn(next, workshop.portId)
    if (!warehouse) continue
    const opened = openedIn(next, workshopId)
    const capacity = warehouseCapacityIn(next, workshop.portId)
    const room = freeWarehouseSpace(warehouse, capacity)
    const output = dailyOutput(workshop, warehouse, opened, room)
    if (output === 0) continue
    const worked = runWorkshop(workshop, warehouse, opened, room)
    const extra = Math.min(
      Math.floor(output * bonus),
      freeWarehouseSpace(worked.warehouse, capacity),
    )
    made[workshopId] = output + extra
    const lot = worked.warehouse[workshop.output]
    const stocked =
      extra > 0
        ? { ...worked.warehouse, [workshop.output]: addToLot(lot, extra, 0) }
        : worked.warehouse
    next = withWarehouse(next, workshop.portId, stocked)
    if (Object.keys(worked.opened).length > 0 || next.opened?.[workshopId])
      next = { ...next, opened: { ...next.opened, [workshopId]: worked.opened } }
  }
  return { estate: next, made }
}

/** Adds one day's report to a running total, e.g. over a voyage. */
export const addReports = (a: ProductionReport, b: ProductionReport): ProductionReport => {
  const sum: ProductionReport = { ...a }
  for (const workshopId of WORKSHOP_IDS) {
    const units = b[workshopId]
    if (units !== undefined) sum[workshopId] = (sum[workshopId] ?? 0) + units
  }
  return sum
}

/**
 * What one full day's need of an input costs in the workshop's port. A need of
 * less than a unit a day costs that part of a unit.
 */
const dayOfInputCost = (
  { outputPerDay, portId }: Workshop,
  { goodId, perOutput }: WorkshopInput,
  stocks: PortStocks,
): number => {
  const need = outputPerDay * perOutput
  const bought = Math.max(1, Math.ceil(need - ROUNDING))
  return buyCost(goodId, stocks[goodId], bought, pricingAt(portId, goodId)) * (need / bought)
}

/**
 * Rough profit of one full working day at today's prices in the workshop's
 * port: the output sold there minus the inputs bought there, unit by unit.
 */
export const fullDayMargin = (workshop: Workshop, stocks: PortStocks): number => {
  const sold = Math.ceil(workshop.outputPerDay)
  const revenue =
    sellRevenue(
      workshop.output,
      stocks[workshop.output],
      sold,
      pricingAt(workshop.portId, workshop.output),
    ) *
    (workshop.outputPerDay / sold)
  return (
    revenue * (1 - TRADE_SPREAD) -
    workshop.inputs.reduce((sum, input) => sum + dayOfInputCost(workshop, input, stocks), 0)
  )
}

/** Days of full work that pay the workshop's price back at today's prices. */
export const paybackDays = (workshop: Workshop, stocks: PortStocks): number | undefined => {
  const margin = fullDayMargin(workshop, stocks)
  return margin > 0 ? Math.ceil(workshop.price / margin) : undefined
}
