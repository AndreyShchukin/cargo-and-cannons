import type { CSSProperties, ReactNode } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import type { SeaEvent } from '../../engine/events.ts'
import { shipSize } from '../ships/shipBuilds.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK } from '../ships/shipLooks.ts'
import { PARCEL_OF, sceneScale, type Parcel } from './seaScene.ts'


type SeaEventSceneProps = {
  event: SeaEvent
  shipType: ShipTypeId
  /** Skip the one-off happenings and show how things stand after them. */
  still: boolean
}

const WIDTH = 320
const HEIGHT = 150
const HORIZON = 64
const WATERLINE = 116
const INK = '#2f1e0f'
const FOAM = '#eef0e4'
const WOOD = '#8a5a2e'
const WOOD_DARK = '#3d2410'
const GOLD = '#c99a3b'
/** Men and parcels are drawn larger than the ship's scale, so they read on a phone. */
const FIGURE = 1.7

const vars = (values: Record<string, string>): CSSProperties => values as CSSProperties
const seconds = (value: number): string => `${value.toFixed(2)}s`


/** Where the ship lies on the scene and where her deck and ends are. */
type Placing = { x: number; scale: number; deckY: number; stern: number; bow: number }

const placing = (type: ShipTypeId, x: number): Placing => {
  const size = shipSize(type)
  const scale = sceneScale(type)
  return {
    x,
    scale,
    deckY: WATERLINE - size.deck * scale,
    stern: x - size.half * scale,
    bow: x + size.half * scale,
  }
}

/**
 * A wide picture of what happened at sea, with the player's own ship in it:
 * tossed by a storm while cargo and men go over the side, running before a
 * fair wind, hauling up flotsam, or lying becalmed with the sick on deck.
 * Inks of the chart, only transforms and opacity move, no blur.
 */
export const SeaEventScene = ({ event, shipType, still }: SeaEventSceneProps) => (
  <svg
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    className="aspect-[32/15] w-full rounded border border-amber-900/30"
    aria-hidden="true"
  >
    {sceneFor(event, shipType, still)}
  </svg>
)

const sceneFor = (event: SeaEvent, shipType: ShipTypeId, still: boolean): ReactNode => {
  switch (event.kind) {
    case 'storm':
      return <StormScene event={event} shipType={shipType} still={still} />
    case 'fair-wind':
      return <FairWindScene shipType={shipType} />
    case 'wreck':
      return <WreckScene gold={!event.spoils.goods?.length} shipType={shipType} still={still} />
    case 'sickness':
      return (
        <SicknessScene
          sick={event.sick}
          medicine={(event.chestsUsed ?? 0) > 0}
          died={(event.died ?? 0) > 0}
          shipType={shipType}
          still={still}
        />
      )
  }
}

/* ───────────── shared pieces ───────────── */

type Tints = { skyTop: string; skyBottom: string; seaTop: string; seaBottom: string }

const Backdrop = ({ id, tints }: { id: string; tints: Tints }) => (
  <>
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={tints.skyTop} />
        <stop offset="1" stopColor={tints.skyBottom} />
      </linearGradient>
      <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={tints.seaTop} />
        <stop offset="1" stopColor={tints.seaBottom} />
      </linearGradient>
    </defs>
    <rect width={WIDTH} height={HEIGHT} fill={`url(#${id}-sky)`} />
    <rect y={HORIZON} width={WIDTH} height={HEIGHT - HORIZON} fill={`url(#${id}-sea)`} />
    <path d={`M0 ${HORIZON} H${WIDTH}`} stroke="#5a3c20" strokeWidth="0.5" opacity="0.4" />
  </>
)

/** A row of little wave crests, repeating every 40 units so it can scroll without a seam. */
const waveRow = (y: number, offset: number, height = 2.2): string => {
  const parts: string[] = []
  for (let x = -80 + offset; x < WIDTH + 80; x += 40)
    parts.push(`M ${x} ${y} q 5 ${-height} 10 0 t 10 0`)
  return parts.join(' ')
}

type SwellProps = { rows: readonly number[]; period: number; stroke?: string; height?: number }

