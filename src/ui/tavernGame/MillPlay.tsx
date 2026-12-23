import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  canFly,
  chooseMill,
  menOn,
  MILL_POINTS,
  millMoves,
  millPlace,
  type MillMove,
} from '../../engine/games/mill.ts'
import type { Side } from '../../engine/games/side.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 1300

const ownerOf = (mark: string): Side => (mark === 'u' ? 'us' : 'them')

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./mill3d.ts')).createMillTable(canvas, options)

const POINTS = Array.from({ length: MILL_POINTS }, (_, point) => point)

/** The nearest point that way, straight ahead rather than aside. */
const movedAlong = (key: string, cursor: number | undefined): number | undefined => {
  const way = (
    { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as const
  )[key as 'ArrowUp']
  if (!way) return undefined
  if (cursor === undefined) return 5
  const here = millPlace(cursor)
  const costOf = (point: number): number => {
    const { col, row } = millPlace(point)
    const ahead = (col - here.col) * way[0] + (row - here.row) * way[1]
    const aside = Math.abs((col - here.col) * way[1]) + Math.abs((row - here.row) * way[0])
    return ahead <= 0 ? Infinity : ahead + 3 * aside
  }
  return POINTS.reduce((best, point) => (costOf(point) < costOf(best) ? point : best), cursor)
}

/** The point a move ends at. */
const goalOf = (move: MillMove): number => (move.kind === 'take' ? move.at : move.to)

/** The mill: lay men out, close three in a row, take one of his. */
export const MillPlay = ({ game, match, actions }: PlayProps<'mill'>) => {
  const { table, rival, stake, end } = match
  const { board, hands, isTaking } = table
  const isOurTurn = table.turn === 'us' && !end
  const moves = useMemo(() => (isOurTurn ? millMoves(table) : []), [table, isOurTurn])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const [cursor, setCursor] = useState<number | undefined>(undefined)
  const handle = useTable3D(match, openTable)

  const movable = useMemo(
    () => [...new Set(moves.flatMap((move) => (move.kind === 'step' ? [move.from] : [])))],
    [moves],
  )
  const selected = picked !== undefined && movable.includes(picked) ? picked : undefined
  const best = useMemo(
    () =>
      stake === 0 && isOurTurn ? chooseMill(table, { depth: 2, slip: 0 }, () => 0) : undefined,
    [stake, isOurTurn, table],
  )
  const advice = selected === undefined ? best : undefined
  /** Points that may be tapped to make a move at once. */
  const targets = useMemo(
    () => moves.filter((move) => move.kind !== 'step' || move.from === selected).map(goalOf),
    [moves, selected],
  )

  useEffect(() => {
    // While men are laid out every empty point is open; only the advice is worth a mark.
    const isLaying = !isTaking && isOurTurn && hands.us > 0
    handle.table?.show({
      board,
      ownerOf,
      waiting: { u: hands.us, t: hands.them },
      movable,
      selected: selected ?? (advice?.kind === 'step' ? advice.from : undefined),
      isLifted: selected !== undefined,
      targets: advice ? [goalOf(advice)] : isLaying ? [] : targets,
      cursor,
    })
  }, [handle.table, board, hands, isTaking, isOurTurn, movable, selected, advice, targets, cursor])

  const choose = (point: number) => {
    const move = moves.find(
      (each) => goalOf(each) === point && (each.kind !== 'step' || each.from === selected),
    )
    if (move) {
      setPicked(undefined)
      actions.move({ gameId: 'mill', move })
    } else setPicked(movable.includes(point) ? point : undefined)
  }

  const onKey = (event: KeyboardEvent) => {
    const next = movedAlong(event.key, cursor)
    if (next !== undefined) setCursor(next)
    else if ((event.key === 'Enter' || event.key === ' ') && cursor !== undefined) choose(cursor)
    else return
    event.preventDefault()
  }

  const status = end
    ? 'Партію зіграно'
    : !isOurTurn
      ? isTaking
        ? `${rival.name} замкнув млинок`
        : `${rival.name} думає…`
      : isTaking
        ? 'Млинок! Зніми чужу фішку'
        : hands.us > 0
          ? `Постав фішку, ще ${hands.us}`
          : canFly(table, 'us')
            ? 'Твої фішки літають'
            : 'Твій хід'

  const hint = !advice
    ? undefined
    : advice.kind === 'take'
      ? 'Порада: зніми фішку в золотому колі.'
      : advice.kind === 'place'
        ? 'Порада: постав фішку на золоту точку.'
        : 'Порада: сходи фішкою в золотому колі на золоту точку.'

  return (
    <MatchFrame
      game={game}
      match={match}
      actions={actions}
      isSettled
      resultDelay={RESULT_DELAY_MS}
      status={status}
      score={
        <>
          Фішки: ти <b>{menOn(board, 'us') + hands.us}</b> · він{' '}
          <b>{menOn(board, 'them') + hands.them}</b>
        </>
      }
      hint={hint}
      keysHelp="Стрілки ведуть по точках, Enter ставить, обирає або знімає фішку."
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
          const point = handle.table?.pointAt(x, y)
          if (point === undefined) return
          setCursor(undefined)
          choose(point)
        }}
      />
    </MatchFrame>
  )
}
