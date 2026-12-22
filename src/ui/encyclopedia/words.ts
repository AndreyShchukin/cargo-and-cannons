import { formatPrice } from '../format.ts'

/** «5%», «0,3%»: a share as the articles write it. */
export const share = (value: number): string => `${formatPrice(Math.round(value * 1000) / 10)}%`

/** «5–15%» */
export const shareRange = ({ min, max }: { min: number; max: number }): string =>
  `${formatPrice(min * 100)}–${share(max)}`
