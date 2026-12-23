import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { TRICTRAC_MEN } from '../../data/boardGames.ts'
import {
  chooseTrictrac,
  mayDouble,
  pipsOf,
  trictracSteps,
  type Trictrac,
  type TrictracMove,
} from '../../engine/games/trictrac.ts'
import { raiseBar } from '../../state/tavernGames.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { trictracShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 900

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./trictrac3d.ts')).createTrictracTable(canvas, options)

/** The dice still to be played, as they are said aloud. */
const diceText = (left: readonly number[]): string => left.join(', ')

/** What just happened, when it is not plain from the board. */
const eventText = ({ last, dice }: Trictrac): string => {
  if (!last) return ''
  const isOurs = last.side === 'us'
  if (last.isStuck && last.move.kind === 'throw' && dice)
    return `${isOurs ? 'Ти' : 'Він'}: ${diceText(dice)}, ходу немає`
  if (last.isStuck) return `${isOurs ? 'Ти' : 'Він'}: далі ходу немає`
  if (last.isHit) return isOurs ? 'Ти збив його шашку!' : 'Він збив твою шашку'
  if (last.move.kind === 'accept') return isOurs ? 'Ставку подвоєно' : 'Він прийняв подвоєння'
  return ''
}

/** Trictrac: a short race with hits, and a stake that can be doubled before a throw. */
export const TrictracPlay = ({ game, match, actions }: PlayProps<'trictrac'>) => {
  const { table, rival, stake, end } = match
  const handle = useTable3D(match, openTable)
  const isSettled = useSettled(table, () => trictracShowMs(table.last, isCalm()))
  const isOurs = isSettled && table.turn === 'us' && !end
  const canAct = isOurs && handle.table !== undefined
  const { left, isAsked } = table
  const isLesson = stake === 0
  const steps = useMemo(() => (canAct ? trictracSteps(table) : []), [canAct, table])
  const [picked, setPicked] = useState<number | undefined>(undefined)
  /** Which of the steps the arrow keys point at. */
  const [pointed, setPointed] = useState<{ on: Trictrac; index: number } | undefined>(undefined)

  const movable = useMemo(() => [...new Set(steps.map(({ from }) => from))], [steps])
  const best = useMemo(
    () =>
      isLesson && canAct
        ? chooseTrictrac(table, { slip: 0, doubt: 0 }, () => 0.5, false)
        : undefined,
    [isLesson, canAct, table],
  )
  const byKeys = pointed?.on === table ? steps[pointed.index] : undefined
  // With one man to move, or one on the bar, there is nothing to choose.
  const selected =
    picked !== undefined && movable.includes(picked)
      ? picked
      : movable.length === 1
        ? movable[0]
        : undefined
  const advised =
    best?.kind === 'step'
      ? steps.find((s) => s.from === best.from && s.die === best.die)
      : undefined
  const single = byKeys ?? (selected === undefined ? advised : undefined)
  const open = useMemo(
    () => (single ? [single] : steps.filter(({ from }) => from === selected)),
    [single, steps, selected],
  )
  const bearing = open.find(({ to }) => to === undefined)

  useEffect(() => {
    handle.table?.show({
      game: table,
      movable,
      selected: single?.from ?? selected,
      targets: open.flatMap(({ to }) => (to === undefined ? [] : [to])),
    })
  }, [handle.table, table, movable, single, selected, open])

  const act = (move: TrictracMove) => {
    if (!canAct) return
    setPicked(undefined)
    setPointed(undefined)
    actions.move({ gameId: 'trictrac', move })
  }
  const choose = (point: number) => {
    const step = open.find(({ to }) => to === point)
    if (step) act({ kind: 'step', from: step.from, die: step.die })
    else {
      setPointed(undefined)
      setPicked(movable.includes(point) ? point : undefined)
    }
  }
  const isThrowing = canAct && !isAsked && left.length === 0
  const bar = raiseBar(game, match)
  const canDouble = isThrowing && mayDouble(table) && bar === undefined

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') {
      if (isAsked) act({ kind: 'accept' })
      else if (isThrowing) act({ kind: 'throw' })
      else if (single) act({ kind: 'step', from: single.from, die: single.die })
    } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && steps.length > 0) {
      const by = key === 'ArrowRight' ? 1 : -1
      const index = pointed?.on === table ? pointed.index + by : by > 0 ? 0 : steps.length - 1
      setPointed({ on: table, index: (index + steps.length) % steps.length })
    } else if (key === 'ArrowUp' && canDouble) act({ kind: 'double' })
    else if (key === 'ArrowDown' && isAsked) act({ kind: 'yield' })
    else return
    event.preventDefault()
  }

  const status = !isSettled
    ? table.last?.move.kind === 'throw'
      ? table.last.isStuck
        ? eventText(table)
        : 'Кості котяться…'
      : table.last?.side === 'them'
        ? `${rival.name} ходить`
        : 'Твій хід'
    : end
      ? table.yielded === 'them'
        ? 'Він здався'
        : table.yielded === 'us'
          ? 'Ти здався'
          : 'Партію зіграно'
      : !isOurs
        ? isAsked
          ? 'Він думає, чи прийняти…'
          : `${rival.name} грає`
        : isAsked
          ? isLesson
            ? 'Він подвоює ставку!'
            : `Він подвоює ставку до ${2 * stake}!`
          : left.length > 0
            ? `Ходи: ${diceText(left)}`
            : 'Твій кидок'
  const raiseText = isLesson ? 'Подвоїти' : `Подвоїти до ${2 * stake}`
  const note =
    (isSettled && eventText(table)) ||
    (isThrowing && mayDouble(table) && bar
      ? bar === 'purse-empty'
        ? 'Подвоїти не вийде: у моряків стільки немає.'
        : 'На подвоєння бракує грошей.'
      : `Лишилося бігти: ти ${pipsOf(table, 'us')}, він ${pipsOf(table, 'them')}`)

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
          Зійшло з {TRICTRAC_MEN}: ти <b>{table.off.us}</b> · він <b>{table.off.them}</b>
        </>
      }
      hint={
        isAsked
          ? 'Порада: приймай, якщо не дуже відстаєш.'
          : advised
            ? 'Порада: ходи шашкою в золотому колі на золоте коло.'
            : 'Порада: подвоюй, коли бігти лишилося помітно менше.'
      }
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 short:text-xs">{note}</p>
          <div className="pointer-events-auto grid grid-cols-2 gap-1.5">
            {isOurs && isAsked ? (
              <>
                <button
                  type="button"
                  onClick={() => act({ kind: 'yield' })}
                  className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
                >
                  Віддати партію
                </button>
                <button
                  type="button"
                  onClick={() => act({ kind: 'accept' })}
                  className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
                >
                  Прийняти
                </button>
              </>
            ) : isOurs && left.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  bearing && act({ kind: 'step', from: bearing.from, die: bearing.die })
                }
                disabled={!bearing}
                className={`col-span-2 min-h-11 whitespace-nowrap ${bearing ? SEAL_BUTTON : INK_BUTTON}`}
              >
                {bearing ? 'Зняти шашку з дошки' : 'Обери шашку й куди їй іти'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => act({ kind: 'double' })}
                  disabled={!canDouble}
                  className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
                >
                  {raiseText}
                </button>
                <button
                  type="button"
                  onClick={() => act({ kind: 'throw' })}
                  disabled={!isThrowing}
                  className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
                >
                  Кинути
                </button>
              </>
            )}
          </div>
        </div>
      }
      keysHelp="Enter кидає або ходить, стрілки вліво й вправо перебирають ходи, вгору подвоює ставку, вниз віддає партію у відповідь на подвоєння."
      onEscape={() => {
        if (picked === undefined && byKeys === undefined) return false
        setPicked(undefined)
        setPointed(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const point = handle.table?.pointAt(x, y)
          if (point !== undefined) choose(point)
        }}
      />
    </MatchFrame>
  )
}
