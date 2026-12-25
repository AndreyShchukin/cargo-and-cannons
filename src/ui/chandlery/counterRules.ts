/**
 * How goods lie on the chandler's counter. The counter never shows more than
 * the ship's store room still takes, so an empty counter means a full store.
 */

/** Pieces in a closed crate. */
export const CRATE_SIZE = 10

/** Crates that stand on the shelf at once; the rest wait behind the counter. */
export const CRATE_PLACES = 4

export type Laid = { crates: number; pieces: number }

/**
 * Splits the room left into closed crates and one open one. As long as
 * anything fits, some of it can be bought by the piece: when the last loose
 * piece goes, the next crate is opened.
 */
export const layOut = (room: number): Laid => {
  if (room <= 0) return { crates: 0, pieces: 0 }
  const pieces = room % CRATE_SIZE || CRATE_SIZE
  return { crates: (room - pieces) / CRATE_SIZE, pieces }
}

/** The places that hold something: those not bought from yet, the first ones first. */
export const standingAt = (count: number, places: number, bought: readonly number[]): number[] =>
  Array.from({ length: places }, (_, place) => place)
    .filter((place) => !bought.includes(place))
    .slice(0, count)

/** Marks a place as bought from; when that was the last one standing, the counter is laid anew. */
export const takeFrom = (
  place: number,
  count: number,
  places: number,
  bought: readonly number[],
): number[] =>
  standingAt(count, places, bought).some((standing) => standing !== place) ? [...bought, place] : []

export type Sale = { kind: 'provisions' | 'medicine' | 'charges'; quantity: number }

const SOLD = {
  provisions: { crate: 'Десять бочок уже котять на борт.', piece: 'Бочка твоя.' },
  medicine: { crate: 'Десять скриньок ліків, лікар зрадіє.', piece: 'Скринька ліків твоя.' },
  charges: { crate: 'Десять зарядів. Тримай подалі від вогню.', piece: 'Один заряд, сухий і цілий.' },
} as const satisfies Record<Sale['kind'], { crate: string; piece: string }>

type Moment = {
  sale: Sale | undefined
  isStoreFull: boolean
  isBroke: boolean
  isHungry: boolean
}

/** What the chandler says: the state of the store first, then the last sale, then how to buy. */
export const chandlerLine = ({ sale, isStoreFull, isBroke, isHungry }: Moment): string => {
  if (isStoreFull) return 'Комора повна, більше не втиснемо. Попутного вітру!'
  if (isBroke) return 'Без монети не торгую, капітане. Повертайся з грошима.'
  if (sale) return SOLD[sale.kind][sale.quantity === CRATE_SIZE ? 'crate' : 'piece']
  if (isHungry) return 'Їжі в тебе обмаль. Візьми хоч ящик провізії.'
  return 'Торкнись ящика, там одразу десять. Або бери поштучно.'
}