/** Crests drifting astern, which makes the ship seem to make way; faster means faster. */
const Swell = ({ rows, period, stroke = FOAM, height }: SwellProps) => (
  <g
    className="sea-swell"
    style={{ animationDuration: `${period}s` }}
    fill="none"
    stroke={stroke}
    strokeLinecap="round"
    opacity="0.55"
  >
    {rows.map((y, row) => (
      <path
        key={y}
        d={waveRow(y, row % 2 === 0 ? 0 : 20, height)}
        strokeWidth={0.6 + row * 0.2}
      />
    ))}
  </g>
)

type ShipProps = {
  shipType: ShipTypeId
  at: Placing
  /** The CSS class that moves her: tossing, running, drowsing. */
  motion: string
  halfMast?: boolean
  /** What stands on her deck, drawn in the ship's frame so it moves with her. */
  children?: ReactNode
}

const Ship = ({ shipType, at, motion, halfMast = false, children }: ShipProps) => (
  <g transform={`translate(${at.x} ${WATERLINE})`}>
    <g className={motion}>
      <g transform={`scale(${at.scale})`}>
        <ShipFigure type={shipType} look={PLAYER_LOOK} halfMast={halfMast} />
      </g>
      {children}
    </g>
  </g>
)

/** Foam along the waterline, over the hull, so she sits in the sea. */
const Foam = ({ period = 6 }: { period?: number }) => (
  <g
    className="sea-swell"
    style={{ animationDuration: `${period}s` }}
    fill="none"
    stroke={FOAM}
    strokeLinecap="round"
    opacity="0.75"
  >
    <path d={waveRow(WATERLINE + 3, 10)} strokeWidth="1.2" />
  </g>
)

const Splash = ({ x, delay }: { x: number; delay: number }) => (
  <g transform={`translate(${x} ${WATERLINE + 4})`} fill={FOAM} stroke="#7f9089" strokeWidth="0.4">
    <path
      d="M-4.5 0 Q -3 -12 0 -16 Q 3 -12 4.5 0 Z"
      className="battle-splash battle-fx"
      style={{ animationDelay: seconds(delay) }}
    />
  </g>
)


/** One parcel of cargo, about 7 units across, centred on its middle. */
const ParcelShape = ({ parcel }: { parcel: Parcel }) => {
  switch (parcel) {
    case 'barrel':
      return (
        <g stroke={INK} strokeWidth="0.6">
          <path d="M-2.6 -3.5 Q -3.8 0 -2.6 3.5 H 2.6 Q 3.8 0 2.6 -3.5 Z" fill={WOOD} />
          <path d="M-3.2 -1.6 H 3.2 M -3.2 1.6 H 3.2" stroke={WOOD_DARK} strokeWidth="0.8" />
        </g>
      )
    case 'sack':
      return (
        <g stroke={INK} strokeWidth="0.6">
          <path d="M-3 3.5 Q -4 -1 -1.5 -3 L -0.8 -4.2 L 0.8 -4.2 L 1.5 -3 Q 4 -1 3 3.5 Z" fill="#d6bd86" />
          <path d="M-1.6 -3 H 1.6" stroke="#7a4a22" />
        </g>
      )
    case 'bale':
      return (
        <g stroke={INK} strokeWidth="0.6">
          <rect x="-3.8" y="-2.8" width="7.6" height="5.6" rx="1" fill="#b59a6a" />
          <path d="M-1.2 -2.8 V 2.8 M 1.4 -2.8 V 2.8" stroke="#5a3c20" />
        </g>
      )
    case 'planks':
      return (
        <g stroke={INK} strokeWidth="0.5" fill={WOOD}>
          <rect x="-4.5" y="-2.4" width="9" height="1.6" />
          <rect x="-4" y="-0.8" width="9" height="1.6" />
          <rect x="-4.5" y="0.8" width="9" height="1.6" />
        </g>
      )
  }
}

