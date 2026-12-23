import { useEffect, useState, type KeyboardEvent } from 'react'
import { MORRA_GOAL, type Glance } from '../../data/chanceGames.ts'
import { SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { morraShowMs, SHAKE_MS } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 400
const FINGERS = [1, 2, 3, 4, 5] as const
/** Rounds whose glances are kept in sight. */
const ROUNDS_SHOWN = 5

const GLANCE_TEXT = {
  left: 'Зиркнув ліворуч',
  right: 'Зиркнув праворуч',
  up: 'Зиркнув угору',
} as const satisfies Record<Glance, string>

const GLANCE_MARK = { left: '←', right: '→', up: '↑' } as const satisfies Record<Glance, string>

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./morra3d.ts')).createMorraTable(canvas, options)

const clampFingers = (fingers: number): number => Math.max(1, Math.min(5, fingers))

/** Morra: both throw out fingers at once and call the sum. */
export const MorraPlay = ({ game, match, actions }: PlayProps<'morra'>) => {
  const { table, end } = match
  const handle = useTable3D(match, openTable)
  const [mine, setMine] = useState(3)
  const [his, setHis] = useState(3)
  const isSettled = useSettled(table.rounds, () => morraShowMs(isCalm()))
  const isCounted = useSettled(table.rounds, () => (isCalm() ? 0 : SHAKE_MS))
  const canThrow = isSettled && !end && handle.table !== undefined

  useEffect(() => {
    handle.table?.show(table, end !== undefined)
  }, [handle.table, table, end])

  const throwOut = () => {
    if (canThrow) actions.chance({ gameId: 'morra', move: { fingers: mine, call: mine + his } })
  }

  const onKey = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Enter' || key === ' ') throwOut()
    else if (key === 'ArrowLeft' || key === 'ArrowRight')
      setMine((now) => clampFingers(now + (key === 'ArrowRight' ? 1 : -1)))
    else if (key === 'ArrowUp' || key === 'ArrowDown')
      setHis((now) => clampFingers(now + (key === 'ArrowUp' ? 1 : -1)))
    else return
    event.preventDefault()
  }

  const last = table.rounds.at(-1)
  const sum = last ? last.us.fingers + last.them.fingers : 0
  const isOurs = last?.us.call === sum
  const isTheirs = last?.them.call === sum
  // The point is not given away while the fists are still shaking.
  const points =
    isCounted || !last
      ? table.points
      : {
          us: table.points.us - (isOurs && !isTheirs ? 1 : 0),
          them: table.points.them - (isTheirs && !isOurs ? 1 : 0),
        }
  const status = !isCounted
    ? 'Раз, два…'
    : !isSettled && last
      ? `Разом ${sum}: ${
          isOurs === isTheirs ? 'нікому' : isOurs ? 'очко тобі!' : 'очко йому'
        } (він казав ${last.them.call})`
      : end
        ? 'Партію зіграно'
        : GLANCE_TEXT[table.glance]
  const seen = (isCounted ? table.rounds : table.rounds.slice(0, -1)).slice(-ROUNDS_SHOWN)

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
          До {MORRA_GOAL}: ти <b>{points.us}</b> · він <b>{points.them}</b>
        </>
      }
      hint="Порада: запам’ятовуй, скільки пальців іде за кожним поглядом."
      controls={
        <div className="flex w-full flex-col gap-1.5 short:gap-1">
          <p className="min-h-5 text-sm whitespace-nowrap text-stone-700 tabular-nums">
            {seen.length === 0
              ? 'Стеж за його очима.'
              : `Погляди й пальці: ${seen
                  .map(({ glance, them }) => `${GLANCE_MARK[glance]} ${them.fingers}`)
                  .join(',  ')}`}
          </p>
          <FingerRow label="Ти покажеш" value={mine} onChoose={setMine} />
          <FingerRow label="Він покаже" value={his} onChoose={setHis} />
          <button
            type="button"
            onClick={throwOut}
            disabled={!canThrow}
            className={`pointer-events-auto min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
          >
            Вигукнути «{mine + his}!»
          </button>
        </div>
      }
      keysHelp="Стрілки вліво й вправо міняють твої пальці, угору й униз його, Enter кидає."
      onKey={onKey}
    >
      <TableCanvas handle={handle} />
    </MatchFrame>
  )
}

type FingerRowProps = { label: string; value: number; onChoose: (fingers: number) => void }

const FingerRow = ({ label, value, onChoose }: FingerRowProps) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="flex items-center gap-1 short:flex-col short:items-stretch short:gap-0"
  >
    <span className="w-22 shrink-0 text-sm whitespace-nowrap text-stone-700 short:text-xs">
      {label}
    </span>
    <div className="pointer-events-auto grid flex-1 grid-cols-5 gap-1 short:gap-0.5">
      {FINGERS.map((fingers) => (
        <button
          key={fingers}
          type="button"
          role="radio"
          aria-checked={fingers === value}
          onClick={() => onChoose(fingers)}
          className={`min-h-11 rounded border font-bold tabular-nums ${
            fingers === value
              ? 'border-amber-950 bg-[#5a3a1c] text-amber-100'
              : 'border-amber-900/40 bg-[#efe1bd] text-stone-800 hover:bg-[#f7ecd0]'
          }`}
        >
          {fingers}
        </button>
      ))}
    </div>
  </div>
)
