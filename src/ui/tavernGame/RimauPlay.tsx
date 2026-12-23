import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { RIMAU_FEWEST, RIMAU_HUNGER } from '../../data/tigersCardsAndBeans.ts'
import {
  chooseRimau,
  menInDanger,
  RIMAU_POINTS,
  rimauMen,
  rimauMoves,
  rimauPlace,
  type RimauMove,
} from '../../engine/games/rimau.ts'
import { otherSide, type Side } from '../../engine/games/side.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 1300

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./rimau3d.ts')).createRimauTable(canvas, options)

const POINTS = Array.from({ length: RIMAU_POINTS }, (_, point) => point)

/** The nearest point that way, straight ahead rather than aside. */
const movedAlong = (key: string, cursor: number | undefined): number | undefined => {
  const way = (
    { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as const
  )[key as 'ArrowUp']
  if (!way) return undefined
  if (cursor === undefined) return 12
  const here = rimauPlace(cursor)
  const costOf = (point: number): number => {
    const { col, row } = rimauPlace(point)
    const ahead = (col - here.col) * way[0] + (row - here.row) * way[1]
    const aside = Math.abs((col - here.col) * way[1]) + Math.abs((row - here.row) * way[0])
    return ahead <= 0 ? Infinity : ahead + 3 * aside
  }
  return POINTS.reduce((best, point) => (costOf(point) < costOf(best) ? point : best), cursor)
}

/** The point a move ends at. */
const goalOf = (move: RimauMove): number => (move.kind === 'take' ? move.at : move.to)

/** Rimau: two tigers leap over lone men, the men close round them in pairs. */
export const RimauPlay = ({ game, match, actions }: PlayProps<'rimau'>) => {
  const { table, rival, stake, end } = match
  const { board, hand, isTaking, tigers, hungry } = table
  const isOurTurn = table.turn === 'us' && !end
  const areWeTigers = tigers === 'us'
  const isLesson = stake === 0
  const moves = useMemo(() => (isOurTurn ? rimauMoves(table) : []), [table, isOurTurn])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const [cursor, setCursor] = useState<number | undefined>(undefined)
  const handle = useTable3D(match, openTable)

  const movable = useMemo(
    () => [...new Set(moves.flatMap((move) => (move.kind === 'step' ? [move.from] : [])))],
    [moves],
  )
  const selected = picked !== undefined && movable.includes(picked) ? picked : undefined
  const best = useMemo(
    () => (isLesson && isOurTurn ? chooseRimau(table, { depth: 2, slip: 0 }, () => 0) : undefined),
    [isLesson, isOurTurn, table],
  )
  const advice = selected === undefined ? best : undefined
  /** Points that may be tapped to make a move at once. */
  const targets = useMemo(
    () => moves.filter((move) => move.kind !== 'step' || move.from === selected).map(goalOf),
    [moves, selected],
  )
  const endangered = useMemo(
    () => (areWeTigers || end ? [] : menInDanger(board)),
    [areWeTigers, end, board],
  )

  useEffect(() => {
    // While men are laid out every empty point is open; only the advice is worth a mark.
    const isPlacing = !areWeTigers && hand > 0
    handle.table?.show({
      board,
      ownerOf: (mark): Side => (mark === 't' ? tigers : otherSide(tigers)),
      waiting: { m: hand },
      movable,
      selected: selected ?? (advice?.kind === 'step' ? advice.from : undefined),
      isLifted: selected !== undefined,
      targets: advice ? [goalOf(advice)] : isPlacing ? [] : targets,
      endangered: isLesson && isOurTurn ? endangered : [],
      cursor,
    })
  }, [
    handle.table,
    board,
    hand,
    tigers,
    areWeTigers,
    movable,
    selected,
    advice,
    targets,
    endangered,
    isLesson,
    isOurTurn,
    cursor,
  ])

  const choose = (point: number) => {
    const move = moves.find(
      (each) => goalOf(each) === point && (each.kind !== 'step' || each.from === selected),
    )
    if (move) {
      setPicked(undefined)
      actions.move({ gameId: 'rimau', move })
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
      ? `${rival.name} думає…`
      : isTaking
        ? 'Зніми одну людину'
        : areWeTigers
          ? 'Твій хід тигром'
          : hand > 0
            ? `Постав людину, ще ${hand}`
            : 'Оточуй тигрів'
  const danger = endangered.length > 0 ? ` Під ударом: ${endangered.length}.` : ''
  const hint = !advice
    ? undefined
    : advice.kind === 'take'
      ? 'Порада: зніми людину в золотому колі.'
      : advice.kind === 'place'
        ? `Порада: постав на золоту точку.${danger}`
        : `Порада: сходи з золотого кола на золоту точку.${danger}`
  const hungerLeft = Math.ceil((RIMAU_HUNGER - hungry) / 2)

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
          Людей <b>{rimauMen(table)}</b>, межа {RIMAU_FEWEST}
          {hand === 0 && hungry > 0 && !end && (
            <>
              {' '}
              · голод: <b>{hungerLeft}</b>
            </>
          )}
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
