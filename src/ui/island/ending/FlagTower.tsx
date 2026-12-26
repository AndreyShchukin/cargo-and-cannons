import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { TowerEndingId } from '../../../data/endings.ts'
import { towerFlags } from '../../../state/endings.ts'
import type { GameState } from '../../../state/game.ts'
import { Figure } from '../../people/Person.tsx'
import type { FigureLook } from '../../people/figure.ts'
import { ShipFigure } from '../../ships/shipFigure.tsx'
import { NPC_LOOKS } from '../../ships/shipLooks.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../../theme.ts'
import towerUrl from '../art/tower.svg?url'
import { RESIDENT_LOOKS } from '../islandLooks.ts'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT, NightPanel } from '../night/NightPanel.tsx'
import {
  COUNCIL_ON,
  FLAG_BUTTON,
  FLAG_NAME,
  FLAG_TEXT,
  NO_BLACK_FLAG,
  TOWER_LINE,
} from './endingText.ts'
import { Flag, FoldedBell, FoldedFlag, Lantern } from './Flag.tsx'
import '../night/night.css'

/** The tower's painting reaches past what every screen shows. */
const PAINTING = { x: -300, y: -300, width: 2100, height: 1170 } as const

const POLE = 700

/** Where the flag is tied on, how high it flies, and from where up it is let go for good. */
const FOOT = 300
const TOP = 60
const ENOUGH = 110

const FLAG_SCALE = 5.2

/** The things on the parapet, each with a box to touch; a phone held upright sees from 465 to 935. */
const THING_AT: Record<TowerEndingId, number> = { pirate: 535, free: 700, ghost: 865 }

const SQUADRON = [
  { x: 930, scale: 1.4 },
  { x: 1010, scale: 1.1 },
  { x: 850, scale: 1 },
] as const

/** Time to watch the flag go up, or the light go out. */
const RAISING_MS = 1700

type FlagTowerProps = {
  game: GameState
  onRaise: (kind: TowerEndingId) => void
}

