import { useRef } from 'react'
import type { WreckSize } from '../../data/wrecks.ts'
import type { Wreck } from '../../engine/wrecks.ts'
import { formatDays } from '../format.ts'
import { WRECK_TITLE } from './wreckText.ts'
import { PICK_CURSOR } from './cursors.ts'
import type { MapPoint } from './projection.ts'

type WreckMarkerProps = {
  size: WreckSize
  label: string
  at: MapPoint
  onHover: (isOver: boolean) => void
  /** A click, or a tap: `byTouch` so the first tap can show the note instead. */
  onSelect: (byTouch: boolean) => void
  /** Reach of a tap around the wreck, in map units. */
  hitRadius: number
}

const INK = '#2f1e0f'
const WALNUT = '#6b4423'
const OAK = '#9a6a3a'
const SAILCLOTH = '#eadcb4'

/** A boat's wreck is drawn smaller than a merchantman's. */
const SCALE = { boat: 0.3, merchant: 0.38 } as const satisfies Record<WreckSize, number>

/**
 * Wreckage drawn in the chart's own inks: a broken mast with a torn rag of
 * sail, loose planks and a barrel bobbing among ripples.
 */
export const WreckMarker = ({
  size,
  label,
  at,
  onHover,
  onSelect,
  hitRadius,
}: WreckMarkerProps) => {
  const scale = SCALE[size]
  const isTouch = useRef(false)
  return (
    <g
      transform={`translate(${at.x} ${at.y}) scale(${scale})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      className="outline-none"
      style={{ cursor: PICK_CURSOR }}
      onPointerDown={(event) => (isTouch.current = event.pointerType !== 'mouse')}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onHover(false)}
      // a tap focuses too: only keyboard focus shows the note here, the tap itself decides
      onFocus={() => !isTouch.current && onHover(true)}
      onBlur={() => onHover(false)}
      onClick={(event) => {
        event.stopPropagation()
        onSelect(isTouch.current)
      }}
    >
      <circle cy="-6" r={Math.max(24, hitRadius / scale)} fill="transparent" />
      {/* ripples round the wreckage */}
      <ellipse
        cx="0"
        cy="3"
        rx="26"
        ry="5"
        fill="none"
        stroke={INK}
        strokeWidth="1"
        opacity="0.35"
      />
      <ellipse cx="0" cy="3" rx="17" ry="3.2" fill={INK} opacity="0.15" />
      <g className="map-ship-rock" stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
        {/* loose planks */}
        <path d="M -24 2 L -6 -1 L -5 2.5 L -23 5.5 Z" fill={OAK} />
        <path d="M 8 4 L 24 1 L 24.5 4 L 8.5 7 Z" fill={WALNUT} />
        {/* the broken mast, leaning, with a yard and a torn rag of sail */}
        <path d="M -2 2 L 9 -30 L 12 -29 L 1.5 2.5 Z" fill={WALNUT} />
        <path d="M 9.5 -29 L 11.5 -35 L 13 -33 L 12 -28.5 Z" fill={OAK} />
        <path d="M -1 -22 L 22 -16" fill="none" strokeWidth="2" />
        <path
          d="M 1 -21 L 20 -16.5 C 18 -10 19 -6 15 -3 L 12 -7 L 8 -2 L 6 -8 L 2 -6 C 3 -12 0 -16 1 -21 Z"
          fill={SAILCLOTH}
        />
        {/* a barrel among the wreckage */}
        <ellipse cx="-12" cy="-3" rx="5.5" ry="6.5" fill={OAK} />
        <path d="M -17 -5 L -7 -5 M -17.3 -1 L -6.7 -1" fill="none" strokeWidth="1" />
      </g>
    </g>
  )
}

const HINT = {
  boat: 'Невеликий, але й там може знайтися бочка з товаром чи скриня з дукатами.',
  merchant:
    'Великий корабель: у трюмі може лишитися чимало товару, а в каюті капітана — скриня з дукатами.',
} as const satisfies Record<WreckSize, string>

/** What the wreckage might hold and how long it will stay afloat, in a chart note beside it. */
export const WreckTooltip = ({ wreck, day }: { wreck: Wreck; day: number }) => (
  <div className="rounded-md bg-[#f4e9cc] p-1 font-serif text-stone-800 shadow-xl shadow-black/40 ring-1 ring-amber-950/60">
    <div className="max-w-64 rounded-sm border border-amber-900/50 px-3 pt-1.5 pb-2">
      <p className="text-xs tracking-wide text-amber-900 uppercase">Уламки</p>
      <p className="text-base leading-tight font-bold text-stone-900">{WRECK_TITLE[wreck.size]}</p>
      <p className="mt-1 text-sm text-stone-700 italic">{HINT[wreck.size]}</p>
      <p className="mt-1 text-sm text-stone-700">
        Можуть бути: товари, дукати, порох, ліки, провіант.
      </p>
      <p className="mt-1 text-xs text-stone-600">
        Піде на дно приблизно за {formatDays(Math.max(1, wreck.sinksOn - day))}.
      </p>
      <p className="mt-1 text-xs text-stone-500">Клікни, щоб пливти туди.</p>
    </div>
  </div>
)
