import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { WIDEST_AIM } from '../../data/aimGames.ts'
import { chooseShot, pointsOf, type Shot } from '../../engine/games/aimGame.ts'
import { createRng } from '../../engine/rng.ts'
import type { PlayProps } from './MatchScreen.tsx'
import { MatchFrame } from './MatchFrame.tsx'
import type { RoomOptions } from './room3d.ts'
import { shotShowMs } from './showTimes.ts'
import { TableCanvas, type CanvasSpot } from './TableCanvas.tsx'
import { isCalm, useSettled, useTable3D } from './useTable3D.ts'

const RESULT_DELAY_MS = 700
/** The longest pull, in CSS pixels, on a screen with room for it. */
const FULL_PULL = 260
/** A pull weaker than this is a change of mind. */
const LEAST_POWER = 0.12
/** A sideways pull turns the shot less than the finger, for a finer aim. */
const AIM_SHARE = 0.6
const KEY_STEP = { aim: 0.02, power: 0.01 }

const ADVISER = { aim: 0, power: 0, looks: 40 }

const TEXT = {
  shoveGroat: {
    help: 'Тягни монету й відпусти',
    advice: 'золота стрілка показує напрям і силу. Тягни, доки твоя стане такою ж.',
    rolling: 'Монета ковзає…',
  },
  trouMadame: {
    help: 'Тягни кулю й відпусти',
    advice: 'золота стрілка показує напрям і силу. Тягни, доки твоя стане такою ж.',
    rolling: 'Куля котиться…',
  },
} as const

const openShove = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./aim3d.ts')).createAimTable(canvas, 'shoveGroat', options)

const openTrou = async (canvas: HTMLCanvasElement, options: RoomOptions) =>
  (await import('./aim3d.ts')).createAimTable(canvas, 'trouMadame', options)

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value))

/**
 * The shot a finger makes going from `from` to `to`: drawn back like the string
 * of a bow, or pushed forward where there is no room to draw.
 */
const shotOf = (from: CanvasSpot, to: CanvasSpot): Shot => {
  const back = to.y - from.y
  const aside = to.x - from.x
  const reach = Math.min(FULL_PULL, window.innerHeight * 0.45)
  const aim = Math.atan2(back > 0 ? -aside : aside, Math.abs(back)) * AIM_SHARE
  return {
    aim: clamp(aim, -WIDEST_AIM, WIDEST_AIM),
    power: clamp(Math.hypot(back, aside) / reach, 0, 1),
  }
}

/** Shovegroat and trou-madame: something is drawn back, aimed and let go. */
export const AimPlay = ({ game, match, actions }: PlayProps<'shoveGroat' | 'trouMadame'>) => {
  const { gameId, table, rival, stake, end } = match
  const handle = useTable3D(match, gameId === 'shoveGroat' ? openShove : openTrou)
  const [pull, setPull] = useState<{ from: CanvasSpot; shot: Shot } | undefined>(undefined)
  /** The shot set with the arrow keys. */
  const [keyed, setKeyed] = useState<Shot | undefined>(undefined)
  const [lastPower, setLastPower] = useState<number | undefined>(undefined)
  const isSettled = useSettled(table, () => shotShowMs(gameId, table.last, isCalm()))
  const canShoot = table.turn === 'us' && !end && isSettled && handle.table !== undefined
  const aiming = canShoot ? (pull?.shot ?? keyed) : undefined
  const isLesson = stake === 0
  const advice = useMemo(
    () =>
      isLesson && canShoot ? chooseShot(gameId, table, ADVISER, createRng(table.sent)) : undefined,
    [isLesson, canShoot, gameId, table],
  )

  useEffect(() => {
    handle.table?.show({ game: table, aiming, advice })
  }, [handle.table, table, aiming, advice])

  const shoot = (shot: Shot) => {
    setPull(undefined)
    setKeyed(undefined)
    if (!canShoot || shot.power < LEAST_POWER) return
    setLastPower(shot.power)
    actions.shoot(shot)
  }

  const onKey = (event: KeyboardEvent) => {
    if (!canShoot) return
    const base = keyed ?? { aim: 0, power: lastPower ?? 0.6 }
    const turn = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const push = event.key === 'ArrowDown' ? -1 : event.key === 'ArrowUp' ? 1 : 0
    if (turn || push) {
      event.preventDefault()
      setKeyed({
        aim: clamp(base.aim + turn * KEY_STEP.aim, -WIDEST_AIM, WIDEST_AIM),
        power: clamp(base.power + push * KEY_STEP.power, LEAST_POWER, 1),
      })
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (keyed) shoot(keyed)
      else setKeyed(base)
    }
  }

  // Until the shot has been watched to its end, the score is the old one.
  const board = isSettled || !table.last ? table : table.last
  const status = !isSettled
    ? TEXT[gameId].rolling
    : end
      ? 'Партію зіграно'
      : table.turn === 'them'
        ? `${rival.name} цілиться…`
        : aiming
          ? `Сила ${Math.round(aiming.power * 100)}`
          : TEXT[gameId].help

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
          Очки: ти <b>{pointsOf(gameId, board, 'us')}</b> · він{' '}
          <b>{pointsOf(gameId, board, 'them')}</b>
        </>
      }
      hint={
        advice
          ? `Порада (сила ${Math.round(advice.power * 100)}): ${TEXT[gameId].advice}`
          : undefined
      }
      controls={
        <p className="text-sm whitespace-nowrap text-stone-700 tabular-nums">
          Минула сила <b>{lastPower === undefined ? '—' : Math.round(lastPower * 100)}</b>
        </p>
      }
      keysHelp="Стрілки вліво й вправо цілять, угору й униз міняють силу, Enter пускає."
      onEscape={() => {
        if (!pull && !keyed) return false
        setPull(undefined)
        setKeyed(undefined)
        return true
      }}
      onKey={onKey}
    >
      <TableCanvas
        handle={handle}
        onDown={(from) => {
          if (canShoot) setPull({ from, shot: { aim: 0, power: 0 } })
        }}
        onMove={(to) => setPull((now) => now && { ...now, shot: shotOf(now.from, to) })}
        onUp={(to) => {
          if (pull) shoot(shotOf(pull.from, to))
        }}
        onCancel={() => setPull(undefined)}
      />
    </MatchFrame>
  )
}
