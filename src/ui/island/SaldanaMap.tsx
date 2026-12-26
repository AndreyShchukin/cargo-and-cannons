import { useRef, useState, type PointerEvent } from 'react'
import { PORT_POSITIONS } from '../../data/map.ts'
import { ISLAND_POSITION } from '../../data/island.ts'
import {
  FALSE_TRAIL_IDS,
  FALSE_TRAILS,
  TRACES_IN_ALL,
  type FalseTrailId,
} from '../../data/saldana.ts'
import { canSendAstray, ringOf, type Saldana, type Trace } from '../../engine/saldana.ts'
import type { Secrecy } from '../../engine/secrecy.ts'
import { formatAmount, formatDays } from '../format.ts'
import { project, type MapPoint } from '../map/projection.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import chartUrl from './art/chart.svg?url'
import { Chip, Quote } from './IslandParts.tsx'
import { awayText, mapLine, nextPinText, pinText, TRAIL_NAME, trailText } from './saldanaText.ts'
import { WideStage } from './WideStage.tsx'

/** The part of the world his chart shows, in the units of the game's own map. */
const CHART = { x: 1552, y: 842, w: 1080, h: 480 } as const

const onChart = (at: MapPoint): MapPoint => ({ x: at.x - CHART.x, y: at.y - CHART.y })

/** Ports off the chart are pinned to its edge, this far in. */
const EDGE = 26

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value))

const ISLAND_AT = onChart(project(ISLAND_POSITION))

/** He is close, but never quite right. */
const RING_AT = { x: ISLAND_AT.x - 16, y: ISLAND_AT.y - 10 }

/** Chart units per mile, for the width of the circle. */
const PER_MILE = 0.275

const TRAIL_AT = Object.fromEntries(
  FALSE_TRAIL_IDS.map((id) => [id, onChart(project(FALSE_TRAILS[id].at))]),
) as Record<FalseTrailId, MapPoint>

/** Where the course told at the table leads: open water, west of the Canaries. */
const NOWHERE = { x: 560, y: 268 }

/** Where the false pin lies until it is used. */
const PIN_REST = { x: 560, y: 318 }

/** The false pin sticks when it is let go this near to a mark. */
const REACH = 80

/** Pins from the same port stand side by side. */
const pinsOf = (traces: readonly Trace[]): (MapPoint & { trace: Trace })[] =>
  traces.map((trace, index) => {
    const at = onChart(project(PORT_POSITIONS[trace.portId]))
    const before = traces.slice(0, index).filter(({ portId }) => portId === trace.portId).length
    return {
      trace,
      x: clamp(at.x, EDGE, CHART.w - EDGE) + before * 20,
      y: clamp(at.y, EDGE + 20, CHART.h - EDGE) + before * 9,
    }
  })

type Picked = { kind: 'pin'; index: number } | { kind: 'trail'; id: FalseTrailId }

type SaldanaMapProps = {
  saldana: Saldana
  secrecy: Secrecy
  day: number
  gold: number
  onLay: (id: FalseTrailId) => void
  onLetters: () => void
}

