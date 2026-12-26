import { memo, useId, type ReactNode } from 'react'
import { SHIP_TYPES, type ShipTypeId } from '../../data/ships.ts'
import { BUILDS, type Build, type Mast } from './shipBuilds.ts'
import { PLAYER_LOOK, usePlayerLook, type ShipLook } from './shipLooks.ts'

const INK = '#2f1e0f'
/** Thin rigging lines: drawn in ink, but faint, so they read as rope. */
const ROPE = { stroke: INK, strokeWidth: 0.28, opacity: 0.55, fill: 'none' } as const
/** Lit stern windows and lanterns. */
const LAMP = '#f0cf7a'
const KEEL = 2.4

type Point = readonly [number, number]
const at = ([x, y]: Point): string => `${round(x)} ${round(y)}`
const round = (n: number): number => Math.round(n * 100) / 100

/** Height of the main deck's rail at x: lowest amidships, rising toward both ends. */
const sheerY = (b: Build, x: number): number => -b.deck - b.sheer * (x / b.half) ** 2

/** How high the hull stands at x: on a castle, its roof; elsewhere the main deck. */
const standAt = (b: Build, x: number): number => {
  if (x < -b.half + b.stern.length) return b.stern.height
  if (x > b.half - b.bow.length) return b.bow.height
  return b.deck
}

/** The fore end of the hull: where the bow's top corner stands and how the stem runs down. */
const stemPath = (b: Build): { top: Point; down: string; foot: Point } => {
  const h = -b.bow.height
  const { half } = b
  switch (b.stem) {
    case 'round':
      return {
        top: [half + 1.2, h - 0.4],
        down: `Q ${half + 3.4} ${-b.deck * 0.25} ${half - 2.5} 2`,
        foot: [half - 2.5, 2],
      }
    case 'beak':
      return {
        top: [half + 1, h - 0.3],
        down: `Q ${half + 1.8} ${-b.deck * 0.3} ${half - 1.5} 1.9`,
        foot: [half - 1.5, 1.9],
      }
    case 'raked':
      return {
        top: [half + 4.5, h - 1.6],
        down: `L ${half - 3} 1.9`,
        foot: [half - 3, 1.9],
      }
    case 'spur':
      return {
        top: [half + 3, h - 0.8],
        down: `L ${half - 2} 1.7`,
        foot: [half - 2, 1.7],
      }
    case 'ram':
      return {
        top: [half + 0.6, h],
        down: `L ${half + 1} -1.2 L ${half + 6.5} -0.4 L ${half + 0.8} 0.9 L ${half - 1} 1.8`,
        foot: [half - 1, 1.8],
      }
    case 'bluff':
      return {
        top: [half + 2.2, h - 1],
        down: `L ${half + 0.6} ${-b.deck * 0.2} Q ${half - 0.5} 1.6 ${half - 3} 1.8`,
        foot: [half - 3, 1.8],
      }
    case 'castle':
      return {
        top: [half + 4.5, h - 0.6],
        down: `L ${half + 3.6} ${h + 1.6} L ${half + 0.6} ${-b.deck + 0.6} Q ${half + 1.2} ${-b.deck * 0.2} ${half - 2} 2`,
        foot: [half - 2, 2],
      }
    case 'plain':
      return {
        top: [half + 3, h - 0.6],
        down: `L ${half} ${KEEL - 0.8}`,
        foot: [half, KEEL - 0.8],
      }
  }
}

/** The aft end: the stern's top corner and how the stern post runs up from the keel. */
const sternPath = (b: Build): { top: Point; up: string } => {
  const h = -b.stern.height
  const { half } = b
  switch (b.sternStyle) {
    case 'round':
      return {
        top: [-half + 0.6, h],
        up: `Q ${-half - 4} ${-b.deck * 0.35} ${-half - 0.6} ${-b.deck - 0.4} L ${-half + 0.6} ${h}`,
      }
    case 'overhang':
      return {
        top: [-half - 3.2, h - 0.8],
        up: `Q ${-half - 0.5} ${-b.deck * 0.3} ${-half - 3.2} ${h - 0.8}`,
      }
    case 'transom':
      return {
        top: [-half - 1, h],
        up: `L ${-half - 0.6} ${-b.deck * 0.4} L ${-half - 1} ${h}`,
      }
  }
}

