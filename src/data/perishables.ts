import type { GoodId } from './goods.ts'

/**
 * Cargo that does not keep. For the first `freshDays` at sea it is safe; after
 * that a share of what is left (`dailyLoss`) goes bad each day until she makes
 * port. Short European runs never reach it; a slow ocean passage does, so a
 * captain who loads grain for the Indies pays for it.
 */
export type Perishable = { freshDays: number; dailyLoss: number }

export const PERISHABLES: Partial<Record<GoodId, Perishable>> = {
  fish: { freshDays: 20, dailyLoss: 0.015 },
  grain: { freshDays: 30, dailyLoss: 0.01 },
  cocoa: { freshDays: 35, dailyLoss: 0.01 },
  wine: { freshDays: 40, dailyLoss: 0.005 },
  sugar: { freshDays: 40, dailyLoss: 0.005 },
  tobacco: { freshDays: 50, dailyLoss: 0.005 },
  coffee: { freshDays: 60, dailyLoss: 0.005 },
}
