import { PICK_CURSOR } from './cursors.ts'
import { MAP_INK } from './palette.ts'
import type { MapPoint } from './projection.ts'

/** A hunted pirate out of sight, as the map shows where she was last seen. */
export type LastSeen = {
  id: string
  at: MapPoint
  /** «Морський вовк» */
  name: string
  /** «сьогодні», «3 дні тому» */
  when: string
}

type LastSeenMarkProps = LastSeen & {
  /** Map units per screen pixel, so the note reads the same at any zoom. */
  unitsPerPixel: number
  /** Reach of a tap around the mark, in map units. */
  hitRadius: number
  onSelect: () => void
}

/** Text size of the note, in screen pixels. */
const NOTE_PX = 12

/**
 * Where a hunted pirate was last seen: a small black pennant inside a dashed
 * ring, with her name and how long ago. A click sets course there.
 */
export const LastSeenMark = ({
  at,
  name,
  when,
  unitsPerPixel,
  hitRadius,
  onSelect,
}: LastSeenMarkProps) => {
  const size = NOTE_PX * unitsPerPixel
  const label = `${name}: бачили тут ${when}`
  return (
    <g
      transform={`translate(${at.x} ${at.y})`}
      role="button"
      tabIndex={0}
      aria-label={`${label}. Плисти сюди`}
      className="outline-none"
      style={{ cursor: PICK_CURSOR }}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect()
      }}
    >
      <circle r={hitRadius} fill="transparent" />
      <g transform={`scale(${size / 12})`} pointerEvents="none">
        <circle r="9" fill="none" stroke={MAP_INK.red} strokeWidth="1" strokeDasharray="2.5 2" />
        <path d="M-2 5 L-2 -6" stroke={MAP_INK.brown} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M-2 -6 L5 -4 L-2 -1.5 Z" fill="#2f1e0f" />
      </g>
      <text
        y={-size * 1.15}
        textAnchor="middle"
        fontSize={size}
        fontStyle="italic"
        fill={MAP_INK.red}
        stroke={MAP_INK.paper}
        strokeWidth={size * 0.25}
        strokeLinejoin="round"
        paintOrder="stroke"
        pointerEvents="none"
      >
        {name} · {when}
      </text>
    </g>
  )
}
