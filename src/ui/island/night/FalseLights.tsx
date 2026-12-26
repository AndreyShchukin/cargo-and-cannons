import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { COAST } from '../../../data/bellNight.ts'
import { coursesOf, nightSeaOf, shoreAt, type Course } from '../../../engine/bellNight.ts'
import { playSound, prepareSounds } from '../../../audio/sounds.ts'
import type { GameState } from '../../../state/game.ts'
import { nightNow, nightView } from '../../../state/bellNight.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../../theme.ts'
import coastUrl from '../art/coast.svg?url'
import { lightsDone, lightsLine, shipsInWords, WIND_NAME } from './nightText.ts'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT, NightPanel } from './NightPanel.tsx'
import { BOW_UP, ShipFromAbove } from './ShipFromAbove.tsx'

/** The coast's painting reaches far past the water where the ships sail. */
const PAINTING = { x: -560, y: -420, width: 1880, height: 1420 } as const

/** The part of it every screen must show. */
const VIEW_HEIGHT = 560

/** How far below the shoreline a lantern stands, and how long an arrow key moves it. */
const LANTERN_DROP = 26
const KEY_STEP = 12

/** Lanterns set out along the shore at even spaces, before the captain moves them. */
const setOut = (count: number): number[] =>
  Array.from({ length: count }, (_, i) =>
    Math.round(COAST.lightsFrom + ((COAST.lightsTo - COAST.lightsFrom) * (i + 0.5)) / count),
  )

const onShore = (x: number): number => Math.max(COAST.lightsFrom, Math.min(COAST.lightsTo, x))

/** How long the ships run in on the lights, and when they have struck. */
const RUN_MS = 3400

type FalseLightsProps = {
  game: GameState
  onLight: (lights: readonly number[]) => void
  onDone: () => void
}

