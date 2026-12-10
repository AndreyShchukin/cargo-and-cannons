import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  MAX_WAREHOUSE_LEVEL,
  WAREHOUSE_CAPACITY,
  WAREHOUSE_UPKEEP_PER_LEVEL,
  WORKSHOP_IDS,
  warehouseLevel,
  WORKSHOPS,
  type Workshop,
  type WorkshopId,
} from '../data/workshops.ts'
import { buyCost, sellRevenue, type PortStocks } from './market.ts'
import {
  TRADE_SPREAD,
  addToLot,
  emptyCargo,
  freeHoldSpace,
  isValidQuantity,
  removeFromLot,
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
}

export type WarehouseError = 'already-owned' | 'no-warehouse' | 'max-level' | 'not-enough-gold'

export type BuyWorkshopError = 'wrong-port' | 'already-owned' | 'not-enough-gold'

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

/** The level of the player's warehouse in this port, or 0 when there is none. */
export const warehouseLevelIn = (estate: Estate, portId: PortId): number =>
  estate.warehouses[portId] ? (estate.warehouseLevels?.[portId] ?? 1) : 0

/** Units the player's warehouse in this port holds; 0 when there is none. */
export const warehouseCapacityIn = (estate: Estate, portId: PortId): number => {
  const level = warehouseLevelIn(estate, portId)
  return level === 0 ? 0 : warehouseLevel(level).capacity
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

const buyWorkshopError = (order: BuyWorkshopOrder): BuyWorkshopError | undefined => {
  const { estate, player, portId, workshopId } = order
  const workshop: Workshop = WORKSHOPS[workshopId]
  if (workshop.portId !== portId) return 'wrong-port'
  if (ownsWorkshop(estate, workshopId)) return 'already-owned'
  if (workshop.price > player.gold) return 'not-enough-gold'
  return undefined
}

/** Buys a workshop in the port the player is in; the first one there brings a warehouse. */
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
  const stored = addToLot(warehouse[goodId], quantity, lot.averageCost * quantity)
  return {
    ok: true,
    estate: withWarehouse(estate, portId, { ...warehouse, [goodId]: stored }),
    player: { ...player, cargo: { ...player.cargo, [goodId]: removeFromLot(lot, quantity) } },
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
  const loaded = addToLot(player.cargo[goodId], quantity, lot.averageCost * quantity)
  return {
    ok: true,
    estate: withWarehouse(estate, portId, { ...warehouse, [goodId]: removeFromLot(lot, quantity) }),
    player: { ...player, cargo: { ...player.cargo, [goodId]: loaded } },
  }
}

/** Output units the workshop will make today from the input in its warehouse. */
export const dailyOutput = (workshop: Workshop, warehouse: Cargo): number =>
  Math.min(
    workshop.outputPerDay,
    Math.floor(warehouse[workshop.input].quantity / workshop.inputPerOutput),
  )

/** Days the workshop keeps working on the input it has; a short last day counts. */
export const daysOfInputLeft = (workshop: Workshop, warehouse: Cargo): number =>
  Math.ceil(
    Math.floor(warehouse[workshop.input].quantity / workshop.inputPerOutput) /
      workshop.outputPerDay,
  )

/**
 * One day of work: input is used up and output appears in the same warehouse.
 * Output costs what its input cost, so selling it shows the real margin.
 */
export const runWorkshop = (workshop: Workshop, warehouse: Cargo): Cargo => {
  const made = dailyOutput(workshop, warehouse)
  if (made === 0) return warehouse
  const input = warehouse[workshop.input]
  const used = made * workshop.inputPerOutput
  return {
    ...warehouse,
    [workshop.input]: removeFromLot(input, used),
    [workshop.output]: addToLot(warehouse[workshop.output], made, input.averageCost * used),
  }
}

/** One day passes for every workshop the player owns. */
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
    const workshop: Workshop = WORKSHOPS[workshopId]
    const warehouse = warehouseIn(next, workshop.portId)
    if (!warehouse) continue
    const output = dailyOutput(workshop, warehouse)
    if (output === 0) continue
    const worked = runWorkshop(workshop, warehouse)
    const extra = Math.min(Math.floor(output * bonus), freeWarehouseSpace(worked))
    made[workshopId] = output + extra
    const lot = worked[workshop.output]
    const stocked = extra > 0 ? { ...worked, [workshop.output]: addToLot(lot, extra, 0) } : worked
    next = withWarehouse(next, workshop.portId, stocked)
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
 * Rough profit of one full working day at today's prices in the workshop's
 * port: the output sold there minus the input bought there, unit by unit.
 */
export const fullDayMargin = (workshop: Workshop, stocks: PortStocks): number => {
  const input = workshop.outputPerDay * workshop.inputPerOutput
  const revenue = sellRevenue(workshop.output, stocks[workshop.output], workshop.outputPerDay)
  return revenue * (1 - TRADE_SPREAD) - buyCost(workshop.input, stocks[workshop.input], input)
}

/** Days of full work that pay the workshop's price back at today's prices. */
export const paybackDays = (workshop: Workshop, stocks: PortStocks): number | undefined => {
  const margin = fullDayMargin(workshop, stocks)
  return margin > 0 ? Math.ceil(workshop.price / margin) : undefined
}
