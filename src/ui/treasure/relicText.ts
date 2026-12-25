import { PORTS } from '../../data/ports.ts'
import type { RelicId } from '../../data/relics.ts'
import { bestRelicPort } from '../../engine/relics.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'

/** Only the ports the captain has called at: how the others pay is for him to find out. */
export const bestPortLine = (game: GameState, id: RelicId): string => {
  const best = bestRelicPort(id, game.career.ports ?? [])
  if (!best) return ''
  return best.portId === dockedPort(game)
    ? 'З відомих тобі портів тут платять найбільше.'
    : `Найдорожче з відомих портів: ${PORTS[best.portId].name}, ${formatDucats(best.price)}.`
}
