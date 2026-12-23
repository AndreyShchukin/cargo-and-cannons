import { useEffect, type KeyboardEvent } from 'react'
import { SEVENS_THROWS, SEVENS_TURNS } from '../../data/chanceGames.ts'
import { chooseSevens, gainIn, type Sevens, type SevensMove } from '../../engine/games/sevens.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { sevensShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 700

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./sevens3d.ts')).createSevensTable(canvas, options)

const signed = (gain: number): string => (gain > 0 ? `+${gain}` : gain < 0 ? `−${-gain}` : '0')

/** What just happened, in a few words. */
const eventText = ({ last, dice }: Sevens): string => {
  if (!last) return ''
  const who = last.side === 'us' ? 'Ти' : 'Він'
  if (last.move.kind === 'pass') return `${who}: досить`
  if (last.room !== undefined)
    return `${who}: кімната ${last.room}, ${signed(last.gain ?? 0)}${
      last.move.kind === 'nudge' ? ' і −1 за перекид' : ''
    }`
  return dice ? `${who}: випало ${dice[0] + dice[1]}` : ''
}

const ADVICE_TEXT = {
  throw: 'кидай',
  accept: 'лиши кості, як є',
  nudge: 'перекинь кість',
  pass: 'спинися',
} as const satisfies Record<SevensMove['kind'], string>

/** The game of sevens: rooms that take and give, and the nerve to throw again. */
export const SevensPlay = ({ game, match, actions }: PlayProps<'sevens'>) => {
  const { table, rival, stake, end } = match
  const handle = useTable3D(match, openTable)
  const isSettled = useSettled(table, () => sevensShowMs(table.last, isCalm()))
  const isOurs = isSettled && table.turn === 'us' && !end
  const canAct = isOurs && handle.table !== undefined
  const { dice, isOpen, throws, counters, rooms } = table

  useEffect(() => {
    handle.table?.show(table)
  }, [handle.table, table])

  const act = (move: SevensMove) => {
    if (canAct) actions.chance({ gameId: 'sevens', move })
  }
  const canNudge = canAct && isOpen && counters.us >= 2
  const canPass = canAct && !isOpen && throws > 0

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') act({ kind: isOpen ? 'accept' : 'throw' })
    else if (key === 'ArrowLeft') act({ kind: 'nudge', die: 0 })
    else if (key === 'ArrowRight') act({ kind: 'nudge', die: 1 })
    else if (key === 'ArrowDown') act({ kind: 'pass' })
    else return
    event.preventDefault()
  }

  const room = dice ? dice[0] + dice[1] : 0
  const gain = isOpen ? gainIn(rooms, room) : 0
  const status = !isSettled
    ? table.last?.room === undefined
      ? 'Кості котяться…'
      : 'Кімната рахує…'
    : end
      ? 'Партію зіграно'
      : !isOurs
        ? `${rival.name} грає`
        : isOpen
          ? `Кімната ${room}: ${gain === 0 ? 'нічого' : signed(gain)}`
          : throws === 0
            ? 'Твій хід: кидай'
            : 'Кинути ще чи досить?'
  const turn = Math.floor(table.turns / 2) + 1
  const advice =
    stake === 0 && canAct
      ? ADVICE_TEXT[chooseSevens(table, { slip: 0 }, () => 0.5).kind]
      : undefined
  // While the counters are on their way the old number would be wrong and the new one too early.
  const shown = (count: number) => (isSettled || table.last?.room === undefined ? count : '…')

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
          Фішки: ти <b>{shown(counters.us)}</b> · він <b>{shown(counters.them)}</b>
        </>
      }
      hint={advice ? `Порада: ${advice}.` : undefined}
      controls={
        <div className="flex w-full flex-col gap-1.5">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 short:text-xs">
            {(isSettled && !isOpen && eventText(table)) ||
              (turn > SEVENS_TURNS
                ? 'Додатковий хід'
                : `Хід ${turn} з ${SEVENS_TURNS}, кидок ${Math.max(1, throws)} з ${SEVENS_THROWS}`)}
          </p>
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5 short:grid-cols-2">
            {isOurs && isOpen && dice ? (
              <>
                <button
                  type="button"
                  onClick={() => act({ kind: 'accept' })}
                  className={`min-h-11 whitespace-nowrap short:col-span-2 ${SEAL_BUTTON}`}
                >
                  Лишити
                </button>
                {([0, 1] as const).map((die) => (
                  <button
                    key={die}
                    type="button"
                    onClick={() => act({ kind: 'nudge', die })}
                    disabled={!canNudge}
                    aria-label={`Перекинути кість ${dice[die]} за одну фішку`}
                    className={`min-h-11 px-1! whitespace-nowrap ${INK_BUTTON}`}
                  >
                    Кину {dice[die]} (−1)
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => act({ kind: 'pass' })}
                  disabled={!canPass}
                  className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
                >
                  Досить
                </button>
                <button
                  type="button"
                  onClick={() => act({ kind: 'throw' })}
                  disabled={!canAct}
                  className={`col-span-2 min-h-11 whitespace-nowrap short:col-span-1 ${SEAL_BUTTON}`}
                >
                  {canPass ? 'Кинути ще' : 'Кинути'}
                </button>
              </>
            )}
          </div>
        </div>
      }
      keysHelp="Enter кидає або лишає кості, стрілки вліво й вправо перекидають одну з них, униз закінчує хід."
      onKey={onKey}
    >
      <TableCanvas handle={handle} />
    </MatchFrame>
  )
}
