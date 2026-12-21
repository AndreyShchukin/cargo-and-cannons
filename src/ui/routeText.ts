import { GOODS, type GoodId } from '../data/goods.ts'
import type { RouteStop } from '../engine/convoys.ts'

/** Price a captain may pay by default: a fifth under the usual price, so he buys only cheap. */
export const defaultMaxPrice = (goodId: GoodId): number =>
  Math.round(GOODS[goodId].basePrice * 0.8)

/** Two ports in a row (the last one wrapping round to the first) may not be the same. */
export const repeatsNeighbour = (stops: readonly RouteStop[]): boolean =>
  stops.length > 1 &&
  stops.some((stop, i) => stop.port === stops[(i + 1) % stops.length]?.port)

const lower = (goodId: GoodId): string => GOODS[goodId].name.toLowerCase()

/** «купить вино до 45, здасть на склад сукно», or that he only sells there. */
export const stopDuties = (stop: RouteStop): string => {
  const parts = [
    stop.unload ? `здасть на склад ${lower(stop.unload)}` : '',
    stop.load ? `візьме зі складу ${lower(stop.load)}` : '',
    (stop.buys ?? [])
      .map(({ good, maxPrice }) => `${lower(good)} не дорожче ${maxPrice}`)
      .join(', ')
      .replace(/^./, (first) => `купить ${first}`),
  ].filter(Boolean)
  return parts.length > 0
    ? `продасть, що вигідно, і ${parts.join(', ')}`
    : 'лише продасть, що вигідно'
}
