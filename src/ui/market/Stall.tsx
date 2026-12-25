import { memo, useMemo, type ReactNode } from 'react'
import type { GoodId } from '../../data/goods.ts'
import type { PortId } from '../../data/ports.ts'
import { GoodDrawing } from '../GoodIcon.tsx'
import { keeperLook } from '../people/cast.ts'
import { Figure } from '../people/Person.tsx'
import type { StockLevel } from './marketRules.ts'

/** Awnings in the map's own inks, one after another along the row. */
const AWNINGS = ['#8a3a1e', '#5f6b34', '#3f5a66', '#b0813a', '#6a3f52'] as const

const INK = '#2a180c'

/** Where goods stand on the counter for each level of stock, the back ones first. */
const HEAPS = {
  0: [],
  1: [[128, 92]],
  2: [
    [126, 66],
    [106, 92],
    [146, 92],
  ],
  3: [
    [126, 42],
    [106, 66],
    [146, 66],
    [86, 92],
    [122, 94],
    [156, 92],
  ],
} as const satisfies Record<StockLevel, readonly (readonly [number, number])[]>

/** The merchant of one stall: the same face every time the captain comes. */
export const Merchant = memo(
  ({ stall, portId, isSmall = false, className = '' }: { stall: string; portId: PortId; isSmall?: boolean; className?: string }) => {
    const look = useMemo(() => keeperLook(`${stall}/${portId}`, portId), [stall, portId])
    return <Figure look={look} isSmall={isSmall} className={className} />
  },
)

const scallops = Array.from({ length: 8 }, (_, i) => i)

type StallFrameProps = {
  stall: string
  portId: PortId
  index: number
  /** What lies on the counter, drawn on the stall's own board of 200 by 190. */
  children: ReactNode
}

/** A market stall with its merchant, awning and counter. */
export const StallFrame = memo(({ stall, portId, index, children }: StallFrameProps) => {
  const color = AWNINGS[index % AWNINGS.length] ?? AWNINGS[0]
  return (
    <span className="stall-art" aria-hidden="true">
      <svg viewBox="0 0 200 190">
        <ellipse cx="100" cy="183" rx="98" ry="7" fill={INK} opacity=".35" />
        <path d="M16 34H184V130H16Z" fill="#3a2617" />
        <path d="M16 34H184V66H16Z" fill={INK} opacity=".45" />
      </svg>
      <span className="stall-merchant">
        <Merchant stall={stall} portId={portId} isSmall />
      </span>
      <svg viewBox="0 0 200 190">
        <path d="M14 30H22V184H14ZM178 30H186V184H178Z" fill="#7a4a22" stroke={INK} strokeWidth="1.4" />
        <g className="stall-goods">{children}</g>
        <path d="M6 132H194V144H6Z" fill="#c9965a" stroke={INK} strokeWidth="1.6" />
        <path d="M11 144H189V182H11Z" fill="#94602f" stroke={INK} strokeWidth="1.6" />
        <path d="M11 157H189M11 170H189" stroke={INK} strokeWidth="1" opacity=".45" />
        <g className="stall-awning" stroke={INK} strokeWidth="1.4">
          {scallops.map((i) => (
            <path
              key={i}
              d={`M${16 + i * 21} 4H${37 + i * 21}L${24 * (i + 1) + 4} 38Q${24 * i + 16} 54 ${24 * i + 4} 38Z`}
              fill={i % 2 === 0 ? color : '#efe1bd'}
            />
          ))}
        </g>
      </svg>
    </span>
  )
})

/** A good heaped on the counter: the more the port holds, the higher. */
export const GoodHeap = memo(({ goodId, level }: { goodId: GoodId; level: StockLevel }) => (
  <>
    {HEAPS[level].map(([x, y]) => (
      <GoodDrawing key={`${x}/${y}`} goodId={goodId} transform={`translate(${x - 22} ${y}) scale(.92)`} />
    ))}
  </>
))