/** The hull in profile, castles and all, drawn as one shape. */
const hullOutline = (b: Build): string => {
  const { half, stern, bow } = b
  const stemShape = stemPath(b)
  const sternShape = sternPath(b)
  const sternEnd = -half + stern.length
  const bowStart = half - bow.length
  const waistAft = sternEnd + 0.7
  const waistFore = bowStart - 0.7
  return [
    `M ${at(sternShape.top)}`,
    `Q ${round(-half + stern.length * 0.5)} ${round(-stern.height - 0.5)} ${round(sternEnd)} ${round(-stern.height + 0.2)}`,
    `L ${round(waistAft)} ${round(sheerY(b, waistAft))}`,
    `Q 0 ${round(-b.deck + b.sheer * 0.25)} ${round(waistFore)} ${round(sheerY(b, waistFore))}`,
    `L ${round(bowStart)} ${round(-bow.height + 0.2)}`,
    `Q ${round(half - bow.length * 0.4)} ${round(-bow.height - 0.4)} ${at(stemShape.top)}`,
    stemShape.down,
    `Q 0 ${KEEL + 1.4} ${round(-half + 2.6)} ${KEEL - 0.2}`,
    sternShape.up,
    'Z',
  ].join(' ')
}

/** Lines running the length of the hull at a fixed drop below the rail, run on past both ends. */
const strake = (b: Build, drop: number, from = -b.half, to = b.half): string => {
  const aft = Math.max(from, -b.half)
  const fore = Math.min(to, b.half)
  const yAft = round(sheerY(b, aft) + drop)
  const yFore = round(sheerY(b, fore) + drop)
  return `M ${round(from)} ${yAft} L ${round(aft)} ${yAft} Q 0 ${round(-b.deck + b.sheer * 0.25 + drop)} ${round(fore)} ${yFore} L ${round(to)} ${yFore}`
}

/** Planking, wales and the tarred bottom: what makes a hull read as built of wood. */
const HullDetail = ({ b, look }: { b: Build; look: ShipLook }) => {
  const lower = Math.min(b.deck - 0.8, 3.2)
  const left = -b.half - 6
  const right = b.half + 9
  return (
    <g fill="none" strokeLinecap="round">
      <path
        d={`M ${left} -0.5 Q 0 0.4 ${right} -0.7 V 6 H ${left} Z`}
        fill={look.hullDark}
        stroke="none"
        opacity="0.85"
      />
      <path d={strake(b, lower, left, right)} stroke={look.hullDark} strokeWidth="0.9" />
      <path d={strake(b, 1.4, left, right)} stroke={look.hullDark} strokeWidth="0.6" />
      {[0.45, 0.72].map((k) => (
        <path
          key={k}
          d={strake(b, 1.4 + (lower - 1.4) * k, left, right)}
          stroke={INK}
          strokeWidth="0.22"
          opacity="0.35"
        />
      ))}
      {[lower + 1.3, lower + 2.4].map((drop) => (
        <path
          key={drop}
          d={strake(b, drop, left, right)}
          stroke={INK}
          strokeWidth="0.22"
          opacity="0.35"
        />
      ))}
      <path
        d={strake(b, 0.45, left, right)}
        stroke={look.trim ?? look.hullDark}
        strokeWidth="0.6"
      />
    </g>
  )
}