/** A sailor, small as on a chart vignette: head, body, arms flung up. */
const Sailor = ({ lying = false }: { lying?: boolean }) =>
  lying ? (
    <g stroke={INK} strokeWidth="0.4" strokeLinejoin="round">
      <circle cx="-3.4" cy="-1.3" r="1.2" fill="#e4cfa4" />
      <path d="M-2.2 0 Q -2.2 -2.6 0 -2.4 Q 2.5 -2.8 4 -1.6 Q 4.4 0 4 0 Z" fill="#b8a888" />
    </g>
  ) : (
    <g stroke={INK} strokeWidth="0.9" strokeLinecap="round" fill="none">
      <circle cx="0" cy="-5.6" r="1.4" fill="#e4cfa4" strokeWidth="0.6" />
      <path d="M0 -4.2 V -1" strokeWidth="1.4" stroke="#5a4632" />
      <path d="M-2.4 -7 L 0 -3.6 L 2.4 -7" />
      <path d="M-1.6 1.6 L 0 -1 L 1.6 1.6" />
    </g>
  )

/* ───────────── storm ───────────── */

const STORM_TINTS: Tints = {
  skyTop: '#4f5a5d',
  skyBottom: '#7d8884',
  seaTop: '#5b6d6c',
  seaBottom: '#3c4d51',
}

/** When the first green sea comes aboard, and when cargo and men start going over, in seconds. */
const STORM_HIT = 0.5
const STORM_CARGO_AT = 0.7
const STORM_CREW_AT = 1.3
/** How long one fall into the sea takes; the splash lands at 60% of it. */
const OVERBOARD_S = 1.8
const LAND_AT = 0.6

/** Rain as a lattice of slanted streaks; it scrolls by exactly one cell so it never shows a seam. */
const rainStreaks = (): string => {
  const parts: string[] = []
  for (let i = -6; i < WIDTH / 16 + 6; i += 1)
    for (let j = -2; j < HEIGHT / 40 + 1; j += 1) {
      const jitter = ((i + j) * 7) % 11
      parts.push(`M ${i * 16 + jitter} ${j * 40 + jitter * 2.5} l -4 10`)
    }
  return parts.join(' ')
}

const RAIN = rainStreaks()

type StormSceneProps = {
  event: Extract<SeaEvent, { kind: 'storm' }>
  shipType: ShipTypeId
  still: boolean
}

const StormScene = ({ event, shipType, still }: StormSceneProps) => {
  const at = placing(shipType, 168)
  const cargo = event.washedOverboard ? PARCEL_OF[event.washedOverboard.goodId] : undefined
  const men = Math.min(3, event.sailorsLost ?? 0)
  return (
    <>
      <Backdrop id="storm" tints={STORM_TINTS} />
      <rect width={WIDTH} height={HORIZON} fill="#f4efdf" className="sea-lightning" />
      <g className="sea-drift" fill="#3f4749" opacity="0.85">
        <ellipse cx="40" cy="8" rx="60" ry="14" />
        <ellipse cx="150" cy="4" rx="70" ry="13" />
        <ellipse cx="270" cy="10" rx="70" ry="15" />
        <ellipse cx="100" cy="20" rx="40" ry="8" opacity="0.7" />
        <ellipse cx="230" cy="24" rx="44" ry="8" opacity="0.7" />
      </g>
      <path
        d="M262 22 L254 40 H260 L250 60"
        fill="none"
        stroke="#e2c46e"
        strokeWidth="2.4"
        strokeLinejoin="round"
        className="sea-lightning"
      />
      <Swell rows={[72, 84, 98]} period={2.6} height={3.4} />
      <Ship shipType={shipType} at={at} motion="sea-toss">
        <g transform={`translate(${at.bow - at.x} 0)`}>
          <path
            d="M-2 0 Q 2 -14 9 -18 Q 6 -8 10 0 Z"
            fill={FOAM}
            opacity="0.85"
            className="sea-spray"
          />
        </g>
      </Ship>
      {!still && event.hullLost > 0 && <HullSplinters at={at} />}
      {!still && cargo && <CargoOverboard at={at} parcel={cargo} />}
      {still && cargo && <CargoAdrift at={at} parcel={cargo} />}
      {!still && men > 0 && <MenOverboard at={at} count={men} />}
      <ForeSwell />
      <Foam period={2.6} />
      <path d={RAIN} stroke="#d8dccf" strokeWidth="0.6" opacity="0.5" className="sea-rain" />
    </>
  )
}