/** Don Enrique's own chart, copied for the captain: what he knows, and where he could be sent instead. */
export const SaldanaMap = ({ saldana, secrecy, day, gold, onLay, onLetters }: SaldanaMapProps) => {
  const [picked, setPicked] = useState<Picked>()
  const { traces, away } = saldana
  const ring = ringOf(saldana)
  const trail =
    picked?.kind === 'trail' && canSendAstray(saldana, picked.id) ? picked.id : undefined
  const pin = picked?.kind === 'pin' ? traces[picked.index] : undefined
  const canLay = FALSE_TRAIL_IDS.some((id) => canSendAstray(saldana, id))
  return (
    <article className="-mx-3 -my-3 flex min-h-0 flex-1 flex-col sm:-mx-5 sm:-my-4 short:-mx-3! short:-my-2! short:flex-row!">
      <WideStage
        width={CHART.w}
        height={CHART.h}
        start={RING_AT.x}
        className="min-h-72 w-full flex-1 bg-[#d9c492] sm:aspect-[1080/480] sm:max-h-[calc(100dvh-19rem)] sm:flex-none short:aspect-auto! short:max-h-none! short:min-h-0! short:w-[62%]! short:flex-none!"
      >
        {(scale) => (
          <Chart
            saldana={saldana}
            day={day}
            scale={scale}
            picked={picked}
            trail={trail}
            onPick={setPicked}
          />
        )}
      </WideStage>
      <div className="flex shrink-0 flex-col gap-2.5 border-t-2 border-[#8a6440] px-3 py-3 font-sans sm:px-5 short:min-w-0 short:flex-1 short:overflow-y-auto short:border-t-0 short:border-l-2 short:py-2">
        <ul className="flex gap-1.5 text-sm sm:text-base short:flex-wrap short:text-sm!">
          <Chip>
            Слідів{' '}
            <b>
              {traces.length} з {TRACES_IN_ALL}
            </b>
          </Chip>
          {ring !== undefined && (
            <Chip>
              <span className="max-sm:hidden">Коло </span>
              <b>{ring} миль</b>
            </Chip>
          )}
          <Chip>{nextPinText(saldana, secrecy, day)}</Chip>
        </ul>
        <div
          aria-live="polite"
          className="flex min-h-[11rem] flex-1 flex-col gap-2.5 sm:min-h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-5 short:min-h-0! short:flex-col! short:items-stretch! short:justify-start! short:gap-2!"
        >
          {trail ? (
            <>
              <p className="text-[15px] leading-snug text-stone-800 sm:text-base short:text-sm!">
                {trailText(trail)}
              </p>
              <button
                type="button"
                onClick={() => {
                  onLay(trail)
                  setPicked(undefined)
                }}
                disabled={gold < FALSE_TRAILS[trail].price}
                className={`${SEAL_BUTTON} mt-auto min-h-11 shrink-0 whitespace-nowrap sm:mt-0 short:mt-auto!`}
              >
                {gold < FALSE_TRAILS[trail].price
                  ? `Бракує: треба ${formatAmount(FALSE_TRAILS[trail].price)}`
                  : `Послати туди, ${formatAmount(FALSE_TRAILS[trail].price)} дукатів`}
              </button>
            </>
          ) : (
            <>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Quote line={mapLine(saldana)} />
                <p className="text-[15px] leading-snug text-stone-700 short:text-sm!">
                  {pin
                    ? pinText(pin, day)
                    : away
                      ? awayText(saldana, day)
                      : canLay
                        ? 'Перетягни зелену шпильку до пунктирного кола, і він попливе шукати туди.'
                        : traces.length === 0
                          ? 'Копію цієї мапи тобі продає його писар. Кожен слід на ній лишаєш ти.'
                          : 'Торкнися шпильки, щоб згадати, звідки вона.'}
                </p>
              </div>
              {saldana.lettersRead > 0 && (
                <button
                  type="button"
                  onClick={onLetters}
                  className={`${INK_BUTTON} mt-auto min-h-11 shrink-0 px-5! whitespace-nowrap sm:mt-0 short:mt-auto!`}
                >
                  Його листи
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  )
}

type ChartProps = {
  saldana: Saldana
  day: number
  scale: number
  picked: Picked | undefined
  trail: FalseTrailId | undefined
  onPick: (picked: Picked | undefined) => void
}

const Chart = ({ saldana, day, scale, picked, trail, onPick }: ChartProps) => {
  const stage = useRef<HTMLDivElement>(null)
  /** Where the false pin is held, while it is held. */
  const [held, setHeld] = useState<MapPoint>()
  const { traces, away, spent } = saldana
  const pins = pinsOf(traces)
  const ring = ringOf(saldana)
  const open = FALSE_TRAIL_IDS.filter((id) => canSendAstray(saldana, id))
  const nearest = (at: MapPoint): FalseTrailId | undefined =>
    open.find((id) => Math.hypot(TRAIL_AT[id].x - at.x, TRAIL_AT[id].y - at.y) <= REACH)
  const aim = held && nearest(held)
  const move = ({ clientX, clientY }: PointerEvent): MapPoint => {
    const box = stage.current?.getBoundingClientRect()
    return box ? { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale } : PIN_REST
  }
  const loose = held ?? (trail ? TRAIL_AT[trail] : PIN_REST)
  const shipAt = away && (away.to === 'course' ? NOWHERE : TRAIL_AT[away.to])
  return (
    <div ref={stage} className="absolute inset-0 select-none">
      <img src={chartUrl} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      <svg
        viewBox={`0 0 ${CHART.w} ${CHART.h}`}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {ring !== undefined && <Rings miles={ring} />}
        {pins.map(({ x, y }, index) => (
          <Thread key={index} from={{ x, y }} radius={((ring ?? 0) * PER_MILE) / 2} />
        ))}
        {FALSE_TRAIL_IDS.map((id) => (
          <TrailMark
            key={id}
            at={TRAIL_AT[id]}
            isOpen={open.includes(id)}
            isCrossed={spent.includes(id) && away?.to !== id}
            isLit={trail === id || aim === id}
          />
        ))}
        {pins.map(({ x, y }, index) => (
          <Pin
            key={index}
            at={{ x, y }}
            color="#8a3a28"
            isLit={picked?.kind === 'pin' && picked.index === index}
          />
        ))}
        {shipAt && <LostShip at={shipAt} />}
      </svg>
      {pins.map(({ trace, x, y }, index) => (
        <button
          key={index}
          type="button"
          aria-label={`Шпилька ${index + 1}: ${pinText(trace, day)}`}
          aria-pressed={picked?.kind === 'pin' && picked.index === index}
          onClick={() => onPick({ kind: 'pin', index })}
          className="absolute h-11 w-11 -translate-x-1/2 -translate-y-[80%] cursor-pointer rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[#8a3a28]"
          style={{ left: x * scale, top: y * scale }}
        />
      ))}
      {open.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={trail === id}
          onClick={() => onPick({ kind: 'trail', id })}
          className="group absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer justify-center outline-none"
          style={{ left: TRAIL_AT[id].x * scale, top: TRAIL_AT[id].y * scale }}
        >
          <span
            className={`absolute rounded-sm border px-2 py-0.5 font-serif text-[15px] font-bold whitespace-nowrap shadow group-focus-visible:ring-4 group-focus-visible:ring-[#e8c66e] ${
              id === 'capeVerde'
                ? 'top-1/2 left-[calc(50%+1.7rem)] -translate-y-1/2'
                : 'top-[calc(50%+1.6rem)]'
            } ${
              trail === id || aim === id
                ? 'border-[#e2bd62] bg-[#5a3a20] text-[#f6ecd6]'
                : 'border-[#b89a6a] bg-[#f6ecd6] text-[#3f2c1a]'
            }`}
          >
            {TRAIL_NAME[id]}, {formatDays(FALSE_TRAILS[id].days)}
          </span>
        </button>
      ))}
      {open.length > 0 && (
        <span
          aria-hidden="true"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            setHeld(move(event))
          }}
          onPointerMove={(event) => held && setHeld(move(event))}
          onPointerUp={(event) => {
            const id = nearest(move(event))
            setHeld(undefined)
            onPick(id && { kind: 'trail', id })
          }}
          onPointerCancel={() => setHeld(undefined)}
          className={`absolute flex h-14 w-14 -translate-x-1/2 -translate-y-[78%] touch-none items-end justify-center ${
            held ? 'cursor-grabbing' : 'cursor-grab'
          } ${held || trail ? '' : 'island-loose-pin'}`}
          style={{ left: loose.x * scale, top: loose.y * scale }}
        >
          <svg viewBox="-16 -32 32 34" className="h-full w-full overflow-visible">
            <PinShape color="#6f7a45" />
          </svg>
        </span>
      )}
    </div>
  )
}