/** Raised castles get their own rail line, planking and, aft, the cabin windows. */
const Castles = ({ b, look }: { b: Build; look: ShipLook }) => {
  const { half, stern, bow } = b
  const rail = look.trim ?? look.hullDark
  const sternEnd = -half + stern.length
  const aftX =
    b.sternStyle === 'overhang' ? -half - 2 : b.sternStyle === 'round' ? -half + 1 : -half
  const sternTall = stern.height - b.deck > 1.5
  const bowTall = bow.height - b.deck > 1.5
  const windows = b.sternWindows ?? 0
  const windowSpan = Math.max(1.2, stern.length - 1.6)
  return (
    <g fill="none" strokeLinecap="round">
      {sternTall && (
        <>
          <path
            d={`M ${round(aftX)} ${round(-stern.height + 1)} L ${round(sternEnd - 0.3)} ${round(-stern.height + 1.1)}`}
            stroke={rail}
            strokeWidth="0.55"
          />
          <path
            d={`M ${round(aftX + 0.4)} ${round(-stern.height + 2.6)} L ${round(sternEnd)} ${round(-stern.height + 2.7)}`}
            stroke={INK}
            strokeWidth="0.25"
            opacity="0.45"
          />
        </>
      )}
      {bowTall && (
        <path
          d={`M ${round(half - bow.length + 0.3)} ${round(-bow.height + 1.1)} L ${round(half + (b.stem === 'castle' ? 3.6 : 0.8))} ${round(-bow.height + 0.9)}`}
          stroke={rail}
          strokeWidth="0.55"
        />
      )}
      {windows > 0 && (
        <g fill={LAMP} stroke={INK} strokeWidth="0.2">
          {Array.from({ length: windows }, (_, i) => {
            const x = aftX + 0.9 + (i * windowSpan) / Math.max(1, windows)
            return (
              <rect
                key={i}
                x={round(x)}
                y={round(-stern.height + 1.6)}
                width="0.95"
                height="1.1"
                rx="0.3"
              />
            )
          })}
        </g>
      )}
      {b.gallery && (
        <path
          d={`M ${round(aftX + 0.3)} ${round(-stern.height + 3.4)} H ${round(sternEnd - 0.4)} ${Array.from(
            { length: Math.floor((sternEnd - aftX) / 0.9) },
            (_, i) => `M ${round(aftX + 0.7 + i * 0.9)} ${round(-stern.height + 3.4)} v -0.6`,
          ).join(' ')}`}
          stroke={rail}
          strokeWidth="0.3"
        />
      )}
    </g>
  )
}

/** Gun ports along the upper strake, each with a dark mouth and a lid hinged above. */
const GunPorts = ({ b, look }: { b: Build; look: ShipLook }) => {
  if (b.gunPorts === 0) return null
  const from = -b.half + b.stern.length * 0.6
  const to = b.half - b.bow.length - 0.6
  const twoRows = b.gunPorts >= 7
  const perRow = twoRows ? Math.ceil(b.gunPorts / 2) + 1 : b.gunPorts
  const rows = twoRows ? [1.6, 3.4] : [Math.min(2, b.deck - 1.6)]
  return (
    <g>
      {rows.map((drop, row) =>
        Array.from({ length: perRow - row }, (_, i) => {
          const x = from + ((i + row * 0.5 + 0.5) * (to - from)) / perRow
          const y = sheerY(b, x) + drop
          return (
            <g key={`${row}-${i}`}>
              <rect
                x={round(x - 0.55)}
                y={round(y)}
                width="1.1"
                height="0.95"
                fill={look.hullDark}
                stroke="none"
              />
              <path
                d={`M ${round(x - 0.65)} ${round(y - 0.15)} h 1.3`}
                stroke={look.trim ?? INK}
                strokeWidth="0.3"
                opacity="0.9"
              />
            </g>
          )
        }),
      )}
    </g>
  )
}

