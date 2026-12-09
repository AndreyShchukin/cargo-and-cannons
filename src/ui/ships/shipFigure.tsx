import type { ShipTypeId } from '../../data/ships.ts'
import type { ShipLook } from './shipLooks.ts'

type Rig = 'square' | 'lateen' | 'gaff'

type Mast = {
  /** Along the hull, from the stern (negative) to the bow. */
  x: number
  height: number
  rig: Rig
  /** Square sails stacked on the mast. */
  tiers?: number
}

/** The shape of one type of ship, drawn facing east with the waterline at y = 0. */
type Build = {
  /** Half the length of the hull at the deck. */
  half: number
  /** Height of the main deck above the water. */
  deck: number
  /** Raised stern and bow castles: how high, and how far they reach along the hull. */
  stern: { height: number; length: number }
  bow: { height: number; length: number }
  masts: readonly Mast[]
  bowsprit: boolean
  gunPorts: number
  oars: number
  /** A rounded, pear-shaped stern, as on Dutch fluyts and Baltic hulks. */
  roundStern?: boolean
}

const BUILDS = {
  hoy: {
    half: 11,
    deck: 3.5,
    stern: { height: 5, length: 4 },
    bow: { height: 4, length: 2 },
    masts: [{ x: 1, height: 17, rig: 'gaff' }],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
  },
  caravel: {
    half: 13,
    deck: 4,
    stern: { height: 7.5, length: 6 },
    bow: { height: 4.5, length: 2 },
    masts: [
      { x: -7, height: 15, rig: 'lateen' },
      { x: 0, height: 21, rig: 'lateen' },
      { x: 6.5, height: 17, rig: 'square', tiers: 1 },
    ],
    bowsprit: false,
    gunPorts: 2,
    oars: 0,
  },
  flyboat: {
    half: 13,
    deck: 4,
    stern: { height: 6, length: 4 },
    bow: { height: 4.5, length: 2 },
    masts: [
      { x: -3, height: 20, rig: 'square', tiers: 2 },
      { x: 6, height: 16, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
    roundStern: true,
  },
  pinnace: {
    half: 14,
    deck: 4.5,
    stern: { height: 8, length: 5 },
    bow: { height: 6, length: 3 },
    masts: [
      { x: -8, height: 16, rig: 'lateen' },
      { x: -0.5, height: 24, rig: 'square', tiers: 2 },
      { x: 7.5, height: 19, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
  },
  fluyt: {
    half: 15,
    deck: 4.5,
    stern: { height: 8.5, length: 5 },
    bow: { height: 5, length: 2 },
    masts: [
      { x: -9, height: 16, rig: 'lateen' },
      { x: -1, height: 25, rig: 'square', tiers: 2 },
      { x: 8, height: 20, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
    roundStern: true,
  },
  xebec: {
    half: 15,
    deck: 3,
    stern: { height: 4.5, length: 4 },
    bow: { height: 3.5, length: 2 },
    masts: [
      { x: -8, height: 15, rig: 'lateen' },
      { x: 1, height: 21, rig: 'lateen' },
      { x: 9, height: 15, rig: 'lateen' },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
  },
  hulk: {
    half: 15,
    deck: 5.5,
    stern: { height: 9, length: 5 },
    bow: { height: 7, length: 3 },
    masts: [
      { x: -2, height: 23, rig: 'square', tiers: 2 },
      { x: 7.5, height: 18, rig: 'square', tiers: 1 },
    ],
    bowsprit: false,
    gunPorts: 2,
    oars: 0,
    roundStern: true,
  },
  frigate: {
    half: 16,
    deck: 4,
    stern: { height: 6.5, length: 5 },
    bow: { height: 5, length: 2 },
    masts: [
      { x: -9, height: 17, rig: 'lateen' },
      { x: -0.5, height: 26, rig: 'square', tiers: 3 },
      { x: 8.5, height: 21, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 6,
    oars: 0,
  },
  nava: {
    half: 16,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 9, length: 4 },
    masts: [
      { x: -9, height: 18, rig: 'lateen' },
      { x: 0, height: 26, rig: 'square', tiers: 2 },
      { x: 9, height: 20, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 3,
    oars: 0,
  },
  galleon: {
    half: 17,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 7, length: 3 },
    masts: [
      { x: -12, height: 17, rig: 'lateen' },
      { x: -5, height: 21, rig: 'lateen' },
      { x: 1, height: 29, rig: 'square', tiers: 3 },
      { x: 9.5, height: 23, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 7,
    oars: 0,
  },
  carrack: {
    half: 18,
    deck: 5.5,
    stern: { height: 13, length: 7 },
    bow: { height: 12, length: 5 },
    masts: [
      { x: -13, height: 18, rig: 'lateen' },
      { x: -6, height: 21, rig: 'lateen' },
      { x: 1, height: 30, rig: 'square', tiers: 3 },
      { x: 10, height: 24, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
  },
  galleass: {
    half: 19,
    deck: 4.5,
    stern: { height: 9, length: 5 },
    bow: { height: 8, length: 4 },
    masts: [
      { x: -8, height: 20, rig: 'lateen' },
      { x: 1, height: 25, rig: 'lateen' },
      { x: 10, height: 20, rig: 'lateen' },
    ],
    bowsprit: false,
    gunPorts: 8,
    oars: 11,
  },
} as const satisfies Record<ShipTypeId, Build>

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

const SAILS = { square: SquareSails, lateen: LateenSail, gaff: GaffSail } as const

/**
 * A ship of the given type in profile, inked like the chart. The same
 * drawing serves the shipyard's cards, the player's ship and every other
 * ship on the map; only the inks change.
 */
export const ShipFigure = ({ type, look }: { type: ShipTypeId; look: ShipLook }) => {
  const b: Build = BUILDS[type]
  const tallest = b.masts.reduce((top, mast) => (mast.height > top.height ? mast : top))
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
        d={`M ${tallest.x} ${-tallest.height} l -5.5 0.8 l 5.5 0.8 Z`}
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
}
