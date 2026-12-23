import { SAILOR_HIRE_PRICE } from '../../data/crew.ts'
import { formatSailors } from '../format.ts'

/** Ducats for signing on this many, exactly as the engine charges a captain with a recruiter's skill. */
export const musterCost = (count: number, price: number): number =>
  count * SAILOR_HIRE_PRICE - Math.floor((SAILOR_HIRE_PRICE - price) * count)

export type Muster = {
  /** Sailors aboard now, and the least and most the ship takes. */
  aboard: number
  min: number
  max: number
  /** Still looking for a berth in this tavern today. */
  willing: number
  /** Most that can be signed on now. */
  hirable: number
  /** Chosen: above nought to hire, below to put ashore. */
  chosen: number
}

/** What the player starts from: the hands the ship cannot sail without, otherwise nobody. */
export const startingChoice = ({
  aboard,
  min,
  hirable,
}: Pick<Muster, 'aboard' | 'min' | 'hirable'>): number =>
  Math.max(0, Math.min(hirable, min - aboard))

/** What the boatswain says about it. */
export const boatswainLine = (muster: Muster): string => {
  const { aboard, min, max, willing, hirable, chosen } = muster
  const after = aboard + chosen
  if (chosen < 0)
    return after < min
      ? `Лишиться ${formatSailors(after)}. Замало, капітане: корабель не вийде з порту.`
      : `Списати на берег ${formatSailors(-chosen)}? Завдатку вони не повернуть.`
  if (after < min)
    return hirable === 0
      ? `Треба щонайменше ${min}, а взяти зараз нікого.`
      : `Мало, капітане. Менш як із ${min} корабель не вийде з порту.`
  if (chosen > 0)
    return after === max
      ? `Беремо ${chosen}, і місць більше немає.`
      : `Беремо ${chosen}. Місця лишиться ще на ${max - after}.`
  if (aboard >= max) return 'Усі місця зайняті, капітане. Більше брати нікуди.'
  if (willing === 0) return 'Сьогодні більше ніхто не шукає корабель. Спробуємо завтра.'
  if (hirable === 0) return 'Люди є, капітане, а от грошей на завдаток немає.'
  return `Охочих сьогодні ${willing}. Скільки беремо, капітане?`
}