const PinShape = ({ color }: { color: string }) => (
  <>
    <ellipse cx="4" cy="1" rx="7" ry="2" fill="#2a1408" opacity="0.35" />
    <path d="M0 0L4 -17" stroke="#8d8474" strokeWidth="2" strokeLinecap="round" />
    <circle cx="5" cy="-21" r="6.5" fill={color} />
    <circle cx="3" cy="-23" r="2" fill="#fff" opacity="0.5" />
  </>
)

const Pin = ({ at, color, isLit }: { at: MapPoint; color: string; isLit: boolean }) => (
  <g transform={`translate(${at.x} ${at.y}) scale(1.15)`}>
    {isLit && (
      <circle cx="5" cy="-21" r="11" fill="none" stroke="#f6ecd6" strokeWidth="3" opacity="0.95" />
    )}
    <PinShape color={color} />
  </g>
)

/** The circles he drew before, and the one he believes in now. */
const Rings = ({ miles }: { miles: number }) => (
  <g>
    {[600, 450, 300, 200]
      .filter((each) => each > miles)
      .map((each) => (
        <circle
          key={each}
          cx={RING_AT.x - (each - miles) * 0.09}
          cy={RING_AT.y + (each - miles) * 0.05}
          r={(each * PER_MILE) / 2}
          fill="none"
          stroke="#5a3a20"
          strokeDasharray="5 4"
          opacity="0.5"
        />
      ))}
    <circle
      cx={RING_AT.x}
      cy={RING_AT.y}
      r={(miles * PER_MILE) / 2}
      fill="#8a3a28"
      fillOpacity="0.13"
      stroke="#8a3a28"
      strokeWidth="2.2"
    />
  </g>
)

