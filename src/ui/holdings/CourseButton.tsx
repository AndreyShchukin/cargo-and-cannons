import type { PortId } from '../../data/ports.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { SEAL_BUTTON } from '../theme.ts'

type CourseButtonProps = {
  game: GameState
  portId: PortId
  onGoTo: (portId: PortId) => void
  className?: string
}

const labelOf = (game: GameState, portId: PortId): string => {
  if (dockedPort(game) === portId) return 'Зайти в порт'
  return game.voyage ? 'Плисти сюди' : 'Прокласти курс'
}

/** Leads to a port: into it when the ship lies there, else on a course to it. */
export const CourseButton = ({ game, portId, onGoTo, className = '' }: CourseButtonProps) => (
  <button
    type="button"
    className={`min-h-11 shrink-0 whitespace-nowrap ${SEAL_BUTTON} ${className}`}
    onClick={() => onGoTo(portId)}
  >
    {labelOf(game, portId)}
  </button>
)