/** The ship's own marks that set one kind apart from another at a glance. */
const HullFeatures = ({ b, look }: { b: Build; look: ShipLook }) => {
  const parts: ReactNode[] = []
  if (b.leeboard) {
    parts.push(
      <path
        key="leeboard"
        d={`M -1.5 ${round(-b.deck + 0.4)} Q -3.6 1.5 -1 3.2 Q 1.2 1.6 0.6 ${round(-b.deck + 0.4)} Z`}
        fill={look.hullDark}
        strokeWidth="0.45"
      />,
    )
  }
  if (b.oculus) {
    const x = b.half - 1
    const y = -b.bow.height + 1.6
    parts.push(
      <g key="oculus">
        <ellipse cx={x} cy={y} rx="1.2" ry="0.75" fill="#f1e4c3" strokeWidth="0.3" />
        <circle cx={x + 0.2} cy={y} r="0.42" fill={INK} stroke="none" />
      </g>,
    )
  }
  if (b.stem === 'beak') {
    const y = -b.deck + 0.3
    parts.push(
      <path
        key="beak"
        d={`M ${b.half} ${y - 0.6} L ${b.half + 5.5} ${y - 1.6} L ${b.half + 5} ${y - 0.7} Q ${b.half + 2.5} ${y + 1.2} ${b.half + 0.6} ${y + 1.6} Z`}
        fill={look.hull}
        strokeWidth="0.5"
      />,
    )
  }
  if (b.stem === 'spur') {
    const y = -b.deck
    parts.push(
      <path
        key="spur"
        d={`M ${b.half + 2} ${y - 0.4} L ${b.half + 8} ${y - 1.8} L ${b.half + 2.5} ${y + 0.6} Z`}
        fill={look.hull}
        strokeWidth="0.45"
      />,
    )
  }
  for (let i = 0; i < (b.sweepPorts ?? 0); i += 1) {
    const x = -b.half + 5 + (i * (2 * b.half - 11)) / Math.max(1, (b.sweepPorts ?? 1) - 1)
    parts.push(
      <circle
        key={`sweep-${i}`}
        cx={round(x)}
        cy={round(sheerY(b, x) + 1)}
        r="0.32"
        fill={look.hullDark}
        stroke="none"
      />,
    )
  }
  return <>{parts}</>
}

/** The rudder hung on the stern post; a Chinese one is big and deep. */
const Rudder = ({ b, look }: { b: Build; look: ShipLook }) => {
  if (b.sternStyle === 'overhang' && b.matting) {
    const x = -b.half - 1.5
    return (
      <path
        d={`M ${x} ${-b.deck + 0.5} L ${x - 1} 3.8 L ${x + 2.2} 3.4 L ${x + 1.4} ${-b.deck * 0.3} Z`}
        fill={look.hullDark}
        strokeWidth="0.45"
      />
    )
  }
  const x = b.sternStyle === 'overhang' ? -b.half - 0.4 : -b.half + 0.6
  return (
    <path
      d={`M ${x} ${-b.deck * 0.5} L ${x - 1.1} ${KEEL - 0.3} L ${x + 1.3} ${KEEL + 0.1}`}
      fill="none"
      stroke={look.hullDark}
      strokeWidth="0.8"
    />
  )
}

/** Oars of a galleass: a long bank, dipping into the sea. */
const Oars = ({ b }: { b: Build }) => (
  <g strokeWidth="0.5">
    {Array.from({ length: b.oars }, (_, i) => {
      const x = -b.half + 6 + (i * (2 * b.half - 10)) / (b.oars - 1)
      return <path key={i} d={`M ${round(x)} ${round(-b.deck + 1.5)} L ${round(x - 2.6)} 4.6`} />
    })}
  </g>
)

/** Where the mast's tops stand: one at each step from course to topsail. */
const topsOf = (mast: Mast, deck: number): number[] => {
  const tiers = mast.rig === 'square' ? (mast.tiers ?? 1) : 1
  if (tiers < 2) return []
  const span = mast.height - 2 - deck - 1.5
  return Array.from({ length: tiers - 1 }, (_, i) => -(deck + 1.5 + ((i + 1) * span) / tiers) + 0.3)
}

