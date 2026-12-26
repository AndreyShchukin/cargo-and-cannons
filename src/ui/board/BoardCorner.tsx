import type { PortId } from '../../data/ports.ts'
import type { GameState } from '../../state/game.ts'
import { BoardHall } from './BoardHall.tsx'
import { boardAt, findAt, type BoardSpot } from './boardSpots.ts'
import { NoticeSheet } from './NoticeSheet.tsx'
import { PartyTalk } from './PartyTalk.tsx'

type BoardCornerProps = {
  game: GameState
  portId: PortId
  spot: BoardSpot | undefined
  onSpot: (spot: BoardSpot | undefined) => void
  onTakeErrand: (id: string) => void
  onSupplyErrand: (id: string) => void
  onBoardPassengers: (id: string) => void
  onBoardSettlers: () => void
}

/** The notice board and the travellers beside it, or the paper or party the player picked. */
export const BoardCorner = ({ game, portId, spot, onSpot, ...actions }: BoardCornerProps) => {
  const find = findAt(boardAt(game, portId), spot)
  if (!find) return <BoardHall game={game} portId={portId} onSpot={onSpot} />
  const leave = () => onSpot(undefined)
  const then = (act: () => void) => () => {
    act()
    leave()
  }
  if (find.kind === 'notice') {
    const { id } = find.errand
    return (
      <NoticeSheet
        game={game}
        portId={portId}
        notice={find}
        onTake={then(() => actions.onTakeErrand(id))}
        onHandIn={then(() => actions.onSupplyErrand(id))}
        onLeave={leave}
      />
    )
  }
  const call =
    find.kind === 'settlers'
      ? actions.onBoardSettlers
      : () => actions.onBoardPassengers(find.passage.id)
  return <PartyTalk game={game} portId={portId} find={find} onCall={then(call)} onLeave={leave} />
}
