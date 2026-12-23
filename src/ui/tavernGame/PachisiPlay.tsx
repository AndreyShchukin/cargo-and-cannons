import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { PACHISI_GOAL } from '../../data/raceAndSowing.ts'
import {
  choosePachisi,
  homeOf,
  isCastle,
  HOME,
  pachisiSteps,
  RING,
  worthOfThrow,
  type Pachisi,
  type PachisiMove,
} from '../../engine/games/pachisi.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { pachisiShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 900

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./pachisi3d.ts')).createPachisiTable(canvas, options)

/** What just happened, when it is not plain from the board. */
const eventText = (table: Pachisi): string => {
  const { last } = table
  if (!last) return ''
  const isOurs = last.side === 'us'
  if (last.isStuck) return `${isOurs ? 'Ти' : 'Він'}: ${worthOfThrow(table)}, ходу немає`
  if (last.isHit) return isOurs ? 'Ти збив його фішку! Кидай ще.' : 'Він збив твою фішку й кидає ще'
  if (last.move.kind === 'wait' && !isOurs) return 'Він вирішив перечекати'
  return ''
}

/** Pachisi: throw the shells, choose who runs, or wait in a castle. */
export const PachisiPlay = ({ game, match, actions }: PlayProps<'pachisi'>) => {
  const { table, rival, stake, end } = match
  const handle = useTable3D(match, openTable)
  const isSettled = useSettled(table, () => pachisiShowMs(table.last, isCalm()))
  const canAct = isSettled && table.turn === 'us' && !end && handle.table !== undefined
  const isLesson = stake === 0
  const steps = useMemo(() => (canAct ? pachisiSteps(table) : []), [canAct, table])
  const [picked, setPicked] = useState<{ on: Pachisi; man: number } | undefined>(undefined)
  const best = useMemo(
    () =>
      isLesson && canAct && table.isThrown
        ? choosePachisi(table, { slip: 0 }, () => 0.5)
        : undefined,
    [isLesson, canAct, table],
  )
  const chosen = picked?.on === table ? picked.man : undefined
  const isWaitAdvised = best?.kind === 'wait'
  const step = steps.find(({ man }) =>
    chosen !== undefined
      ? man === chosen
      : best?.kind === 'step'
        ? man === best.man
        : !isWaitAdvised && steps.length === 1,
  )

  useEffect(() => {
    handle.table?.show({
      game: table,
      movable: steps.map(({ man }) => man),
      selected: step?.man,
      target: step?.to,
    })
  }, [handle.table, table, steps, step])

  const act = (move: PachisiMove) => {
    if (!canAct) return
    setPicked(undefined)
    actions.move({ gameId: 'pachisi', move })
  }
  const run = () => step && act({ kind: 'step', man: step.man })
  const isThrowing = canAct && !table.isThrown

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') {
      if (isThrowing) act({ kind: 'throw' })
      else run()
    } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && steps.length > 0) {
      const by = key === 'ArrowRight' ? 1 : -1
      const index = step ? steps.indexOf(step) : by > 0 ? -1 : 0
      const next = steps[(index + by + steps.length) % steps.length]
      if (next) setPicked({ on: table, man: next.man })
    } else if (key === 'ArrowDown' && canAct && table.isThrown) act({ kind: 'wait' })
    else return
    event.preventDefault()
  }

  const isAgain = table.last?.isAgain === true && !table.isThrown
  const status = !isSettled
    ? table.last?.move.kind === 'throw'
      ? table.last.isStuck
        ? eventText(table)
        : 'Мушлі летять…'
      : table.last?.side === 'them'
        ? `${rival.name} ходить`
        : 'Твій хід'
    : end
      ? 'Партію зіграно'
      : table.turn === 'us'
        ? table.isThrown
          ? `Випало ${worthOfThrow(table)}`
          : isAgain
            ? 'Кидай ще раз'
            : 'Твій кидок'
        : table.isThrown
          ? `У нього ${worthOfThrow(table)}`
          : isAgain
            ? 'Він кидає ще раз'
            : `${rival.name} грає`
  const stepText = !step
    ? 'Торкни фішку, якою ходити.'
    : step.to === HOME
      ? 'Ця фішка дійде додому.'
      : step.to >= RING
        ? 'Твоя доріжка: там безпечно.'
        : isCastle(step.to)
          ? 'Фортеця: там не збивають.'
          : 'Відкрита клітинка: можуть збити.'
  const note = canAct && table.isThrown ? stepText : isSettled ? eventText(table) : ''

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
          Вдома з {PACHISI_GOAL}: ти <b>{homeOf(table, 'us')}</b> · він{' '}
          <b>{homeOf(table, 'them')}</b>
        </>
      }
      hint={
        isWaitAdvised && chosen === undefined
          ? 'Порада: перечекай, рухатися небезпечно.'
          : table.isThrown && canAct
            ? 'Порада: ходи фішкою в золотому колі.'
            : 'Порада: ставай у фортеці з хрестиком.'
      }
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 short:text-xs">{note}</p>
          <div className="pointer-events-auto grid grid-cols-2 gap-1.5">
            {canAct && table.isThrown ? (
              <>
                <button
                  type="button"
                  onClick={() => act({ kind: 'wait' })}
                  className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
                >
                  Перечекати
                </button>
                <button
                  type="button"
                  onClick={run}
                  disabled={!step}
                  className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
                >
                  Іти
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => act({ kind: 'throw' })}
                disabled={!isThrowing}
                className={`col-span-2 min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
              >
                Кинути мушлі
              </button>
            )}
          </div>
        </div>
      }
      keysHelp="Enter кидає мушлі або веде обрану фішку, стрілки вліво й вправо обирають фішку, вниз означає перечекати."
      onEscape={() => {
        if (chosen === undefined) return false
        setPicked(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const what = handle.table?.pointAt(x, y)
          if (what === 'target' || (what !== undefined && what === chosen)) run()
          else if (what !== undefined && steps.some(({ man }) => man === what))
            setPicked({ on: table, man: what })
        }}
      />
    </MatchFrame>
  )
}
