import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import type { SowingId } from '../../data/raceAndSowing.ts'
import {
  chooseSowing,
  goalOf,
  sowFrom,
  sowingMoves,
  type Sowing,
} from '../../engine/games/sowing.ts'
import { SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { sowingShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 900

const openerOf = (id: SowingId) => async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./sowing3d.ts')).createSowingTable(canvas, options, id)

/** What sowing from a pit would bring, worked out before the player lets go of the seeds. */
const foretold = (id: SowingId, table: Sowing, from: number) => {
  const { laps, won, stores, isAgain } = sowFrom(id, table, 'us', from)
  return { end: laps.at(-1)?.falls.at(-1), won, isAgain, gain: stores.us - table.stores.us }
}

const forecastText = ({ gain, isAgain }: { gain: number; isAgain: boolean }): string => {
  const prize = gain > 0 ? `Здобич: ${gain}.` : 'Здобичі не буде.'
  return isAgain ? `${prize} І ходитимеш ще раз.` : prize
}

/** Mangala and its kin: choose a pit, see where the last seed falls, sow. */
export const SowingPlay = ({ game, match, actions }: PlayProps<SowingId>) => {
  const { gameId, table, rival, stake, end } = match
  const [open] = useState(() => openerOf(gameId))
  const handle = useTable3D(match, open)
  const isSettled = useSettled(table, () => sowingShowMs(table.last, isCalm()))
  const canAct = isSettled && table.turn === 'us' && !end && handle.table !== undefined
  const isLesson = stake === 0
  const moves = useMemo(() => (canAct ? sowingMoves(gameId, table) : []), [canAct, gameId, table])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const advice = useMemo(
    () =>
      isLesson && canAct
        ? chooseSowing(gameId, table, { depth: 2, slip: 0 }, () => 0.5)
        : undefined,
    [isLesson, canAct, gameId, table],
  )
  const chosen = picked !== undefined && moves.includes(picked) ? picked : undefined
  const selected = chosen ?? advice
  const forecast = useMemo(
    () => (selected === undefined ? undefined : foretold(gameId, table, selected)),
    [gameId, table, selected],
  )

  useEffect(() => {
    handle.table?.show({
      game: table,
      movable: moves,
      selected,
      end: forecast?.end,
      won: forecast?.won ?? [],
    })
  }, [handle.table, table, moves, selected, forecast])

  const sow = (from: number | undefined) => {
    if (!canAct || from === undefined) return
    setPicked(undefined)
    actions.move({ gameId, move: from })
  }

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') sow(selected)
    else if ((key === 'ArrowLeft' || key === 'ArrowRight') && moves.length > 0) {
      // Sungka is sown the other way round, so its pits run from right to left.
      const by = (key === 'ArrowRight') === (gameId !== 'sungka') ? 1 : -1
      const index = selected === undefined ? (by > 0 ? -1 : moves.length) : moves.indexOf(selected)
      setPicked(moves[(index + by + moves.length) % moves.length])
    } else return
    event.preventDefault()
  }

  const isAgain = table.last?.side === table.turn
  const status = !isSettled
    ? table.last?.side === 'them'
      ? `${rival.name} сіє`
      : 'Сієш…'
    : end
      ? 'Партію зіграно'
      : table.turn === 'us'
        ? isAgain
          ? 'Ходи ще раз'
          : 'Твій хід'
        : isAgain
          ? 'Він ходить ще раз'
          : `${rival.name} рахує…`

  return (
    <MatchFrame
      game={game}
      match={match}
      actions={actions}
      isSettled={isSettled}
      resultDelay={RESULT_DELAY_MS}
      isWide
      status={status}
      score={
        <>
          До {goalOf(gameId)}: ти <b>{table.stores.us}</b> · він <b>{table.stores.them}</b>
        </>
      }
      hint={
        selected !== undefined && selected === advice
          ? 'Порада: сій із ямки в золотому колі.'
          : 'Торкайся ямок і дивись, що вони дадуть.'
      }
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 short:text-xs">
            {forecast ? forecastText(forecast) : canAct ? 'Торкни ямку, з якої сіяти.' : ''}
          </p>
          <button
            type="button"
            onClick={() => sow(selected)}
            disabled={!canAct || selected === undefined}
            className={`pointer-events-auto min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
          >
            Сіяти
          </button>
        </div>
      }
      keysHelp="Стрілки вліво й вправо обирають ямку, Enter сіє з неї."
      onEscape={() => {
        if (picked === undefined) return false
        setPicked(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const pit = handle.table?.pointAt(x, y)
          if (pit === undefined || !moves.includes(pit)) return
          if (pit === selected) sow(pit)
          else setPicked(pit)
        }}
      />
    </MatchFrame>
  )
}
