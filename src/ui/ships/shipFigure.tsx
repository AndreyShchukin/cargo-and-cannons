import { memo } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import { BUILDS, type Build, type Mast } from './shipBuilds.ts'
import type { ShipLook } from './shipLooks.ts'
const INK = '#2f1e0f'

const hullPath = (b: Build): string => {
  const { half, deck, stern, bow } = b
  const keel = 2.2
  const sternClose = b.roundStern
    ? `Q ${-half - 3} ${-deck / 2} ${-half} ${-stern.height}`
    : `L ${-half - 0.8} ${-deck / 2} L ${-half} ${-stern.height}`
  return [
    `M ${-half} ${-stern.height}`,
    `L ${-half + stern.length} ${-stern.height}`,
    `L ${-half + stern.length} ${-deck}`,
    `L ${half - bow.length} ${-deck}`,
    `L ${half - bow.length} ${-bow.height}`,
    `L ${half + 3} ${-bow.height - 0.6}`,
    `L ${half} ${keel - 0.8}`,
    `Q 0 ${keel + 1.2} ${-half + 2} ${keel - 0.4}`,
    sternClose,
    'Z',
  ].join(' ')
}

/** Square sails stacked up the mast, each a little narrower, bellied forward. */
const SquareSails = ({ mast, deck, sail }: { mast: Mast; deck: number; sail: string }) => {
  const tiers = mast.tiers ?? 1
  const top = mast.height - 2
  const span = top - deck - 1.5
  const tierHeight = span / tiers
  return (
    <>
      {Array.from({ length: tiers }, (_, i) => {
        const bottom = -(deck + 1.5 + i * tierHeight)
        const upper = bottom - tierHeight + 0.8
        const width = 5.6 - i * 1.1
        return (
          <path
            key={i}
            d={`M ${mast.x - width} ${bottom} Q ${mast.x} ${bottom + 1.6} ${mast.x + width} ${bottom} L ${mast.x + width - 0.9} ${upper} Q ${mast.x} ${upper + 1.2} ${mast.x - width + 0.9} ${upper} Z`}
            fill={sail}
          />
        )
      })}
    </>
  )
}

/** A triangular lateen sail on a long slanting yard: low at the bow end, high aft. */
const LateenSail = ({ mast, deck, sail }: { mast: Mast; deck: number; sail: string }) => {
  const yardLow = { x: mast.x + mast.height * 0.32, y: -(deck + 2.5) }
  const yardHigh = { x: mast.x - mast.height * 0.34, y: -mast.height }
  const tack = { x: mast.x + 0.4, y: -(deck + 1) }
  return (
    <path
      d={`M ${yardLow.x} ${yardLow.y} L ${yardHigh.x} ${yardHigh.y} Q ${mast.x - 1.5} ${(yardHigh.y + tack.y) / 2} ${tack.x} ${tack.y} Z`}
      fill={sail}
    />
  )
}

/** A fore-and-aft gaff sail behind the mast, as on small coasters. */
const GaffSail = ({ mast, deck, sail }: { mast: Mast; deck: number; sail: string }) => (
  <path
    d={`M ${mast.x - 0.3} ${-(deck + 1)} L ${mast.x - 0.3} ${-mast.height + 1} L ${mast.x - 8} ${-mast.height + 4} L ${mast.x - 9} ${-(deck + 1)} Z`}
    fill={sail}
  />
)

/** A Chinese lug sail of matting, stiffened by bamboo battens, set mostly aft of the mast. */
const JunkSail = ({ mast, deck, sail }: { mast: Mast; deck: number; sail: string }) => {
  const foot = -(deck + 1.5)
  const head = -mast.height + 1
  const fore = mast.x + 2
  const aft = mast.x - mast.height * 0.32
  const battens = 4
  return (
    <>
      <path
        d={`M ${fore} ${foot} L ${fore - 0.8} ${head} Q ${(fore + aft) / 2} ${head - 1.2} ${aft + 1.5} ${head + 1.5} L ${aft} ${foot} Z`}
        fill={sail}
      />
      <path
        d={Array.from({ length: battens }, (_, i) => {
          const y = foot + ((head - foot) * (i + 1)) / (battens + 1)
          const t = (y - foot) / (head - foot)
          return `M ${fore - 0.8 * t} ${y} L ${aft + 1.5 * t} ${y + 0.6}`
        }).join(' ')}
        fill="none"
        strokeWidth="0.45"
      />
    </>
  )
}

const SAILS = { square: SquareSails, lateen: LateenSail, gaff: GaffSail, junk: JunkSail } as const

/**
 * A ship of the given type in profile, inked like the chart. The same
 * drawing serves the shipyard's cards, the player's ship and every other
 * ship on the map; only the inks change.
 */
type ShipFigureProps = {
  type: ShipTypeId
  look: ShipLook
  /** The pennant flown halfway down the mast, in mourning. */
  halfMast?: boolean
}

export const ShipFigure = memo(({ type, look, halfMast = false }: ShipFigureProps) => {
  const b: Build = BUILDS[type]
  const tallest = b.masts.reduce((top, mast) => (mast.height > top.height ? mast : top))
  const pennantAt = halfMast ? -(b.deck + tallest.height) / 2 - 2 : -tallest.height
  return (
    <g stroke={INK} strokeWidth="0.75" strokeLinejoin="round" strokeLinecap="round">
      {b.oars > 0 && (
        <g strokeWidth="0.6">
          {Array.from({ length: b.oars }, (_, i) => {
            const x = -b.half + 6 + (i * (2 * b.half - 10)) / (b.oars - 1)
            return <path key={i} d={`M ${x} ${-b.deck + 1.5} L ${x - 2.5} 4.5`} />
          })}
        </g>
      )}
      <path
        d={b.masts
          .map((mast) => `M ${mast.x} ${-b.deck} V ${-mast.height}`)
          .concat(
            b.bowsprit
              ? [`M ${b.half - 1} ${-b.bow.height} L ${b.half + 8} ${-b.bow.height - 4}`]
              : [],
          )
          .join(' ')}
        fill="none"
        strokeWidth="0.9"
      />
      {b.masts.map((mast) => {
        const Sail = SAILS[mast.rig]
        return <Sail key={mast.x} mast={mast} deck={b.deck} sail={look.sail} />
      })}
      <path
        d={`M ${tallest.x} ${pennantAt} l -5.5 0.8 l 5.5 0.8 Z`}
        fill={look.pennant}
        strokeWidth="0.3"
      />
      <path d={hullPath(b)} fill={look.hull} />
      <path
        d={`M ${-b.half + 1.5} ${-1.4} Q 0 ${0.8} ${b.half + 0.5} ${-1.6}`}
        fill="none"
        stroke={look.hullDark}
        strokeWidth="1.6"
      />
      {look.trim && (
        <path
          d={`M ${-b.half + 0.5} ${-b.deck + 1.2} Q 0 ${-b.deck + 2.6} ${b.half} ${-b.deck + 1}`}
          fill="none"
          stroke={look.trim}
          strokeWidth="0.7"
        />
      )}
      {b.gunPorts > 0 && (
        <g fill={look.hullDark} stroke="none">
          {Array.from({ length: b.gunPorts }, (_, i) => {
            const x = -b.half + 5 + (i * (2 * b.half - 9)) / Math.max(1, b.gunPorts - 1)
            return <rect key={i} x={x - 0.6} y={-b.deck + 2.1} width="1.3" height="1.1" />
          })}
        </g>
      )}
    </g>
  )
})
