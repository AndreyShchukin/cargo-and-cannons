import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  chooseTablut,
  TABLUT_SIZE,
  tablutCount,
  tablutMoves,
  waysOut,
} from '../../engine/games/tablut.ts'
import { otherSide, type Side } from '../../engine/games/side.ts'
import { movedCursor } from './boardCursor.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 1300

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./tablut3d.ts')).createTablutTable(canvas, options)

/** Tablut: the king runs for the edge, the besiegers shut him in. */
export const TablutPlay = ({ game, match, actions }: PlayProps<'tablut'>) => {
  const { table, rival, stake, end } = match
  const { board, king } = table
  const isOurTurn = table.turn === 'us' && !end
  const moves = useMemo(() => (isOurTurn ? tablutMoves(table) : []), [table, isOurTurn])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const [cursor, setCursor] = useState<number | undefined>(undefined)
  const handle = useTable3D(match, openTable)

  const movable = useMemo(() => [...new Set(moves.map(({ from }) => from))], [moves])
  const selected = picked !== undefined && movable.includes(picked) ? picked : undefined
  const best = useMemo(
    () =>
      stake === 0 && isOurTurn ? chooseTablut(table, { depth: 2, slip: 0 }, () => 0) : undefined,
    [stake, isOurTurn, table],
  )
  const advice = selected === undefined ? best : undefined
  const targets = useMemo(
    () => moves.filter(({ from }) => from === selected).map(({ to }) => to),
    [moves, selected],
  )

  useEffect(() => {
    handle.table?.show({
      board,
      ownerOf: (mark): Side => (mark === 'a' ? otherSide(king) : king),
      movable,
      selected: selected ?? advice?.from,
      isLifted: selected !== undefined,
      targets: advice ? [advice.to] : targets,
      cursor,
    })
  }, [handle.table, board, king, movable, selected, advice, targets, cursor])

  const choose = (square: number) => {
    if (selected !== undefined && targets.includes(square)) {
      setPicked(undefined)
      actions.move({ gameId: 'tablut', move: { from: selected, to: square } })
    } else setPicked(movable.includes(square) ? square : undefined)
  }

  const onKey = (event: KeyboardEvent) => {
    const next = movedCursor(event.key, cursor, TABLUT_SIZE)
    if (next !== undefined) setCursor(next)
    else if ((event.key === 'Enter' || event.key === ' ') && cursor !== undefined) choose(cursor)
    else return
    event.preventDefault()
  }

  const ways = end ? 0 : waysOut(board)
  const cry = ways > 1 ? 'Туйху! ' : ways === 1 ? 'Райхі! ' : ''
  const status = end
    ? 'Партію зіграно'
    : isOurTurn
      ? `${cry}${
          king === 'us'
            ? ways > 0
              ? 'Шлях відкрито'
              : 'Виводь короля до краю'
            : ways > 0
              ? 'Закрий королю шлях'
              : 'Затисни короля'
        }`
      : `${cry}${rival.name} думає…`

  return (
    <MatchFrame
      game={game}
      match={match}
      actions={actions}
      isSettled
      resultDelay={RESULT_DELAY_MS}
      isWide
      status={status}
      score={
        <>
          Охорона <b>{tablutCount(board, 'd')}</b> · нападники <b>{tablutCount(board, 'a')}</b>
        </>
      }
      hint={advice ? 'Порада: сходи фішкою в золотому колі на золоту точку.' : undefined}
      keysHelp="Стрілки ведуть по дошці, Enter обирає."
      onEscape={() => {
        if (selected === undefined) return false
        setPicked(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const square = handle.table?.pointAt(x, y)
          if (square === undefined) return
          setCursor(undefined)
          choose(square)
        }}
      />
    </MatchFrame>
  )
}