/** A big dark sea rolling past in the foreground, hiding her keel as she wallows. */
const ForeSwell = () => {
  const parts = [`M -80 ${HEIGHT}`, `L -80 ${WATERLINE + 8}`]
  for (let x = -80; x < WIDTH + 80; x += 80) parts.push(`q 20 -10 40 -2 t 40 2`)
  parts.push(`L ${WIDTH + 80} ${HEIGHT} Z`)
  return (
    <g className="sea-swell" style={{ animationDuration: '3.2s', ['--swell' as string]: '-80px' }}>
      <path d={parts.join(' ')} fill="#33454a" opacity="0.8" />
    </g>
  )
}

const SPLINTERS = [
  [-12, -14],
  [9, -16],
  [-16, -4],
  [14, -6],
] as const

const HullSplinters = ({ at }: { at: Placing }) => (
  <g transform={`translate(${at.x + 6} ${at.deckY + 4})`}>
    {SPLINTERS.map(([sx, sy], i) => (
      <path
        key={`${sx}${sy}`}
        d="M-2 0 h4"
        stroke={WOOD_DARK}
        strokeWidth="1.4"
        className="battle-splinter battle-fx"
        style={vars({
          '--sx': `${sx}px`,
          '--sy': `${sy}px`,
          animationDelay: seconds(STORM_HIT + i * 0.05),
        })}
      />
    ))}
  </g>
)

/** Three parcels of the good sliding aft along the deck, over the side and away on the sea. */
const CargoOverboard = ({ at, parcel }: { at: Placing; parcel: Parcel }) => (
  <>
    {[0, 1, 2].map((i) => {
      const startX = at.x - (at.x - at.stern) * 0.45 + i * 11
      const startY = at.deckY - 3.5
      const dx = at.stern - 12 - i * 14 - startX
      const dy = WATERLINE + 1 - startY
      const delay = STORM_CARGO_AT + i * 0.25
      return (
        <g key={i}>
          <g transform={`translate(${startX} ${startY}) scale(${FIGURE})`}>
            <g
              className="sea-overboard battle-fx"
              style={vars({
                '--dx': `${dx / FIGURE}px`,
                '--dy': `${dy / FIGURE}px`,
                animationDelay: seconds(delay),
              })}
            >
              <ParcelShape parcel={parcel} />
            </g>
          </g>
          <Splash x={startX + dx} delay={delay + OVERBOARD_S * LAND_AT} />
        </g>
      )
    })}
  </>
)

