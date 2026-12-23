import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { ZARA_TURNS } from '../../data/chanceGames.ts'
import { bestKeep, callChance, sumOf, worthOf, type Zara } from '../../engine/games/zara.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { zaraShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 700
const LOWEST = 3
const HIGHEST = 18
const NONE_KEPT: readonly boolean[] = [false, false, false]

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./zara3d.ts')).createZaraTable(canvas, options)

const pointsText = (points: number): string => {
  const last = points % 10
  const isTeen = points % 100 > 10 && points % 100 < 20
  if (last === 1 && !isTeen) return `${points} очко`
  return last > 1 && last < 5 && !isTeen ? `${points} очки` : `${points} очок`
}

/** What just happened, in a few words. */
const eventText = ({ last, dice, pot }: Zara): string => {
  if (!last || !dice) return ''
  const who = last.side === 'us' ? 'Ти' : 'Він'
  if (last.move.kind === 'bank') return `${who}: +${last.points ?? 0}`
  if (last.isMissed) return `${who}: ${sumOf(dice)}, а не ${last.called}. Хід пропав`
  if (pot > 0 && sumOf(dice) === last.called) return `${who}: влучив у ${last.called}!`
  return `${who}: випало ${sumOf(dice)}, треба ${last.called}`
}

/** Zara: a sum is called before the dice fly, and what is won can be risked again. */
export const ZaraPlay = ({ game, match, actions }: PlayProps<'zara'>) => {
  const { table, rival, stake, end } = match
  const handle = useTable3D(match, openTable)
  const [sum, setSum] = useState(10)
  const isSettled = useSettled(table, () => zaraShowMs(table.last, isCalm()))
  const isOurs = isSettled && table.turn === 'us' && !end
  const canAct = isOurs && handle.table !== undefined
  const { called, dice, pot, rethrows } = table
  const isLesson = stake === 0
  const advised = useMemo(
    () =>
      isLesson && canAct && called !== undefined && dice
        ? bestKeep(called, dice, rethrows)
        : NONE_KEPT,
    [isLesson, canAct, called, dice, rethrows],
  )
  /** Dice marked by the player, for the dice as they lie now. */
  const [marked, setMarked] = useState<{ on: Zara; keep: readonly boolean[] } | undefined>()
  const isRethrow = canAct && called !== undefined
  const keep = !isRethrow ? NONE_KEPT : marked?.on === table ? marked.keep : advised

  useEffect(() => {
    handle.table?.show({ game: table, keep })
  }, [handle.table, table, keep])

  const toggle = (die: number) => {
    if (isRethrow)
      setMarked({
        on: table,
        keep: keep.map((isKept, index) => (index === die ? !isKept : isKept)),
      })
  }
  const step = (by: number) => setSum((now) => Math.max(LOWEST, Math.min(HIGHEST, now + by)))
  const call = () => {
    if (canAct && called === undefined)
      actions.chance({ gameId: 'zara', move: { kind: 'call', sum } })
  }
  const rethrow = () => {
    if (isRethrow && !keep.every(Boolean))
      actions.chance({ gameId: 'zara', move: { kind: 'rethrow', keep } })
  }
  const bank = () => {
    if (canAct && pot > 0 && called === undefined)
      actions.chance({ gameId: 'zara', move: { kind: 'bank' } })
  }

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') {
      if (isRethrow) rethrow()
      else call()
    } else if (key === 'ArrowUp' || key === 'ArrowRight') step(1)
    else if (key === 'ArrowDown') bank()
    else if (key === 'ArrowLeft') step(-1)
    else if (key === '1' || key === '2' || key === '3') toggle(Number(key) - 1)
    else return
    event.preventDefault()
  }

  const status = !isSettled
    ? 'Кості котяться…'
    : end
      ? 'Партію зіграно'
      : !isOurs
        ? `${rival.name} грає`
        : isRethrow
          ? `Треба ${called}, маєш ${dice ? sumOf(dice) : 0}`
          : pot > 0
            ? `Маєш ${pointsText(pot)}: забрати?`
            : 'Назви суму трьох костей'
  const chance = useMemo(() => Math.round(callChance(sum) * 100), [sum])
  const turn = Math.floor(table.turns / 2) + 1
  const kept = keep.filter(Boolean).length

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
          Очки: ти <b>{table.points.us}</b> · він <b>{table.points.them}</b>
        </>
      }
      hint={
        isRethrow
          ? 'Порада: лиши кості в золотих колах, решту перекинь.'
          : 'Порада: звичайні суми легші, рідкісні дорожчі.'
      }
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700">
            {(isSettled && eventText(table)) ||
              (turn > ZARA_TURNS ? 'Додатковий хід' : `Хід ${turn} з ${ZARA_TURNS}`)}
          </p>
          {isRethrow && dice ? (
            <>
              <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
                {dice.map((value, index) => (
                  <button
                    // Dice have no identity but their place on the table.
                    key={index}
                    type="button"
                    aria-pressed={keep[index] === true}
                    onClick={() => toggle(index)}
                    className={`min-h-11 rounded border text-sm font-bold whitespace-nowrap tabular-nums ${
                      keep[index]
                        ? 'border-amber-950 bg-[#5a3a1c] text-amber-100'
                        : 'border-amber-900/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'
                    }`}
                  >
                    {value} {keep[index] ? 'лишу' : 'кину'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={rethrow}
                disabled={kept === 3}
                className={`pointer-events-auto min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
              >
                Перекинути (ще {rethrows})
              </button>
            </>
          ) : (
            <>
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Менша сума"
                  onClick={() => step(-1)}
                  disabled={!canAct || sum === LOWEST}
                  className={`min-h-11 min-w-11 ${INK_BUTTON}`}
                >
                  −
                </button>
                <p className="flex-1 text-center text-sm whitespace-nowrap text-stone-700 tabular-nums">
                  <b className="font-serif text-xl text-stone-900">{sum}</b> ·{' '}
                  {pointsText(worthOf(sum))} · {chance}%
                </p>
                <button
                  type="button"
                  aria-label="Більша сума"
                  onClick={() => step(1)}
                  disabled={!canAct || sum === HIGHEST}
                  className={`min-h-11 min-w-11 ${INK_BUTTON}`}
                >
                  +
                </button>
              </div>
              <div className="pointer-events-auto grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={bank}
                  disabled={!canAct || pot === 0}
                  className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
                >
                  Забрати{canAct && pot > 0 ? ` ${pot}` : ''}
                </button>
                <button
                  type="button"
                  onClick={call}
                  disabled={!canAct}
                  className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
                >
                  {canAct && pot > 0 ? 'Ризикнути' : 'Кинути'}
                </button>
              </div>
            </>
          )}
        </div>
      }
      keysHelp="Стрілки вліво й вправо міняють суму, Enter кидає, цифри 1, 2 і 3 лишають кість, стрілка вниз забирає очки."
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const die = handle.table?.dieAt(x, y)
          if (die !== undefined) toggle(die)
        }}
      />
    </MatchFrame>
  )
}
