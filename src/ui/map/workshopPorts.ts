import type { PortId } from '../../data/ports.ts'
import { WORKSHOPS } from '../../data/workshops.ts'
import type { GameState } from '../../state/game.ts'

/** Ports where the player owns at least one workshop. */
export const workshopPorts = (game: GameState): PortId[] => [
  ...new Set(game.estate.workshops.map((workshopId) => WORKSHOPS[workshopId].portId)),
]
