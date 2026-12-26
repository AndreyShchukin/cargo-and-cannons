import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { playGhostBell } from '../../../audio/ghostBell.ts'
import type { GameState } from '../../../state/game.ts'
import { cityNow } from '../../../state/freeCity.ts'
import { isWarned, nightView, squadronAhead } from '../../../state/bellNight.ts'
import { SEAL_BUTTON } from '../../theme.ts'
import { BELL_AGAIN, BELL_LINE, shipsInWords, WAY_NAME, wayState } from './nightText.ts'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT, NightPanel } from './NightPanel.tsx'
import './night.css'

/** How far down the rope must come for the bell to speak, in the picture's own units. */
const PULL = 70
const LONGEST_PULL = 110

/** Strokes of the bell, and how long they ring before the night comes. */
const STROKES = [0, 1100, 2200] as const
const RINGING_MS = 3400

type BellTowerProps = {
  game: GameState
  onStrike: () => void
  /** The bell has rung out. */
  onRung: () => void
}

/** The tower over the town hall: a rope to pull, and what would come of it. */
export const BellTower = ({ game, onStrike, onRung }: BellTowerProps) => {
  const [pull, setPull] = useState(0)
  const [isRinging, setRinging] = useState(false)
  const from = useRef<number | undefined>(undefined)
  const picture = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (!isRinging) return
    const timers = [
      ...STROKES.map((after) => window.setTimeout(() => playGhostBell(1.4), after)),
      window.setTimeout(onRung, RINGING_MS),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
    // The bell rings once; a new callback must not start it over.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isRinging])
  const yOf = (event: PointerEvent): number => {
    const matrix = picture.current?.getScreenCTM()
    return matrix ? (event.clientY - matrix.f) / matrix.d : 0
  }
  const strike = () => {
    setRinging(true)
    onStrike()
  }
  const letGo = () => {
    if (pull >= PULL) strike()
    from.current = undefined
    setPull(0)
  }
  const isAgain = (cityNow(game)?.lostOn?.length ?? 0) > 0
  const line = isAgain ? BELL_AGAIN : BELL_LINE
  const view = nightView(game)
  return (
    <article className={NIGHT_SCREEN}>
      <div className={`relative overflow-hidden bg-[#22304a] ${NIGHT_PICTURE}`}>
        <svg
          ref={picture}
          viewBox="0 0 400 360"
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <Tower />
          <g className={isRinging ? 'bell-swing' : ''} style={{ transformOrigin: '200px 84px' }}>
            <Bell tilt={pull / 9} />
          </g>
          <g
            transform={`translate(0 ${isRinging ? 0 : pull})`}
            className="touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(event) => {
              if (isRinging) return
              from.current = yOf(event)
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              if (from.current === undefined) return
              setPull(Math.max(0, Math.min(LONGEST_PULL, yOf(event) - from.current)))
            }}
            onPointerUp={letGo}
            onPointerCancel={() => {
              from.current = undefined
              setPull(0)
            }}
          >
            <rect x="222" y="120" width="76" height="200" fill="transparent" />
            <path d="M260 -40V262" stroke="#3a2a18" strokeWidth="8" />
            <path d="M260 -40V262" stroke="#cbb78c" strokeWidth="5" strokeDasharray="7 3" />
            <path d="M251 240H269L272 288Q260 298 248 288Z" fill="#8a3a28" stroke="#3a1a10" strokeWidth="2" />
            <path d="M251 252H269M250 268H271" stroke="#dcb45c" strokeWidth="2.5" />
          </g>
        </svg>
        <p className="absolute top-2 left-1/2 -translate-x-1/2 rounded border border-[#b89a6a] bg-[#f6ecd6] px-3 py-1 font-serif text-base font-bold whitespace-nowrap text-[#3f2c1a] shadow-md short:text-sm">
          {isRinging ? 'Дзвін чують усі' : 'Потягни мотузку донизу'}
        </p>
      </div>
      <NightPanel
        who={line.who}
        line={line.text}
        action={
          <button
            type="button"
            disabled={isRinging}
            onClick={strike}
            className={`${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap disabled:opacity-60`}
          >
            Вдарити в дзвін
          </button>
        }
      >
        <p className={NIGHT_TEXT}>
          {isWarned(game)
            ? `Дон Енріке дотримав слова й попередив: король пошле ${shipsInWords(squadronAhead(game).length)}.`
            : 'На дзвін прийде королівська ескадра. Скільки в ній кораблів, видно буде лише вночі.'}{' '}
          Строку немає.
        </p>
        {view && (
          <ul className="flex flex-col text-sm text-stone-700 sm:text-[15px] short:text-sm!">
            {(['seals', 'lights', 'battle'] as const).map((way) => (
              <li key={way}>
                <b className="text-stone-900">{WAY_NAME[way]}</b>: {wayState(way, view)}
              </li>
            ))}
          </ul>
        )}
      </NightPanel>
    </article>
  )
}