/** Square sails stacked up the mast, each a little narrower, bellied forward and seamed. */
const SquareSails = ({ mast, b, sail }: { mast: Mast; b: Build; sail: string }) => {
  const tiers = mast.tiers ?? 1
  const top = mast.height - 2
  const stand = standAt(b, mast.x)
  const span = top - stand - 1.5
  const tierHeight = span / tiers
  const base = 3.4 + b.half * 0.15
  return (
    <>
      {Array.from({ length: tiers }, (_, i) => {
        const bottom = -(stand + 1.5 + i * tierHeight)
        const upper = bottom - tierHeight + 0.8
        const width = base * (1 - i * 0.2)
        const topWidth = width - 0.9
        const x = mast.x
        const belly = 1.7 - i * 0.25
        return (
          <g key={i}>
            <path
              d={`M ${round(x - width)} ${round(bottom)} Q ${round(x)} ${round(bottom + belly)} ${round(x + width)} ${round(bottom)} Q ${round(x + width + 0.6)} ${round((bottom + upper) / 2)} ${round(x + topWidth)} ${round(upper)} L ${round(x - topWidth)} ${round(upper)} Q ${round(x - width + 0.4)} ${round((bottom + upper) / 2)} ${round(x - width)} ${round(bottom)} Z`}
              fill={sail}
            />
            <path
              d={`M ${round(x + width * 0.15)} ${round(upper + 0.3)} Q ${round(x + width * 0.5)} ${round((bottom + upper) / 2)} ${round(x + width * 0.3)} ${round(bottom + belly * 0.8)} Q ${round(x + width * 0.75)} ${round(bottom + belly * 0.4)} ${round(x + width - 0.1)} ${round(bottom)} Q ${round(x + width + 0.5)} ${round((bottom + upper) / 2)} ${round(x + topWidth)} ${round(upper)} Z`}
              fill={INK}
              opacity="0.13"
              stroke="none"
            />
            <path
              d={[-0.5, 0, 0.5]
                .map(
                  (k) =>
                    `M ${round(x + k * topWidth)} ${round(upper + 0.2)} Q ${round(x + k * width * 1.1)} ${round((bottom + upper) / 2)} ${round(x + k * width)} ${round(bottom + belly * (1 - Math.abs(k)) - 0.2)}`,
                )
                .join(' ')}
              fill="none"
              strokeWidth="0.2"
              opacity="0.35"
            />
            <path
              d={`M ${round(x - topWidth - 0.7)} ${round(upper)} H ${round(x + topWidth + 0.7)}`}
              strokeWidth="0.6"
            />
          </g>
        )
      })}
    </>
  )
}

/** A triangular lateen sail hung from a long slanting yard: low at the bow end, peaked aft. */
const LateenSail = ({ mast, b, sail }: { mast: Mast; b: Build; sail: string }) => {
  const yardLow: Point = [mast.x + mast.height * 0.36, -(b.deck + 2.2)]
  const yardHigh: Point = [mast.x - mast.height * 0.34, -mast.height - 0.5]
  const clewX = mast.x - mast.height * 0.3
  const clew: Point = [clewX, -(Math.max(b.deck, standAt(b, clewX), standAt(b, mast.x)) + 1.6)]
  const lerp = (t: number): Point => [
    yardLow[0] + (yardHigh[0] - yardLow[0]) * t,
    yardLow[1] + (yardHigh[1] - yardLow[1]) * t,
  ]
  const leech: Point = [clew[0] - 1.6, (yardHigh[1] + clew[1]) / 2]
  const foot: Point = [(clew[0] + yardLow[0]) / 2, clew[1] + 1.1]
  return (
    <>
      <path
        d={`M ${at(yardLow)} L ${at(yardHigh)} Q ${at(leech)} ${at(clew)} Q ${at(foot)} ${at(yardLow)} Z`}
        fill={sail}
      />
      <path
        d={`M ${at(lerp(0.62))} L ${at(yardHigh)} Q ${at(leech)} ${at(clew)} Q ${at([clew[0] + 2, clew[1] + 0.6])} ${at([clew[0] + 3.5, clew[1] + 0.3])} Z`}
        fill={INK}
        opacity="0.13"
        stroke="none"
      />
      <path
        d={[0.25, 0.5, 0.75]
          .map(
            (t) =>
              `M ${at(lerp(t))} L ${at([yardLow[0] + (clew[0] - yardLow[0]) * t, clew[1] + 0.6])}`,
          )
          .join(' ')}
        fill="none"
        strokeWidth="0.2"
        opacity="0.35"
      />
      <path
        d={`M ${at([yardLow[0] + 1.2, yardLow[1] + 0.45])} L ${at([yardHigh[0] - 0.8, yardHigh[1] - 0.35])}`}
        strokeWidth="0.7"
      />
    </>
  )
}

