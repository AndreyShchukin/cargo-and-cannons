import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { chooseMove, countOf, movesIn } from '../../engine/games/alquerque.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 1300

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./alquerque3d.ts')).createAlquerqueTable(canvas, options)

export const AlquerquePlay = ({ game, match, actions }: PlayProps<'alquerque'>) => {
  const { table, rival, stake, end } = match
  const isLesson = stake === 0
  const isOurTurn = table.turn === 'us' && !end
  const moves = useMemo(() => (isOurTurn ? movesIn(table) : []), [table, isOurTurn])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const [cursor, setCursor] = useState<number | undefined>(undefined)
  const handle = useTable3D(match, openTable)

  // The man in the middle of a run of jumps is chosen for the player.
  const wanted = table.jumping ?? picked
  const selected = moves.some(({ from }) => from === wanted) ? wanted : undefined
  const best = useMemo(
    () => (isLesson && isOurTurn ? chooseMove(table, { depth: 3, slip: 0 }, () => 0) : undefined),
    [isLesson, isOurTurn, table],
  )
  const advice = selected === undefined ? best : undefined
  const targets = useMemo(
    () => moves.filter(({ from }) => from === selected).map(({ to }) => to),
    [moves, selected],
  )

  useEffect(() => {
    handle.table?.show({
      board: table.board,
      movable: moves.map(({ from }) => from),
      selected: selected ?? advice?.from,
      isLifted: selected !== undefined,
      targets: advice ? [advice.to] : targets,
      cursor,
    })
  }, [handle.table, table.board, moves, selected, advice, targets, cursor])

  const choose = (point: number) => {
    if (selected !== undefined && targets.includes(point)) {
      setPicked(undefined)
      actions.play(selected, point)
    } else setPicked(moves.some(({ from }) => from === point) ? point : undefined)
  }

  const onKey = (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key]
    if (step) {
      event.preventDefault()
      setCursor((now) => (now === undefined ? 22 : stepped(now, step)))
    } else if ((event.key === 'Enter' || event.key === ' ') && cursor !== undefined) {
      event.preventDefault()
      choose(cursor)
    }
  }

  const status = end
    ? 'Партію зіграно'
    : !isOurTurn
      ? `${rival.name} думає…`
      : table.jumping !== undefined
        ? 'Бий далі тією ж фішкою'
        : moves[0]?.over !== undefined
          ? 'Твій хід: треба бити'
          : 'Твій хід'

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
          Фішки: ти <b>{countOf(table.board, 'us')}</b> · він <b>{countOf(table.board, 'them')}</b>
        </>
      }
      hint={advice ? 'Порада: сходи фішкою в золотому колі на золоту точку.' : undefined}
      keysHelp="Стрілки ведуть по дошці, Enter обирає."
      onEscape={() => {
        if (selected === undefined || table.jumping !== undefined) return false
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

type Step = { rows: number; cols: number }

const ARROW_STEPS: Partial<Record<string, Step>> = {
  ArrowUp: { rows: -1, cols: 0 },
  ArrowDown: { rows: 1, cols: 0 },
  ArrowLeft: { rows: 0, cols: -1 },
  ArrowRight: { rows: 0, cols: 1 },
}

const stepped = (point: number, { rows, cols }: Step): number => {
  const within = (value: number) => Math.max(0, Math.min(4, value))
  return within(Math.floor(point / 5) + rows) * 5 + within((point % 5) + cols)
}