/** The belfry's arch against the evening sky, its beam and the roofs far below. */
const Tower = () => (
  <>
    <defs>
      <linearGradient id="bell-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2b3a5a" />
        <stop offset=".62" stopColor="#8a6a6a" />
        <stop offset="1" stopColor="#d99a5c" />
      </linearGradient>
      <linearGradient id="bell-stone" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8f8776" />
        <stop offset=".5" stopColor="#b7ae9b" />
        <stop offset="1" stopColor="#7d7565" />
      </linearGradient>
      <linearGradient id="bell-metal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7a5620" />
        <stop offset=".35" stopColor="#e2bd62" />
        <stop offset="1" stopColor="#6a4818" />
      </linearGradient>
    </defs>
    <rect x="-900" y="-400" width="2200" height="1200" fill="url(#bell-sky)" />
    <path d="M-900 262Q-400 240 0 266T600 256T1300 262V800H-900Z" fill="#3f5a66" />
    <path d="M-900 300L-500 280L-240 310L40 288L330 312L640 286L900 306L1300 290V800H-900Z" fill="#4a3a30" />
    {[-560, -420, -260, -110, 420, 560, 720, 880].map((x, i) => (
      <g key={x}>
        <path d={`M${x} ${300 - (i % 3) * 8}l44 -30l44 30v60h-88Z`} fill={i % 2 ? '#7a4632' : '#6a3f2c'} />
        <rect x={x + 34} y={312 - (i % 3) * 8} width="12" height="14" fill="#ffcf7a" />
      </g>
    ))}
    <path
      fillRule="evenodd"
      d="M20 -400H380V800H20ZM82 330V96Q82 -10 200 -10Q318 -10 318 96V330Z"
      fill="url(#bell-stone)"
    />
    <path d="M82 330V96Q82 -10 200 -10Q318 -10 318 96V330" fill="none" stroke="#5a5348" strokeWidth="6" />
    {[20, 80, 140, 200, 260, 320].map((y, i) => (
      <path
        key={y}
        d={`M20 ${y}H82M318 ${y}H380M${i % 2 ? 44 : 58} ${y}v60M${i % 2 ? 342 : 358} ${y}v60`}
        stroke="#6a6254"
        strokeWidth="2"
        opacity=".7"
      />
    ))}
    <rect x="20" y="330" width="360" height="500" fill="#9b927f" />
    <rect x="8" y="322" width="384" height="16" fill="#c4baa4" stroke="#5a5348" strokeWidth="2" />
    <rect x="70" y="62" width="260" height="20" fill="#4e321c" stroke="#2a180c" strokeWidth="2" />
  </>
)

const Bell = ({ tilt }: { tilt: number }) => (
  <g transform={`rotate(${-tilt} 200 84)`}>
    <path d="M188 78h24v18h-24Z" fill="#3a2a18" />
    <path d="M200 176v18" stroke="#2a180c" strokeWidth="7" strokeLinecap="round" />
    <circle cx="200" cy="198" r="10" fill="#3a2a18" />
    <path
      d="M200 92Q232 94 236 130Q240 164 260 180L262 190H138L140 180Q160 164 164 130Q168 94 200 92Z"
      fill="url(#bell-metal)"
      stroke="#3a2410"
      strokeWidth="3"
    />
    <path d="M160 142Q200 152 240 142M144 178Q200 190 256 178" fill="none" stroke="#5a3e14" strokeWidth="2.5" />
  </g>
)