/** After the storm: the lost parcels bobbing astern, out of reach. */
const CargoAdrift = ({ at, parcel }: { at: Placing; parcel: Parcel }) => (
  <>
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(${at.stern - 30 - i * 16} ${WATERLINE + 2}) scale(${FIGURE})`}>
        <g className="sea-bob" style={{ animationDelay: seconds(-i * 0.7) }}>
          <ParcelShape parcel={parcel} />
        </g>
      </g>
    ))}
  </>
)

/** Sailors torn off the rail by a sea, tumbling over the bow side; at most three are drawn. */
const MenOverboard = ({ at, count }: { at: Placing; count: number }) => (
  <>
    {Array.from({ length: count }, (_, i) => {
      const startX = at.bow - 8 - i * 11
      const startY = at.deckY + 1
      const dx = at.bow + 14 + i * 14 - startX
      const dy = WATERLINE + 3 - startY
      const delay = STORM_CREW_AT + i * 0.25
      return (
        <g key={i}>
          <g transform={`translate(${startX} ${startY}) scale(${FIGURE})`}>
            <g
              className="sea-fall battle-fx"
              style={vars({
                '--dx': `${dx / FIGURE}px`,
                '--dy': `${dy / FIGURE}px`,
                animationDelay: seconds(delay),
              })}
            >
              <Sailor />
            </g>
          </g>
          <Splash x={startX + dx} delay={delay + OVERBOARD_S * LAND_AT} />
        </g>
      )
    })}
  </>
)

/* ───────────── fair wind ───────────── */

const FAIR_TINTS: Tints = {
  skyTop: '#efe4c2',
  skyBottom: '#e6dab2',
  seaTop: '#a5b7aa',
  seaBottom: '#7b9087',
}

const GUSTS = [
  { y: 30, delay: 0 },
  { y: 48, delay: 0.6 },
  { y: 20, delay: 1.1 },
  { y: 58, delay: 1.5 },
  { y: 40, delay: 0.3 },
  { y: 70, delay: 0.9 },
  { y: 12, delay: 1.3 },
] as const

const FairWindScene = ({ shipType }: { shipType: ShipTypeId }) => {
  const at = placing(shipType, 176)
  return (
    <>
      <Backdrop id="fair" tints={FAIR_TINTS} />
      <circle cx="276" cy="20" r="11" fill="#ecd9a0" opacity="0.8" />
      <g className="sea-drift-fast" fill="#f8f2df" opacity="0.85">
        <ellipse cx="60" cy="18" rx="22" ry="4.5" />
        <ellipse cx="74" cy="14" rx="12" ry="4" />
        <ellipse cx="200" cy="30" rx="26" ry="4.5" />
        <ellipse cx="300" cy="44" rx="18" ry="3.5" />
      </g>
      <Gulls />
      <Swell rows={[72, 84, 100, 132]} period={1.8} />
      <Ship shipType={shipType} at={at} motion="sea-run">
        <g transform={`translate(${at.bow - at.x} 2)`}>
          <path d="M-4 0 Q 4 -6 12 0 Q 4 2 -4 0 Z" fill={FOAM} opacity="0.9" className="sea-wake" />
        </g>
      </Ship>
      <g
        className="sea-swell"
        style={{ animationDuration: '1s' }}
        stroke={FOAM}
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      >
        {[0, 40, 80].map((dx) => (
          <path
            key={dx}
            d={`M ${at.stern - 6 - dx} ${WATERLINE + 2} h -16 M ${at.stern - 20 - dx} ${WATERLINE + 6} h -10`}
            strokeWidth="1"
          />
        ))}
      </g>
      <Foam period={1.8} />
      <g fill="none" stroke="#4f6b2a" strokeLinecap="round" strokeWidth="1.7">
        {GUSTS.map(({ y, delay }) => (
          <path
            key={y}
            d={`M 0 ${y} q 12 -4 24 0 t 24 0 q 6 2 6 -3`}
            className="sea-gust"
            style={{ animationDelay: seconds(delay) }}
          />
        ))}
      </g>
    </>
  )
}

const Gulls = () => (
  <g fill="none" stroke={INK} strokeWidth="0.8" strokeLinecap="round">
    {[
      [110, 26, 0],
      [126, 34, 0.25],
      [232, 52, 0.5],
    ].map(([x, y, delay]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <g className="sea-hover" style={{ animationDelay: seconds(delay ?? 0) }}>
          <path
            d="M-4 0 q 2 -2.4 4 0 q 2 -2.4 4 0"
            className="sea-flap"
            style={{ animationDelay: seconds(delay ?? 0) }}
          />
        </g>
      </g>
    ))}
  </g>
)

/* ───────────── wreck ───────────── */

const WRECK_TINTS: Tints = {
  skyTop: '#e2dbc4',
  skyBottom: '#d3cbb0',
  seaTop: '#97a69d',
  seaBottom: '#74867e',
}

const HAUL_S = 1.8
const HAUL_GAP = 0.45

type WreckSceneProps = { gold: boolean; shipType: ShipTypeId; still: boolean }

const WreckScene = ({ gold, shipType, still }: WreckSceneProps) => {
  const at = placing(shipType, 112)
  const finds = gold ? [0] : [0, 1, 2]
  return (
    <>
      <Backdrop id="wreck" tints={WRECK_TINTS} />
      <g className="sea-drift" fill="#ece5cf" opacity="0.8">
        <ellipse cx="80" cy="16" rx="40" ry="6" />
        <ellipse cx="250" cy="22" rx="46" ry="6" />
      </g>
      <Swell rows={[74, 88, 104]} period={7} />
      <Flotsam />
      <Ship shipType={shipType} at={at} motion="sea-rock">
        {still && <Stowed at={at} gold={gold} />}
        {!still && (
          <g className="sea-appear" style={{ animationDelay: seconds(0.4 + (finds.length - 1) * HAUL_GAP + HAUL_S * 0.85) }}>
            <Stowed at={at} gold={gold} />
          </g>
        )}
      </Ship>
      {!still &&
        finds.map((i) => {
          const fromX = 196 + i * 18
          const fromY = WATERLINE + 1
          const toX = at.x + (at.bow - at.x) * 0.3 + i * 5
          const toY = at.deckY - 4 * FIGURE
          const delay = 0.4 + i * HAUL_GAP
          return (
            <g key={i}>
              <path
                d={`M ${toX} ${toY - 6} Q ${(toX + fromX) / 2} ${toY - 2} ${fromX} ${fromY - 3}`}
                fill="none"
                stroke="#3b2a1a"
                strokeWidth="0.6"
                strokeDasharray="120"
                className="sea-rope battle-fx"
                style={{ animationDelay: seconds(delay) }}
              />
              <g transform={`translate(${fromX} ${fromY}) scale(${FIGURE})`}>
                <g
                  className="sea-haul battle-fx"
                  style={vars({
                    '--dx': `${(toX - fromX) / FIGURE}px`,
                    '--dy': `${(toY - fromY) / FIGURE}px`,
                    animationDelay: seconds(delay),
                  })}
                >
                  {gold ? <Chest /> : <ParcelShape parcel="barrel" />}
                </g>
              </g>
            </g>
          )
        })}
      <Foam period={7} />
      {gold && (
        <Glints
          x={at.x + (at.bow - at.x) * 0.3}
          y={at.deckY - 8}
          delay={still ? 0 : 0.4 + HAUL_S}
        />
      )}
    </>
  )
}

/** What is left of someone else's ship: a broken mast with a rag of sail, planks and a spar. */
const Flotsam = () => (
  <g stroke={INK} strokeWidth="0.7" strokeLinejoin="round">
    <g transform={`translate(262 ${WATERLINE - 1})`}>
      <g className="sea-bob" style={{ animationDelay: '-0.8s' }}>
        <path d="M-26 2 L 18 -6" stroke={WOOD_DARK} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M-6 -2 L 4 -16 L 12 -12 Q 6 -8 6 -3 Z" fill="#e8dcbc" />
        <path d="M4 -16 L 16 -5" fill="none" strokeWidth="0.5" />
      </g>
    </g>
    <g transform={`translate(232 ${WATERLINE + 8})`}>
      <g className="sea-bob" style={{ animationDelay: '-1.6s' }}>
        <rect x="-9" y="-1.2" width="18" height="2.4" fill={WOOD} transform="rotate(-8)" />
      </g>
    </g>
    <g transform={`translate(296 ${WATERLINE + 12})`}>
      <g className="sea-bob" style={{ animationDelay: '-0.3s' }}>
        <rect x="-7" y="-1.2" width="14" height="2.4" fill={WOOD} transform="rotate(12)" />
      </g>
    </g>
  </g>
)

/** A sea chest, iron-bound. */
const Chest = () => (
  <g stroke={INK} strokeWidth="0.6">
    <path d="M-5 -1 Q 0 -6 5 -1 Z" fill="#6b4220" />
    <rect x="-5" y="-1" width="10" height="5.5" fill={WOOD} />
    <path d="M-5 1 H 5" stroke="#2a2420" strokeWidth="0.8" />
    <rect x="-1" y="0" width="2" height="2" fill={GOLD} strokeWidth="0.4" />
  </g>
)

/** The haul, safe on deck. */
const Stowed = ({ at, gold }: { at: Placing; gold: boolean }) => {
  const x = (at.bow - at.x) * 0.3
  const deck = at.deckY - WATERLINE
  return gold ? (
    <g transform={`translate(${x} ${deck - 4.5 * FIGURE}) scale(${FIGURE})`}>
      <Chest />
    </g>
  ) : (
    <g transform={`translate(${x} ${deck - 3.5 * FIGURE}) scale(${FIGURE})`}>
      {[
        [-3.5, 0],
        [3.5, 0],
        [0, -6.5],
      ].map(([bx, by]) => (
        <g key={`${bx}${by}`} transform={`translate(${bx} ${by})`}>
          <ParcelShape parcel="barrel" />
        </g>
      ))}
    </g>
  )
}

const Glints = ({ x, y, delay }: { x: number; y: number; delay: number }) => (
  <g fill="#e2c46e" stroke="#8a6420" strokeWidth="0.3">
    {[
      [-6, -4, 0],
      [5, -8, 0.4],
      [1, 1, 0.8],
    ].map(([dx, dy, d]) => (
      <path
        key={`${dx}${dy}`}
        transform={`translate(${x + (dx ?? 0)} ${y + (dy ?? 0)})`}
        d="M0 -3 L 0.8 -0.8 L 3 0 L 0.8 0.8 L 0 3 L -0.8 0.8 L -3 0 L -0.8 -0.8 Z"
        className="sea-glint"
        style={{ animationDelay: seconds(delay + (d ?? 0)) }}
      />
    ))}
  </g>
)

/* ───────────── sickness ───────────── */

const SICK_TINTS: Tints = {
  skyTop: '#d9d2ba',
  skyBottom: '#ccc5aa',
  seaTop: '#a2ab9b',
  seaBottom: '#8a958a',
}

type SicknessSceneProps = {
  sick: number
  medicine: boolean
  died: boolean
  shipType: ShipTypeId
  still: boolean
}

const SicknessScene = ({ sick, medicine, died, shipType, still }: SicknessSceneProps) => {
  const at = placing(shipType, 160)
  const lying = Math.min(3, sick)
  const deck = at.deckY - WATERLINE
  const span = at.bow - at.stern
  return (
    <>
      <Backdrop id="sick" tints={SICK_TINTS} />
      <circle cx="70" cy="26" r="10" fill="#e6dcbc" opacity="0.7" />
      <Swell rows={[76, 92, 108]} period={14} stroke="#e6e6d6" height={1.2} />
      <g fill="#f3eedc" opacity="0.3">
        <rect className="sea-haze" x="-40" y="52" width="200" height="8" rx="4" />
        <rect
          className="sea-haze"
          style={{ animationDelay: '-4s' }}
          x="140"
          y="70"
          width="220"
          height="7"
          rx="3.5"
        />
        <rect
          className="sea-haze"
          style={{ animationDelay: '-8s' }}
          x="20"
          y="98"
          width="180"
          height="6"
          rx="3"
        />
      </g>
      <Ship shipType={shipType} at={at} motion="sea-drowse" halfMast={died}>
        {Array.from({ length: lying }, (_, i) => {
          const x = -span * 0.3 + i * span * 0.22
          return (
            <g key={i} transform={`translate(${x} ${deck - 2}) scale(2.3)`}>
              <Sailor lying />
              <path
                d="M-3 -5 q 1 -1.5 0 -3 q -1 -1.5 0 -3"
                fill="none"
                stroke="#8a3a1e"
                strokeWidth="0.6"
                strokeLinecap="round"
                className="sea-fever"
                style={{ animationDelay: seconds(i * 0.5) }}
              />
            </g>
          )
        })}
        {medicine && (
          <g
            transform={`translate(${span * 0.3} ${deck - 3 * FIGURE}) scale(${FIGURE})`}
            className={still ? undefined : 'sea-appear'}
            style={still ? undefined : { animationDelay: '0.8s' }}
          >
            <MedicineChest />
          </g>
        )}
      </Ship>
      <Foam period={14} />
    </>
  )
}

/** The surgeon's chest, open, with flasks of physic inside. */
const MedicineChest = () => (
  <g stroke={INK} strokeWidth="0.5">
    <path d="M-4.5 -2 L -3.5 -6.5 H 4.5 L 4.5 -2 Z" fill="#6b4220" />
    <rect x="-4.5" y="-2" width="9" height="4.5" fill={WOOD} />
    <path d="M-2.5 -2 V -4.5 M 0 -2 V -5 M 2.5 -2 V -4" stroke="#4f6b2a" strokeWidth="1.2" />
  </g>
)
