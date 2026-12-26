import { formatAmount } from '../format.ts'
import type { LotKind } from './marketRules.ts'

/** Each lot in words, for those who hear the scene instead of seeing it. */
export const LOT_NAMES: Record<LotKind, (size: number) => string> = {
  piece: () => 'одну штуку',
  crate: () => 'ящик, десять штук',
  cart: () => 'віз, сто штук',
  all: (size: number) => `усе, ${formatAmount(size)} од.`,
}