/** A fore-and-aft gaff sail behind the mast, with its gaff and boom, as on small coasters. */
const GaffSail = ({ mast, b, sail }: { mast: Mast; b: Build; sail: string }) => {
  const foot = -(b.deck + 1.2)
  const head = -mast.height + 1.2
  return (
    <>
      <path
        d={`M ${mast.x - 0.3} ${foot} L ${mast.x - 0.3} ${head} L ${mast.x - 8} ${head + 3.2} Q ${mast.x - 9.6} ${(foot + head) / 2 + 2} ${mast.x - 9.2} ${foot} Z`}
        fill={sail}
      />
      <path
        d={`M ${mast.x - 4} ${head + 1.6} L ${mast.x - 8} ${head + 3.2} Q ${mast.x - 9.6} ${(foot + head) / 2 + 2} ${mast.x - 9.2} ${foot} L ${mast.x - 5} ${foot} Z`}
        fill={INK}
        opacity="0.12"
        stroke="none"
      />
      <path
        d={`M ${mast.x} ${head} L ${mast.x - 8.6} ${head + 3.4} M ${mast.x} ${foot + 0.2} L ${mast.x - 9.8} ${foot + 0.2}`}
        strokeWidth="0.7"
      />
      <path
        d={[2, 4, 6]
          .map((d) => `M ${mast.x - d * 1.3} ${head + d * 0.5} L ${mast.x - d * 1.35} ${foot}`)
          .join(' ')}
        fill="none"
        strokeWidth="0.2"
        opacity="0.35"
      />
    </>
  )
}

/** A Chinese lug sail of matting, stiffened by bamboo battens, with its fan of sheets. */
const JunkSail = ({ mast, b, sail }: { mast: Mast; b: Build; sail: string }) => {
  const foot = -(b.deck + 1.5)
  const head = -mast.height + 1
  const fore = mast.x + 2
  const aft = mast.x - mast.height * 0.32
  const battens = 5
  const ys = Array.from(
    { length: battens },
    (_, i) => foot + ((head - foot) * (i + 1)) / (battens + 1),
  )
  const aftAt = (y: number): number => aft + 1.5 * ((y - foot) / (head - foot))
  const sheetPoint: Point = [aft - 3, foot + 1.5]
  return (
    <>
      <path
        d={`M ${fore} ${foot} L ${fore - 0.8} ${head} Q ${(fore + aft) / 2} ${head - 1.4} ${aft + 1.5} ${head + 1.5} L ${aft} ${foot} Z`}
        fill={sail}
      />
      <path
        d={`M ${fore} ${foot} L ${fore - 0.8} ${head} Q ${(fore + aft) / 2} ${head - 1.4} ${aft + 1.5} ${head + 1.5} L ${aft} ${foot} Z`}
        fill="#9a5a2c"
        opacity="0.22"
        stroke="none"
      />
      <path
        d={ys
          .map((y) => {
            const t = (y - foot) / (head - foot)
            return `M ${round(fore - 0.8 * t + 0.5)} ${round(y)} L ${round(aftAt(y) - 0.6)} ${round(y + 0.6)}`
          })
          .join(' ')}
        fill="none"
        strokeWidth="0.5"
      />
      <path
        d={ys.map((y) => `M ${round(aftAt(y))} ${round(y + 0.6)} L ${at(sheetPoint)}`).join(' ')}
        {...ROPE}
      />
    </>
  )
}

/** A small square sail slung under the bowsprit, on its own yard. */
const Spritsail = ({ b, sail }: { b: Build; sail: string }) => {
  const x = b.half + 4.6
  const y = -b.bow.height - 2.2
  const w = 2.6
  const h = Math.min(3.6, b.bow.height - 0.6)
  return (
    <>
      <path
        d={`M ${x - w} ${y + 0.2} L ${x + w} ${y - 0.2} Q ${x + w + 0.5} ${y + h * 0.5} ${x + w - 0.3} ${y + h} Q ${x} ${y + h + 0.9} ${x - w + 0.2} ${y + h} Q ${x - w - 0.4} ${y + h * 0.5} ${x - w} ${y + 0.2} Z`}
        fill={sail}
        strokeWidth="0.5"
      />
      <path
        d={`M ${x + 0.4} ${y} L ${x + w} ${y - 0.2} Q ${x + w + 0.5} ${y + h * 0.5} ${x + w - 0.3} ${y + h} Q ${x + 1.4} ${y + h + 0.6} ${x + 0.8} ${y + h + 0.5} Z`}
        fill={INK}
        opacity="0.13"
        stroke="none"
      />
      <path d={`M ${x - w - 0.5} ${y + 0.25} L ${x + w + 0.5} ${y - 0.25}`} strokeWidth="0.6" />
    </>
  )
}

