import type { ShotKind } from '../../data/liveBattle.ts'
import { gunsOn, type Broadside, type Vessel } from '../../engine/liveBattle.ts'

/** Words and keys every battle at sea shares. */

export const secondsOf = (ship: Vessel, side: Broadside): number | undefined =>
  gunsOn(ship.cannons, side) > 0 ? ship.reload[side] : undefined

/** The old names for how the wind stands to the ship. */
export const pointName = (offWind: number): string => {
  const deg = (offWind * 180) / Math.PI
  if (deg < 40) return 'Проти вітру'
  if (deg < 70) return 'Бейдевінд'
  if (deg < 110) return 'Галфвінд'
  if (deg < 155) return 'Бакштаг'
  return 'Фордевінд'
}

/** The keys a captain at a keyboard steers and fires with. */
export const KEYS_LEFT = ['ArrowLeft', 'a', 'A', 'ф', 'Ф']
export const KEYS_RIGHT = ['ArrowRight', 'd', 'D', 'в', 'В']
export const KEYS_UP = ['ArrowUp', 'w', 'W', 'ц', 'Ц']
export const KEYS_DOWN = ['ArrowDown', 's', 'S', 'і', 'І']
export const KEYS_PORT = ['q', 'Q', 'й', 'Й']
export const KEYS_STARBOARD = ['e', 'E', 'у', 'У']

export const SHOT_NAMES = {
  round: 'Ядра',
  chain: 'Книпелі',
  grape: 'Картеч',
} as const satisfies Record<ShotKind, string>
