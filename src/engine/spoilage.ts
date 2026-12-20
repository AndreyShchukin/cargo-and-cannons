import type { GoodId } from '../data/goods.ts'
import { PERISHABLES } from '../data/perishables.ts'
import { removeFromLot, type Cargo } from './trade.ts'

/** Units of each good that went bad, by good. */
export type Spoiled = Partial<Record<GoodId, number>>

/**
 * How many units of a lot go bad on a day at sea: none while the cargo is
 * still fresh, then a share of what is left, at least one unit a day.
 */
export const spoilsToday = (
  goodId: GoodId,
  quantity: number,
  daysAtSea: number,
  /** The share of the usual loss an insured captain still bears. */
  factor = 1,
): number => {
  const perish = PERISHABLES[goodId]
  if (!perish || quantity <= 0 || daysAtSea < perish.freshDays) return 0
  return Math.min(quantity, Math.max(1, Math.round(quantity * perish.dailyLoss * factor)))
}

/** One more day at sea for the hold: perishable cargo past its time loses some units. */
export const spoilCargo = (
  cargo: Cargo,
  daysAtSea: number,
  factor = 1,
): { cargo: Cargo; spoiled: Spoiled } => {
  const spoiled: Spoiled = {}
  let next = cargo
  for (const goodId of Object.keys(PERISHABLES) as GoodId[]) {
    const lot = cargo[goodId]
    if (!lot) continue
    const lost = spoilsToday(goodId, lot.quantity, daysAtSea, factor)
    if (lost === 0) continue
    spoiled[goodId] = lost
    next = { ...next, [goodId]: removeFromLot(lot, lost) }
  }
  return { cargo: next, spoiled }
}

/** Adds two tallies of spoiled cargo together. */
export const addSpoiled = (a: Spoiled, b: Spoiled): Spoiled => {
  const sum: Spoiled = { ...a }
  for (const [goodId, units] of Object.entries(b) as [GoodId, number][])
    sum[goodId] = (sum[goodId] ?? 0) + units
  return sum
}

export const hasSpoiled = (spoiled: Spoiled | undefined): spoiled is Spoiled =>
  spoiled !== undefined && Object.keys(spoiled).length > 0