/** A triangular jib from the masthead to the bowsprit's end. */
const Jib = ({ b, mast, sail }: { b: Build; mast: Mast; sail: string }) => (
  <path
    d={`M ${mast.x + 0.4} ${-mast.height + 2.5} L ${b.half + 7.2} ${-b.bow.height - 3.6} Q ${mast.x + 4.6} ${-b.deck - 1.4} ${mast.x + 1} ${-b.deck - 1.6} Z`}
    fill={sail}
    strokeWidth="0.55"
  />
)

/** Shrouds from the rail to the first top, and stays running fore and aft. */
const Rigging = ({ b }: { b: Build }) => {
  const lines: string[] = []
  for (const mast of b.masts) {
    const tops = topsOf(mast, standAt(b, mast.x))
    const topY = tops[0] ?? -mast.height * 0.72
    const railY = sheerY(b, mast.x) - 0.2
    for (const dx of [-3.2, -2.2, 2.2, 3.2])
      lines.push(`M ${round(mast.x + dx)} ${round(railY)} L ${round(mast.x)} ${round(topY)}`)
  }
  const fore = b.masts[b.masts.length - 1]
  if (fore) {
    const end: Point = b.bowsprit
      ? [b.half + 7.5, -b.bow.height - 3.8]
      : [b.half + 1, -b.bow.height]
    lines.push(`M ${round(fore.x)} ${round(-fore.height + 1)} L ${at(end)}`)
  }
  for (let i = 0; i < b.masts.length - 1; i += 1) {
    const aft = b.masts[i]
    const ahead = b.masts[i + 1]
    if (!aft || !ahead) continue
    lines.push(
      `M ${round(aft.x)} ${round(-aft.height + 1.5)} L ${round(ahead.x)} ${round(-b.deck - 2)}`,
    )
  }
  return <path d={lines.join(' ')} {...ROPE} />
}

/** Masts with their tops and caps, and the bowsprit. */
const Spars = ({ b }: { b: Build }) => (
  <g>
    {b.bowsprit && (
      <path
        d={`M ${b.half - 2} ${-b.bow.height + 0.2} L ${b.half + 8} ${-b.bow.height - 4.2}`}
        strokeWidth="1"
      />
    )}
    {b.masts
      .filter((mast) => !mast.rake)
      .map((mast) => (
        <g key={mast.x}>
          <path d={`M ${mast.x} ${-b.deck} V ${-mast.height}`} strokeWidth="0.85" />
          {topsOf(mast, standAt(b, mast.x)).map((y) => (
            <path key={y} d={`M ${mast.x - 1} ${round(y)} h 2`} strokeWidth="0.7" />
          ))}
        </g>
      ))}
  </g>
)

const SAILS = { square: SquareSails, lateen: LateenSail, gaff: GaffSail, junk: JunkSail } as const

/** Pennant at the main truck: swallow-tailed and long on fighting ships. */
const Pennant = ({
  mast,
  y,
  look,
  long,
}: {
  mast: Mast
  y: number
  look: ShipLook
  long: boolean
}) => (
  <path
    d={
      long
        ? `M ${mast.x} ${y} q -4 0.2 -8 1.3 l 1.4 -0.6 l -1.4 -0.4 q 4 -1 8 -1.9 Z`
        : `M ${mast.x} ${y} l -5.5 0.8 l 5.5 0.8 Z`
    }
    fill={look.pennant}
    strokeWidth="0.3"
  />
)

/** The ensign on a staff over the stern, on ships big enough to carry one. */
const Ensign = ({ b, look }: { b: Build; look: ShipLook }) => {
  const x = b.sternStyle === 'overhang' ? -b.half - 2.4 : -b.half + 0.2
  const y = -b.stern.height
  return (
    <g>
      <path d={`M ${x + 0.6} ${y} L ${x - 0.4} ${y - 5}`} strokeWidth="0.45" />
      <path
        d={`M ${x - 0.35} ${y - 4.9} Q ${x - 2.2} ${y - 5.6} ${x - 4} ${y - 4.6} L ${x - 3.6} ${y - 2.3} Q ${x - 1.9} ${y - 3.2} ${x - 0.05} ${y - 2.6} Z`}
        fill={look.pennant}
        strokeWidth="0.3"
      />
      <path
        d={`M ${x - 0.2} ${y - 3.75} Q ${x - 2} ${y - 4.4} ${x - 3.8} ${y - 3.45}`}
        fill="none"
        stroke={look.stripe ?? look.sail}
        strokeWidth="0.35"
      />
    </g>
  )
}