/** The shore from above: lanterns to drag along it, and the course each ship will take because of them. */
export const FalseLights = ({ game, onLight, onDone }: FalseLightsProps) => {
  // The night as it was when the captain came here: once lit, the lights stay as they burnt.
  const [night] = useState(() => nightNow(game))
  const [count] = useState(() => nightView(game)?.lights.count ?? 0)
  const [lights, setLights] = useState<readonly number[]>(() => setOut(count))
  const [state, setState] = useState<'setting' | 'running' | 'over'>('setting')
  const picture = useRef<SVGSVGElement>(null)
  const held = useRef<number | undefined>(undefined)
  useEffect(() => prepareSounds(['hullHit', 'sinking']), [])
  useEffect(() => {
    if (state !== 'running') return
    const timer = window.setTimeout(() => {
      setState('over')
      playSound({ sound: 'hullHit', volume: 0.9 })
    }, RUN_MS)
    return () => window.clearTimeout(timer)
  }, [state])
  if (!night) return null
  const ships = night.squadron.length
  const sea = nightSeaOf(night)
  const courses = coursesOf(sea, ships, lights)
  const struck = courses.filter(({ end }) => end === 'reef').length
  const warned = courses.filter(({ end }) => end === 'warned').length
  const move = (index: number, x: number) => {
    if (state === 'setting') setLights(lights.with(index, onShore(x)))
  }
  const xOf = (event: PointerEvent): number => {
    const matrix = picture.current?.getScreenCTM()
    return matrix ? (event.clientX - matrix.e) / matrix.a : 0
  }
  const onKey = (event: KeyboardEvent, index: number, x: number) => {
    const way = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (way === 0) return
    event.preventDefault()
    move(index, x + way * KEY_STEP)
  }
  return (
    <article className={NIGHT_SCREEN}>
      <div className={`relative overflow-hidden bg-[#182a36] ${NIGHT_PICTURE}`}>
        <svg
          ref={picture}
          viewBox={`0 0 ${COAST.width} ${VIEW_HEIGHT}`}
          className="absolute inset-0 h-full w-full touch-none overflow-visible select-none"
          role="group"
          aria-label="Берег згори: ліхтарі, рифи й курси кораблів"
        >
          <image href={coastUrl} {...PAINTING} />
          {courses.map((course, index) => (
            <CourseLine key={sea.starts[index]?.x} course={course} isRunning={state !== 'setting'} />
          ))}
          {courses.map((course, index) => (
            <RunningShip key={sea.starts[index]?.x} course={course} state={state} />
          ))}
          {lights.map((x, index) => (
            <g
              // Lanterns never change places, only move along the shore.
              key={index}
              transform={`translate(${x} ${shoreAt(x) + LANTERN_DROP})`}
              tabIndex={state === 'setting' ? 0 : -1}
              role="slider"
              aria-label={`Ліхтар ${index + 1}`}
              aria-valuemin={COAST.lightsFrom}
              aria-valuemax={COAST.lightsTo}
              aria-valuenow={Math.round(x)}
              className={`outline-none focus-visible:[&>circle:nth-child(3)]:stroke-[#fff0c4] ${
                state === 'setting' ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
              onKeyDown={(event) => onKey(event, index, x)}
              onPointerDown={(event) => {
                if (state !== 'setting') return
                held.current = xOf(event) - x
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={(event) => {
                if (held.current !== undefined && event.currentTarget.hasPointerCapture(event.pointerId))
                  move(index, xOf(event) - held.current)
              }}
              onPointerUp={() => {
                held.current = undefined
              }}
              onPointerCancel={() => {
                held.current = undefined
              }}
            >
              <Lantern isLit={state !== 'setting'} />
            </g>
          ))}
        </svg>
        <WindMark push={sea.push} name={WIND_NAME[sea.wind]} />
      </div>
      <NightPanel
        who="yusuf"
        line={
          state === 'over'
            ? lightsDone(struck, ships - struck)
            : state === 'running'
              ? 'Тихо. Вони повертають на світло.'
              : lightsLine(struck, ships, warned)
        }
        action={
          state === 'over' ? (
            <button
              type="button"
              onClick={onDone}
              className={`${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap`}
            >
              {struck === ships ? 'Зустріти світанок' : 'До гавані'}
            </button>
          ) : (
            <button
              type="button"
              disabled={state === 'running'}
              onClick={() => {
                onLight(lights)
                setState('running')
              }}
              className={`${struck > 0 ? SEAL_BUTTON : INK_BUTTON} min-h-11 w-full whitespace-nowrap disabled:opacity-60`}
            >
              Запалити вогні
            </button>
          )
        }
      >
        {state !== 'over' && (
          <p className={NIGHT_TEXT}>
            <b>
              На рифи йдуть {struck} з {ships}.
            </b>{' '}
            Тягни ліхтарі вздовж берега: корабель іде на найближчий вогонь, а вітер зносить його вбік. Один
            вогонь обдурить лише один корабель. Спроба одна.
          </p>
        )}
        {state === 'over' && struck < ships && (
          <p className={NIGHT_TEXT}>Попереду бій: у гавань зайде {shipsInWords(ships - struck)}.</p>
        )}
      </NightPanel>
    </article>
  )
}

const pathOf = ({ path }: Course): string =>
  path.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

/** Where she will go, and a cross where she strikes. */
const CourseLine = ({ course, isRunning }: { course: Course; isRunning: boolean }) => {
  const last = course.path.at(-1)
  const ink = course.end === 'reef' ? '#ffd98a' : '#e39a78'
  return (
    <g opacity={isRunning ? 0.4 : 1} pointerEvents="none">
      <path d={pathOf(course)} fill="none" stroke="#0f1c22" strokeWidth="6" opacity=".35" />
      <path
        d={pathOf(course)}
        fill="none"
        stroke={ink}
        strokeWidth="3.6"
        strokeDasharray="3 10"
        strokeLinecap="round"
      />
      {last && course.end === 'reef' && (
        <path
          d={`M${last.x - 12} ${last.y - 12}l24 24M${last.x + 12} ${last.y - 12}l-24 24`}
          stroke={ink}
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {last && course.end === 'warned' && (
        <path
          d={`M${last.x} ${last.y}q-4 -34 26 -30m-9 -8l10 9l-11 8`}
          fill="none"
          stroke={ink}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </g>
  )
}

const DEG = 180 / Math.PI

/** The ship at her start, and once the lights burn, at her course's end. */
const RunningShip = ({ course, state }: { course: Course; state: 'setting' | 'running' | 'over' }) => {
  const [from, next] = course.path
  const to = course.path.at(-1)
  if (!from || !next || !to) return null
  const at = state === 'setting' ? from : to
  const ahead = course.path[Math.min(12, course.path.length - 1)] ?? next
  const back = course.path.at(-6) ?? from
  const angle =
    state === 'setting'
      ? Math.atan2(ahead.y - from.y, ahead.x - from.x)
      : Math.atan2(to.y - back.y, to.x - back.x)
  const isWrecked = state === 'over' && course.end === 'reef'
  return (
    <g
      className={state === 'setting' ? '' : 'night-sails'}
      style={{ transform: `translate(${at.x}px, ${at.y}px) rotate(${angle * DEG + BOW_UP}deg)` }}
      pointerEvents="none"
    >
      <ShipFromAbove isWrecked={isWrecked} />
    </g>
  )
}

const Lantern = ({ isLit }: { isLit: boolean }) => (
  <>
    <circle r="52" fill="transparent" />
    <circle r="40" fill="#ffce70" opacity={isLit ? 0.4 : 0.16} />
    <circle r="33" fill="none" stroke="#ffd98a" strokeWidth="2" strokeDasharray="6 6" opacity=".8" />
    <path d="M-11 -19Q0 -40 11 -19" fill="none" stroke="#1c110a" strokeWidth="3.5" />
    <path d="M-15 -19H15L10 -27H-10Z" fill="#5a3e24" stroke="#1c110a" strokeWidth="1.5" />
    <rect x="-12" y="-19" width="24" height="36" fill={isLit ? '#fff0c4' : '#e8bf68'} />
    <path d="M-12 -19V17M12 -19V17M0 -19V17" stroke="#3a2818" strokeWidth="3" />
    <rect x="-16" y="17" width="32" height="7" rx="1" fill="#5a3e24" stroke="#1c110a" strokeWidth="1.5" />
    <path d="M-20 34L-28 40L-20 46M20 34L28 40L20 46" fill="none" stroke="#f6ecd6" strokeWidth="3" strokeLinecap="round" />
  </>
)

/** The wind of the night on its rose. */
const WindMark = ({ push, name }: { push: { x: number; y: number }; name: string }) => (
  <p className="pointer-events-none absolute top-2 left-2 flex items-center gap-2 rounded border border-[#b89a6a] bg-[#f6ecd6]/95 px-2 py-1 font-serif text-sm font-bold whitespace-nowrap text-[#3f2c1a] shadow-md sm:text-base short:text-sm!">
    <svg viewBox="-12 -12 24 24" className="h-6 w-6" aria-hidden="true">
      <circle r="11" fill="#e3d0a0" stroke="#5a3a20" strokeWidth="1.2" />
      <g transform={`rotate(${Math.atan2(push.y, push.x) * DEG})`}>
        <path d="M-8 0H4" stroke="#5a3a20" strokeWidth="2.4" />
        <path d="M9 0L2 -5V5Z" fill="#5a3a20" />
      </g>
    </svg>
    {name}
  </p>
)
