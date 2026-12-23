import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { FLIGHT, TOSSES_EACH, type BallPace } from '../../data/bikkelen.ts'
import { leastBones, type Grab } from '../../engine/games/bikkelen.ts'
import { SEAL_BUTTON } from '../theme.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { tossShowMs } from './showTimes.ts'
import { TableCanvas } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 500

const openTable = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./bikkelen3d.ts')).createBikkelenTable(canvas, options)

type Toss = { start: number; pace: BallPace; taken: readonly number[] }

/** «одну кісточку», «дві кісточки», «п’ять кісточок». */
const BONES_TEXT = [
  '',
  'одну кісточку',
  'дві кісточки',
  'три кісточки',
  'чотири кісточки',
  'п’ять кісточок',
]

/** Knucklebones: the ball goes up, and bones must be snatched before it is caught. */
export const BikkelenPlay = ({ game, match, actions }: PlayProps<'bikkelen'>) => {
  const { table, rival, end } = match
  const { last } = table
  const handle = useTable3D(match, openTable)
  const [toss, setToss] = useState<Toss | undefined>(undefined)
  const [isSlow, setSlow] = useState(false)
  // The tables before and after the ball goes up differ only in that; the last toss is what is shown.
  const isSettled = useSettled(last ?? match.rival, () => tossShowMs(last, isCalm()))
  const isOurs = table.turn === 'us' && !end
  const canToss = isOurs && isSettled && !table.aloft && handle.table !== undefined
  const latest = useRef(actions)
  useEffect(() => {
    latest.current = actions
  }, [actions])

  useEffect(() => {
    handle.table?.show({ game: table, toss: table.aloft && toss })
  }, [handle.table, table, toss])

  const finish = (grab: Grab) => {
    setToss(undefined)
    latest.current.grab(grab)
  }

  // The page was closed with the ball in the air: it fell.
  const isDropped = isOurs && table.aloft !== undefined && toss === undefined
  useEffect(() => {
    if (!isDropped) return
    const timer = window.setTimeout(() => latest.current.grab({ taken: [], isCaught: false }), 50)
    return () => window.clearTimeout(timer)
  }, [isDropped])

  useEffect(() => {
    if (!toss) return
    const left = toss.start + FLIGHT[toss.pace] - performance.now()
    const timer = window.setTimeout(() => {
      setToss(undefined)
      latest.current.grab({ taken: toss.taken, isCaught: false })
    }, left)
    return () => window.clearTimeout(timer)
  }, [toss])

  const act = () => {
    if (toss) finish({ taken: toss.taken, isCaught: true })
    else if (canToss) {
      const pace = isSlow ? 'slow' : 'usual'
      setToss({ start: performance.now(), pace, taken: [] })
      actions.toss(pace)
    }
  }

  const take = (bone: number) =>
    setToss((now) =>
      now && !now.taken.includes(bone) ? { ...now, taken: [...now.taken, bone] } : now,
    )

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!event.repeat) act()
      return
    }
    const worth = EDGE_OF[event.key]
    if (!worth) return
    event.preventDefault()
    if (!toss || event.repeat) return
    // An arrow takes the bone farthest that way.
    const [farthest] = table.bones
      .map((bone, index) => ({ index, value: worth(bone) }))
      .filter(({ index }) => !toss.taken.includes(index))
      .sort((a, b) => b.value - a.value)
    if (farthest) take(farthest.index)
  }

  const least = leastBones(table)
  const shownPoints =
    isSettled || !last
      ? table.points
      : { ...table.points, [last.side]: table.points[last.side] - last.points }
  const outcome =
    last && `${last.side === 'us' ? 'Ти' : 'Він'}: ${last.points > 0 ? `+${last.points}` : '0'}`
  const status = toss
    ? `Узято ${toss.taken.length}, треба щонайменше ${least}`
    : !isSettled
      ? last?.side === 'us'
        ? last.points > 0
          ? `Спіймано! +${last.points}`
          : last.isCaught
            ? 'Замало кісточок'
            : 'М’ячик упав'
        : `${rival.name} хапає кісточки…`
      : end
        ? 'Партію зіграно'
        : isOurs
          ? `Візьми щонайменше ${BONES_TEXT[least]}`
          : `${rival.name} підкидає…`

  return (
    <MatchFrame
      game={game}
      match={match}
      actions={actions}
      isSettled={isSettled}
      resultDelay={RESULT_DELAY_MS}
      status={status}
      score={
        <>
          Очки: ти <b>{shownPoints.us}</b> · він <b>{shownPoints.them}</b>
        </>
      }
      hint="Порада: торкнися кількох кісточок, а тоді одразу лови м’ячик."
      controls={
        <div className="flex w-full items-center gap-3 short:flex-col short:items-stretch short:gap-1">
          <label className="pointer-events-auto flex min-h-11 items-center gap-2 text-sm whitespace-nowrap text-stone-700">
            <input
              type="checkbox"
              checked={isSlow}
              disabled={toss !== undefined}
              onChange={(event) => setSlow(event.target.checked)}
              className="h-5 w-5 accent-[#5a3a1c]"
            />
            Повільний м’ячик
          </label>
          <button
            type="button"
            // On touch, waiting for the finger to lift would cost a tenth of a second.
            onPointerDown={(event) => {
              event.preventDefault()
              act()
            }}
            onClick={(event) => {
              if (event.detail === 0) act()
            }}
            disabled={!toss && !canToss}
            className={`pointer-events-auto ml-auto min-h-12 min-w-36 whitespace-nowrap short:ml-0 short:min-h-11 ${SEAL_BUTTON}`}
          >
            {toss ? 'Ловити' : 'Підкинути'}
          </button>
          <span className="sr-only">
            Кидок {Math.min(TOSSES_EACH, Math.floor(table.tosses / 2) + 1)} з {TOSSES_EACH}.{' '}
            {outcome}
          </span>
        </div>
      }
      keysHelp="Пробіл підкидає і ловить м’ячик, стрілки хапають крайню кісточку з того боку."
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={({ x, y }) => {
          const thing = handle.table?.thingAt(x, y)
          if (thing === undefined) return
          if (thing === 'ball') act()
          else if (toss) take(thing)
        }}
      />
    </MatchFrame>
  )
}

type Place = { x: number; z: number }

const EDGE_OF: Partial<Record<string, (bone: Place) => number>> = {
  ArrowLeft: ({ x }) => -x,
  ArrowRight: ({ x }) => x,
  ArrowUp: ({ z }) => -z,
  ArrowDown: ({ z }) => z,
}
