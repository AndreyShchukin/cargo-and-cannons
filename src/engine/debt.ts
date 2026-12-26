import { AUCTION_SHARE, LOAN_SHARE } from '../data/bank.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { CANNON_BUYBACK_SHARE, CANNON_PRICE, SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { WORKSHOPS, type WorkshopId } from '../data/workshops.ts'
import { defaultedLoans, depositsOf, homeSavings, lockedIn, loanDue, owedOn, type Bank } from './bank.ts'
import type { Estate } from './production.ts'
import { createShip, tradeInValue, type OwnedShip } from './shipyard.ts'
import { removeFromLot, type Cargo, type Player } from './trade.ts'

/** Everything the bank can lay hands on, and what it lends against. */
export type Holdings = { bank: Bank; player: Player; estate: Estate; ship: OwnedShip }

/** Where seized goods lay: a port's warehouse, or the ship's own hold. */
export type GoodsPlace = PortId | 'hold'

export type SeizedGoods = { from: GoodsPlace; goodId: GoodId; quantity: number }

/** What the bank's men took for an unpaid loan, step by step. */
export type Seizure = {
  /** The overdue loans they came for. */
  debt: number
  deposit: number
  /** Deposit contracts broken and taken, as they were put in. */
  contracts: number
  purse: number
  goods: readonly SeizedGoods[]
  workshops: readonly WorkshopId[]
  /** The ship sold at auction, and what came back to the player once the debt was paid. */
  ship?: { type: ShipTypeId; change: number }
  /** Debt the bank had to write off when even the ship did not cover it. */
  forgiven: number
}

const unitWorth = (goodId: GoodId): number => GOODS[goodId].basePrice * AUCTION_SHARE

const cargoWorth = (cargo: Cargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + cargo[goodId].quantity * unitWorth(goodId), 0)

const shipWorth = (ship: OwnedShip): number =>
  tradeInValue(ship) + ship.cannons * CANNON_PRICE * CANNON_BUYBACK_SHARE

const workshopWorth = (workshopId: WorkshopId): number =>
  WORKSHOPS[workshopId].price * AUCTION_SHARE

/** What the player owns besides the purse, as the bank values it. */
export const assetsWorth = ({ bank, estate, ship, player }: Holdings): number =>
  bank.deposit +
  homeSavings(bank) +
  lockedIn(bank) +
  shipWorth(ship) +
  estate.workshops.reduce((sum, id) => sum + workshopWorth(id), 0) +
  Object.values(estate.warehouses).reduce(
    (sum, cargo) => sum + (cargo ? cargoWorth(cargo) : 0),
    0,
  ) +
  cargoWorth(player.cargo)

/** The most the banks will lend: half of what the player owns, less every loan already open. */
export const loanLimit = (holdings: Holdings, share = LOAN_SHARE): number =>
  Math.max(0, Math.floor(assetsWorth(holdings) * share) - loanDue(holdings.bank))

/**
 * The bank collects the long overdue loans in the order the player was told:
 * money in safekeeping and in the island's bank, deposit contracts broken without interest, the purse, goods in the warehouses and the hold, the
 * workshops, and last the ship, sold at auction for an old hoy.
 */
export const collectDebt = (
  holdings: Holdings,
  day: number,
): { holdings: Holdings; seizure: Seizure } => {
  const overdue = defaultedLoans(holdings.bank, day)
  const debt = overdue.reduce((sum, loan) => sum + owedOn(loan), 0)
  let due = debt
  let change = 0
  const pay = (value: number) => {
    const paid = Math.min(due, value)
    due -= paid
    change += value - paid
  }

  const deposit = Math.min(due, Math.floor(holdings.bank.deposit))
  due -= deposit
  // The island's bank honours its captain's debts like any other.
  const home = Math.min(due, homeSavings(holdings.bank))
  due -= home
  const broken = new Set<number>()
  let contracts = 0
  for (const contract of depositsOf(holdings.bank)) {
    if (due <= 0) break
    broken.add(contract.id)
    contracts += contract.principal
    pay(contract.principal)
  }
  const purse = Math.min(due, Math.floor(holdings.player.gold))
  due -= purse

  const goods: SeizedGoods[] = []
  const seizeFrom = (from: GoodsPlace, cargo: Cargo): Cargo => {
    let left = cargo
    for (const goodId of GOOD_IDS) {
      if (due <= 0) break
      const lot = left[goodId]
      if (lot.quantity <= 0) continue
      const quantity = Math.min(lot.quantity, Math.ceil(due / unitWorth(goodId)))
      pay(quantity * unitWorth(goodId))
      goods.push({ from, goodId, quantity })
      left = { ...left, [goodId]: removeFromLot(lot, quantity) }
    }
    return left
  }
  const warehouses: Estate['warehouses'] = {}
  for (const [portId, cargo] of Object.entries(holdings.estate.warehouses) as [PortId, Cargo][])
    warehouses[portId] = seizeFrom(portId, cargo)
  const cargo = seizeFrom('hold', holdings.player.cargo)

  const workshops: WorkshopId[] = []
  for (const workshopId of holdings.estate.workshops) {
    if (due <= 0) break
    pay(workshopWorth(workshopId))
    workshops.push(workshopId)
  }

  let ship = holdings.ship
  let holdCapacity = holdings.player.holdCapacity
  let sold: Seizure['ship'] | undefined
  if (due > 0) {
    const before = change
    pay(shipWorth(ship))
    sold = { type: ship.type, change: Math.round(change - before) }
    ship = createShip()
    holdCapacity = SHIP_TYPES[ship.type].hold
  }
  const forgiven = Math.max(0, Math.round(due))
  const settled = new Set(overdue.map((loan) => loan.id))
  const bank: Bank = {
    ...holdings.bank,
    contracts: holdings.bank.contracts.filter(
      (contract) => !settled.has(contract.id) && !broken.has(contract.id),
    ),
  }

  return {
    holdings: {
      bank: {
        ...bank,
        deposit: holdings.bank.deposit - deposit,
        ...(bank.home !== undefined && { home: bank.home - home }),
      },
      player: {
        ...holdings.player,
        gold: holdings.player.gold - purse + Math.round(change),
        holdCapacity,
        cargo,
      },
      estate: {
        ...holdings.estate,
        workshops: holdings.estate.workshops.filter((id) => !workshops.includes(id)),
        warehouses,
      },
      ship,
    },
    seizure: {
      debt,
      deposit: deposit + home,
      contracts,
      purse,
      goods,
      workshops,
      forgiven,
      ...(sold && { ship: sold }),
    },
  }
}