/** A stern lantern, carried by flagships and men-of-war. */
const Lantern = ({ b }: { b: Build }) => {
  const x = b.sternStyle === 'overhang' ? -b.half - 1.8 : -b.half + 1.4
  const y = -b.stern.height
  return (
    <g strokeWidth="0.25">
      <path d={`M ${x} ${y} v -0.9`} />
      <path d={`M ${x - 0.6} ${y - 0.9} h 1.2 l -0.25 -1.4 h -0.7 Z`} fill={LAMP} />
      <path d={`M ${x - 0.45} ${y - 2.3} L ${x} ${y - 2.9} L ${x + 0.45} ${y - 2.3}`} fill={INK} />
    </g>
  )
}

/**
 * A ship of the given type in profile, inked like the chart. The same
 * drawing serves the shipyard's cards, the player's ship and every other
 * ship on the map; only the inks change. Each type is built from her own
 * hull, stem, stern and rig, so no two kinds look alike.
 */
type ShipFigureProps = {
  type: ShipTypeId
  look: ShipLook
  /** The pennant flown halfway down the mast, in mourning. */
  halfMast?: boolean
}

export const ShipFigure = memo(({ type, look: given, halfMast = false }: ShipFigureProps) => {
  const own = usePlayerLook()
  const look = given === PLAYER_LOOK ? own : given
  const b: Build = BUILDS[type]
  const role = SHIP_TYPES[type].role
  const fighting = role === 'war' || role === 'escort' || role === 'corsair'
  const tallest = b.masts.reduce((top, mast) => (mast.height > top.height ? mast : top))
  const pennantAt = halfMast ? -(b.deck + tallest.height) / 2 - 2 : -tallest.height
  const fore = b.masts[b.masts.length - 1]
  const clipId = `hull${useId().replace(/:/g, '')}`
  const outline = hullOutline(b)
  return (
    <g stroke={INK} strokeWidth="0.75" strokeLinejoin="round" strokeLinecap="round">
      {b.oars > 0 && <Oars b={b} />}
      <Rigging b={b} />
      {b.masts.map((mast) => {
        const Sail = SAILS[mast.rig]
        return (
          <g
            key={mast.x}
            transform={mast.rake ? `rotate(${mast.rake} ${mast.x} ${-b.deck})` : undefined}
          >
            <path d={`M ${mast.x} ${-b.deck} V ${-mast.height}`} strokeWidth="0.85" />
            <Sail mast={mast} b={b} sail={look.sail} />
            {!mast.rake && fighting && mast !== tallest && (
              <path
                d={`M ${mast.x} ${-mast.height} l -3 0.5 l 3 0.5 Z`}
                fill={look.pennant}
                strokeWidth="0.25"
              />
            )}
          </g>
        )
      })}
      <Spars b={b} />
      {b.spritsail && <Spritsail b={b} sail={look.sail} />}
      {b.jib && fore && <Jib b={b} mast={fore} sail={look.sail} />}
      <Pennant mast={tallest} y={pennantAt} look={look} long={fighting} />
      <Rudder b={b} look={look} />
      <clipPath id={clipId}>
        <path d={outline} />
      </clipPath>
      <path d={outline} fill={look.hull} />
      <g clipPath={`url(#${clipId})`}>
        <HullDetail b={b} look={look} />
      </g>
      <path d={outline} fill="none" />
      <Castles b={b} look={look} />
      <GunPorts b={b} look={look} />
      <HullFeatures b={b} look={look} />
      {b.stern.height >= 7 && <Ensign b={b} look={look} />}
      {(role === 'war' || b.gallery) && <Lantern b={b} />}
    </g>
  )
})
