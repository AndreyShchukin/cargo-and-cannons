import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { PATOLLI_MEN } from '../../data/tigersCardsAndBeans.ts'
import {
  choosePatolli,
  isArmEnd,
  isMiddle,
  isToll,
  PATOLLI_HOME,
  patolliHome,
  patolliSteps,
  patolliWorth,
  type Patolli,
  type PatolliMove,
  type PatolliStep,
} from '../../engine/games/patolli.ts'
import { SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { patolliShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 900

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./patolli3d.ts')).createPatolliTable(canvas, options)

/** What just happened, when it is not plain from the mat. */
const eventText = ({ last }: Patolli): string => {
  if (!last) return ''
  const isOurs = last.side === 'us'
  const has = (event: (typeof last.events)[number]) => last.events.includes(event)
  if (has('offering')) return isOurs ? 'Порожньо: твій біб богові' : 'Порожньо: його біб богові'
  if (has('stuck')) return isOurs ? 'Тобі нікуди ходити' : 'Йому нікуди ходити'
  if (has('hit')) return isOurs ? 'Ти збив його фішку: +1 біб' : 'Він збив твою фішку: −1 біб'
  if (has('home')) return isOurs ? 'Фішка обійшла хрест: +1 біб' : 'Його фішка обійшла: −1 біб'
  if (has('toll')) return isOurs ? 'Трикутники: −1 біб' : 'Він став на трикутники: +1 біб'
  return ''
}

const stepText = (step: PatolliStep | undefined): string => {
  if (!step) return 'Торкни фішку, якою ходити.'
  const { to, isHit } = step
  if (to === PATOLLI_HOME) return 'Обійде хрест: +1 біб.'
  if (isHit) return 'Зіб’є чужу фішку: +1 біб.'
  if (isToll(to)) return 'Трикутники: −1 біб.'
  if (isArmEnd(to)) return 'Кругла клітинка: ще один кидок.'
  return isMiddle(to) ? 'Середина: тут можуть збити.' : 'Звичайна клітинка: тут безпечно.'
}

/** Patolli: throw marked beans, walk the cross, pay and be paid in cocoa. */
export const PatolliPlay = ({ game, match, actions }: PlayProps<'patolli'>) => {
  const { table, rival, stake, end } = match
  const handle = useTable3D(match, openTable)
  const isSettled = useSettled(table, () => patolliShowMs(table.last, isCalm()))
  const canAct = isSettled && table.turn === 'us' && !end && handle.table !== undefined
  const steps = useMemo(() => (canAct ? patolliSteps(table) : []), [canAct, table])
  const [picked, setPicked] = useState<{ on: Patolli; man: number } | undefined>(undefined)
  const best = useMemo(
    () =>
      stake === 0 && canAct && table.isThrown
        ? choosePatolli(table, { slip: 0 }, () => 0.5)
        : undefined,
    [stake, canAct, table],
  )
  const chosen = picked?.on === table ? picked.man : undefined
  const step = steps.find(({ man }) =>
    chosen !== undefined
      ? man === chosen
      : best?.kind === 'step'
        ? man === best.man
        : steps.length === 1,
  )

  useEffect(() => {
    handle.table?.show({
      game: table,
      movable: steps.map(({ man }) => man),
      selected: step?.man,
      target: step?.to,
    })
  }, [handle.table, table, steps, step])

  const act = (move: PatolliMove) => {
    if (!canAct) return
    setPicked(undefined)
    actions.move({ gameId: 'patolli', move })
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
    } else return
    event.preventDefault()
  }

  const { last } = table
  const isAgain = last?.events.includes('again') === true && !table.isThrown
  const status = !isSettled
    ? last?.move.kind === 'throw'
      ? 'Квасолини летять…'
      : last?.side === 'them'
        ? `${rival.name} ходить`
        : 'Твій хід'
    : end
      ? 'Партію зіграно'
      : table.turn === 'us'
        ? table.isThrown
          ? `Випало ${patolliWorth(table)}`
          : isAgain
            ? 'Кидай ще раз'
            : 'Твій кидок'
        : table.isThrown
          ? `У нього ${patolliWorth(table)}`
          : isAgain
            ? 'Він кидає ще раз'
            : `${rival.name} грає`
  const isFlying = !isSettled && last?.move.kind === 'throw' && last.events.length === 0
  const note = canAct && table.isThrown ? stepText(step) : isFlying ? '' : eventText(table)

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
          Боби: ти <b>{table.purse.us}</b> · він <b>{table.purse.them}</b> · дар{' '}
          <b>{table.offering}</b>
        </>
      }
      hint={
        table.isThrown && canAct
          ? 'Порада: ходи фішкою в золотому колі.'
          : `Обійшли хрест: ти ${patolliHome(table, 'us')}, він ${patolliHome(table, 'them')} з ${PATOLLI_MEN}.`
      }
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 short:text-xs">{note}</p>
          <button
            type="button"
            onClick={() => (table.isThrown ? run() : act({ kind: 'throw' }))}
            disabled={!isThrowing && !(canAct && step)}
            className={`pointer-events-auto min-h-11 w-full whitespace-nowrap ${SEAL_BUTTON}`}
          >
            {canAct && table.isThrown ? 'Іти' : 'Кинути квасолини'}
          </button>
        </div>
      }
      keysHelp="Enter кидає квасолини або веде обрану фішку, стрілки вліво й вправо обирають фішку."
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