/** The line from a pin to the edge of the circle. */
const Thread = ({ from, radius }: { from: MapPoint; radius: number }) => {
  const dx = RING_AT.x - from.x
  const dy = RING_AT.y - from.y
  const share = 1 - radius / Math.hypot(dx, dy)
  return (
    <path
      d={`M${from.x} ${from.y}l${dx * share} ${dy * share}`}
      stroke="#8a3a28"
      strokeWidth="1.3"
      opacity="0.85"
    />
  )
}

type TrailMarkProps = { at: MapPoint; isOpen: boolean; isCrossed: boolean; isLit: boolean }

const TrailMark = ({ at, isOpen, isCrossed, isLit }: TrailMarkProps) => (
  <g transform={`translate(${at.x} ${at.y})`}>
    {isOpen && (
      <circle
        r="20"
        fill={isLit ? '#6f7a45' : '#f6ecd6'}
        fillOpacity={isLit ? 0.35 : 0.5}
        stroke={isLit ? '#4d5630' : '#5a3a20'}
        strokeWidth={isLit ? 2.6 : 1.8}
        strokeDasharray="5 4"
      />
    )}
    {isCrossed && (
      <path
        d="M-16 -11L16 11M16 -11L-16 11"
        stroke="#8a3a28"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />
    )}
  </g>
)

/** His ship, looking for the island where there is none. */
const LostShip = ({ at }: { at: MapPoint }) => (
  <g transform={`translate(${at.x} ${at.y})`}>
    <circle r="26" fill="#f6ecd6" fillOpacity="0.6" stroke="#4d5630" strokeWidth="2.2" />
    <g className="island-lost-ship" strokeLinejoin="round" stroke="#3a2414" strokeWidth="1.2">
      <path d="M-15 5H15L10 13H-10Z" fill="#6b4526" />
      <path d="M-7 5V-14M4 5V-18" fill="none" strokeWidth="1.6" />
      <path d="M-13 -11Q-5 -8 -2 -11V1Q-7 4 -13 1Z" fill="#efe3c4" />
      <path d="M-2 -15Q7 -11 11 -15V0Q5 3 -1 0Z" fill="#efe3c4" />
    </g>
  </g>
)