/** Dawn on the town hall's tower: a flag to choose and to pull up with one's own hand. */
export const FlagTower = ({ game, onRaise }: FlagTowerProps) => {
  const flags = towerFlags(game)
  const [picked, setPicked] = useState<TowerEndingId>('free')
  const [lift, setLift] = useState(0)
  const [isRaised, setRaised] = useState(false)
  /** Which voice of the council speaks; undefined while Ilse waits for a choice. */
  const [voice, setVoice] = useState<number>()
  const from = useRef<number | undefined>(undefined)
  const picture = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (!isRaised) return
    const timer = window.setTimeout(() => onRaise(picked), RAISING_MS)
    return () => window.clearTimeout(timer)
    // The flag goes up once; a new callback must not start it over.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isRaised])
  const yOf = (event: PointerEvent): number => {
    const matrix = picture.current?.getScreenCTM()
    return matrix ? (event.clientY - matrix.f) / matrix.d : 0
  }
  const pick = (kind: TowerEndingId) => {
    setPicked(kind)
    setVoice(undefined)
    setLift(0)
  }
  const letGo = () => {
    if (from.current === undefined) return
    from.current = undefined
    if (lift >= FOOT - TOP - ENOUGH) setRaised(true)
    else setLift(0)
  }
  const y = isRaised ? TOP : FOOT - lift
  const voices = COUNCIL_ON[picked]
  const line = (voice !== undefined && voices[voice % voices.length]) || TOWER_LINE
  return (
    <article className={NIGHT_SCREEN}>
      <div className={`relative overflow-hidden bg-[#b0a794] ${NIGHT_PICTURE}`}>
        <svg
          ref={picture}
          viewBox="465 -30 470 600"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="group"
          aria-label="Вежа ратуші на світанку"
        >
          <image href={towerUrl} {...PAINTING} />
          {SQUADRON.map(({ x, scale }) => (
            <g key={x} transform={`translate(${x} 308) scale(${scale})`} opacity=".7">
              <ShipFigure type="galleon" look={NPC_LOOKS.navy} />
            </g>
          ))}
          <FigureIn look={RESIDENT_LOOKS.beatris} x={40} />
          <FigureIn look={RESIDENT_LOOKS.tome} x={1050} />
          <rect x="-300" y="456" width="2100" height="26" fill="#cbc2ae" />
          <path d={`M${POLE} 560V-280`} stroke="#3a2414" strokeWidth="15" />
          <path d={`M${POLE - 3} 560V-280`} stroke="#8a6440" strokeWidth="5" />
          <path d={`M${POLE + 13} -280V456`} stroke="#d8c8a0" strokeWidth="2.4" />
          {picked !== 'ghost' && (
            <g
              className={`touch-none ${isRaised ? 'night-flag' : 'cursor-grab active:cursor-grabbing'}`}
              style={{ transform: `translate(${POLE + 8}px, ${y}px) scale(${FLAG_SCALE})` }}
              onPointerDown={(event) => {
                if (isRaised) return
                from.current = yOf(event)
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={(event) => {
                if (from.current === undefined) return
                setLift(Math.max(0, Math.min(FOOT - TOP, from.current - yOf(event))))
              }}
              onPointerUp={letGo}
              onPointerCancel={() => {
                from.current = undefined
                setLift(0)
              }}
            >
              <Flag kind={picked} />
            </g>
          )}
          {flags.map((kind) => (
            <Thing
              key={kind}
              kind={kind}
              isPicked={picked === kind}
              isOut={kind === 'ghost' && picked === 'ghost' && isRaised}
              isOff={isRaised}
              onPick={() => pick(kind)}
            />
          ))}
        </svg>
        <p className="absolute top-2 left-1/2 -translate-x-1/2 rounded border border-[#b89a6a] bg-[#f6ecd6] px-3 py-1 font-serif text-base font-bold whitespace-nowrap text-[#3f2c1a] shadow-md short:text-sm">
          {isRaised
            ? picked === 'ghost'
              ? 'Світло гасне'
              : 'Прапор угорі'
            : picked === 'ghost'
              ? 'Торкнися кнопки, щоб погасити'
              : 'Потягни прапор угору'}
        </p>
      </div>
      <NightPanel
        who={line.who}
        line={line.text}
        action={
          <>
            <button
              type="button"
              disabled={isRaised}
              onClick={() => setRaised(true)}
              className={`${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap disabled:opacity-60`}
            >
              {FLAG_BUTTON[picked]}
            </button>
            <button
              type="button"
              disabled={isRaised}
              onClick={() => setVoice(voice === undefined ? 0 : voice + 1)}
              className={`${INK_BUTTON} min-h-11 w-full whitespace-nowrap`}
            >
              Що думає рада
            </button>
          </>
        }
      >
        <p className={NIGHT_TEXT}>
          <b>{FLAG_NAME[picked].name}.</b> {FLAG_TEXT[picked].gives} {FLAG_TEXT[picked].takes}
        </p>
        <p className="text-sm text-stone-600">
          Вибір назавжди.
          {!flags.includes('pirate') && ` ${NO_BLACK_FLAG}`}
        </p>
      </NightPanel>
    </article>
  )
}

/** Somebody standing at the parapet, inside the painting. */
const FigureIn = ({ look, x }: { look: FigureLook; x: number }) => (
  <svg x={x} y="118" width="310" height="434" viewBox="0 0 400 560" className="short:hidden">
    <Figure look={look} />
  </svg>
)

type ThingProps = {
  kind: TowerEndingId
  isPicked: boolean
  isOut: boolean
  isOff: boolean
  onPick: () => void
}

/** Something on the parapet to choose by touch, its name on the wall under it. */
const Thing = ({ kind, isPicked, isOut, isOff, onPick }: ThingProps) => {
  const { name, short } = FLAG_NAME[kind]
  return (
    <g
      role="button"
      tabIndex={isOff ? -1 : 0}
      aria-label={name}
      aria-pressed={isPicked}
      transform={`translate(${THING_AT[kind]} 458)`}
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[#e8c66e]"
      onClick={isOff ? undefined : onPick}
      onKeyDown={(event) => {
        if (isOff || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onPick()
      }}
    >
      <path d="M-76 -90H76V74H-76Z" fill="transparent" />
      {kind === 'free' && !isPicked && <FoldedBell />}
      {kind === 'pirate' && !isPicked && <FoldedFlag />}
      {kind === 'ghost' && <Lantern isOut={isOut} />}
      <rect
        x="-74"
        y="24"
        width="148"
        height="44"
        fill={isPicked ? '#5a3a20' : '#f6ecd6'}
        stroke={isPicked ? '#e2bd62' : '#b89a6a'}
        strokeWidth="2.5"
      />
      <text
        y="54"
        textAnchor="middle"
        className="font-serif font-bold"
        fontSize="25"
        fill={isPicked ? '#f6ecd6' : '#3f2c1a'}
      >
        {short}
      </text>
    </g>
  )
}
