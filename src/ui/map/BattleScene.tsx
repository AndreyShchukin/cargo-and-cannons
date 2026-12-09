import type { CSSProperties, ReactNode } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import type { Range } from '../../data/battle.ts'
import type { BattleEnd, Order, RoundReport, Shot } from '../../engine/battle.ts'
import { formatSailors } from '../format.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { shipSize } from '../ships/shipBuilds.ts'
import type { ShipLook } from '../ships/shipLooks.ts'

/** How long one round plays out on the scene, in milliseconds; the card waits this long. */
export const ROUND_MS = 2300

/** One ship on the scene: what she is, how she is inked and how much of her hull is left. */
export type SceneShip = {
  type: ShipTypeId
  look: ShipLook
  hullShare: number
  /** Share of her rigging left: torn sails show below 70%. */
  rigging: number
  cannons: number
}

type BattleSceneProps = {
  ours: SceneShip
  theirs: SceneShip
  /** How far apart the ships lie now (after the round, if one is played). */
  range: Range
  /** The round to play out; the scene restarts its animations for each new one. */
  round?: RoundReport | undefined
  /** How the battle ended, played once the last round is over. */
  finale?: BattleEnd | undefined
}

const WIDTH = 320
const HEIGHT = 128
const HORIZON = 58
const WATERLINE = 100
const SCALE = 2.7
const OUR_X = 84
const THEIR_X = 236
/** How much farther apart the ships lie out of easy reach. */
const FAR_OFFSET = 24
/** When the guns fire, how long a shot flies, and when the boarders clash, in seconds. */
const FIRE_AT = 0.35
const FLIGHT = 0.5
const CLASH_AT = 1.2

type Side = 'ours' | 'theirs'

/** Where each ship lies along the strip of sea. */
type Places = { ours: number; theirs: number }

const vars = (values: Record<string, string>): CSSProperties => values as CSSProperties

const seconds = (value: number): string => `${value.toFixed(2)}s`

/**
 * The two ships on a strip of open sea, rocking on the swell. Each round the
 * guns fire first, from where the ships lie, then the ships close or open as
 * ordered and boarders cross; the hits, splashes and losses show where they
 * land. Drawn in the chart's inks, nothing bright.
 */
export const BattleScene = ({ ours, theirs, range, round, finale }: BattleSceneProps) => {
  const at = placesAt(round ? round.from : range, ours.type, theirs.type)
  const shift = round ? shiftOf(round, ours.type, theirs.type) : { ours: 0, theirs: 0 }
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="aspect-[5/2] w-full rounded border border-amber-900/30"
      aria-hidden="true"
    >
      <Backdrop />
      <ShipOnScene
        side="ours"
        ship={ours}
        x={at.ours}
        shift={shift.ours}
        finale={finale === 'escaped' ? 'escaped' : undefined}
      />
      <ShipOnScene
        side="theirs"
        ship={theirs}
        x={at.theirs}
        shift={shift.theirs}
        finale={finale === 'escaped' ? undefined : finale}
      />
      <Foam />
      {round && <RoundEffects round={round} ours={ours} theirs={theirs} at={at} />}
    </svg>
  )
}

/** Sky, a far coast and the sea, in the map's parchment and slate. */
const Backdrop = () => (
  <>
    <defs>
      <linearGradient id="battle-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#efe6cb" />
        <stop offset="1" stopColor="#e2d8b8" />
      </linearGradient>
      <linearGradient id="battle-sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#a9b5a4" />
        <stop offset="1" stopColor="#7f9089" />
      </linearGradient>
    </defs>
    <rect width={WIDTH} height={HEIGHT} fill="url(#battle-sky)" />
    <g className="battle-cloud" fill="#f6f0dc" opacity="0.8">
      <ellipse cx="60" cy="16" rx="22" ry="4.5" />
      <ellipse cx="74" cy="12" rx="12" ry="4.5" />
      <ellipse cx="236" cy="24" rx="26" ry="4.5" />
      <ellipse cx="252" cy="20" rx="12" ry="4" />
    </g>
    <path
      d={`M0 ${HORIZON} q 20 -6 38 -3 t 36 -2 t 26 5 Z M 250 ${HORIZON} q 20 -8 42 -5 t 28 -2 V ${HORIZON} Z`}
      fill="#b7ad8c"
      opacity="0.7"
    />
    <rect y={HORIZON} width={WIDTH} height={HEIGHT - HORIZON} fill="url(#battle-sea)" />
    <path d={`M0 ${HORIZON} H${WIDTH}`} stroke="#5a3c20" strokeWidth="0.5" opacity="0.5" />
    <g className="battle-swell" fill="none" stroke="#e9ecdd" strokeLinecap="round" opacity="0.5">
      {[66, 78, 112, 122].map((y, row) => (
        <path key={y} d={waveRow(y, row % 2 === 0 ? 0 : 20)} strokeWidth={row < 2 ? 0.6 : 0.9} />
      ))}
    </g>
  </>
)

/** Foam along the waterline, drawn over the hulls so the ships sit in the sea. */
const Foam = () => (
  <g className="battle-swell" fill="none" stroke="#eef0e4" strokeLinecap="round" opacity="0.7">
    <path d={waveRow(WATERLINE + 3, 10)} strokeWidth="1.1" />
  </g>
)

const waveRow = (y: number, offset: number): string => {
  const parts: string[] = []
  for (let x = -40 + offset; x < WIDTH + 40; x += 40) parts.push(`M ${x} ${y} q 5 -2.2 10 0 t 10 0`)
  return parts.join(' ')
}

/** Clear water between the two hulls at the usual distance. */
const gapBetween = (ours: ShipTypeId, theirs: ShipTypeId): number =>
  THEIR_X - shipSize(theirs).half * SCALE - (OUR_X + shipSize(ours).half * SCALE)

/** Hull to hull the gap is nearly closed; bowsprits may cross. */
const placesAt = (range: Range, ours: ShipTypeId, theirs: ShipTypeId): Places => {
  if (range === 'far')
    return {
      ours: Math.max(OUR_X - FAR_OFFSET, shipSize(ours).half * SCALE + 4),
      theirs: Math.min(THEIR_X + FAR_OFFSET, WIDTH - shipSize(theirs).half * SCALE - 4),
    }
  if (range === 'near') return { ours: OUR_X, theirs: THEIR_X }
  const half = Math.max(0, gapBetween(ours, theirs) - 6) / 2
  return { ours: OUR_X + half, theirs: THEIR_X - half }
}

const isMove = (order: Order): boolean => order === 'close' || order === 'open' || order === 'flee'

/** How far each ship sails in the round: the one that moved covers the change, or both share it. */
const shiftOf = (round: RoundReport, ours: ShipTypeId, theirs: ShipTypeId): Places => {
  const from = placesAt(round.from, ours, theirs)
  const to = placesAt(round.to, ours, theirs)
  const change = to.theirs - to.ours - (from.theirs - from.ours)
  const oursMoved = isMove(round.ours) || (round.boarding?.by === 'them' && round.boarding.slipped)
  const theirsMoved =
    isMove(round.theirs) || (round.boarding?.by === 'us' && round.boarding.slipped)
  if (oursMoved && !theirsMoved) return { ours: -change, theirs: 0 }
  if (theirsMoved && !oursMoved) return { ours: 0, theirs: change }
  return { ours: -change / 2, theirs: change / 2 }
}

type ShipOnSceneProps = {
  side: Side
  ship: SceneShip
  x: number
  /** How far she sails this round, once the guns have fired. */
  shift: number
  finale?: BattleEnd | undefined
}

const FINALE_CLASS = {
  sunk: 'battle-sink',
  withdrew: 'battle-sail-away',
  escaped: 'battle-sail-away-left',
  captured: '',
  beaten: '',
} as const satisfies Record<BattleEnd, string>

const ShipOnScene = ({ side, ship, x, shift, finale }: ShipOnSceneProps) => {
  const flip = side === 'theirs'
  const size = shipSize(ship.type)
  const lean = ship.hullShare < 0.3 ? (flip ? -3 : 3) : 0
  const finaleClass = finale ? FINALE_CLASS[finale] : ''
  return (
    <g transform={`translate(${x} ${WATERLINE})`}>
      <g
        className={`${shift !== 0 ? 'battle-shift' : ''} ${finaleClass}`}
        style={vars({ '--dx': `${shift}px` })}
      >
        <g className="battle-rock" style={{ animationDelay: side === 'ours' ? '0s' : '-1.3s' }}>
          <g transform={`rotate(${lean}) scale(${flip ? -SCALE : SCALE} ${SCALE})`}>
            <ShipFigure type={ship.type} look={ship.look} />
          </g>
          {ship.rigging < 0.7 && (
            <TornRigging height={size.height * SCALE} heavy={ship.rigging < 0.4} />
          )}
          {ship.hullShare < 0.6 && <DamageSmoke deck={size.deck * SCALE} heavy={lean !== 0} />}
        </g>
        {finale === 'captured' && <WhiteFlag height={size.height * SCALE} flip={flip} />}
      </g>
    </g>
  )
}

/** Rents in the canvas and loose ends of rope where chain shot has gone through. */
const TornRigging = ({ height, heavy }: { height: number; heavy: boolean }) => (
  <g stroke="#2f1e0f" strokeWidth="0.9" strokeLinecap="round" fill="#d8ccad">
    {(heavy ? [-9, -2, 5, 10] : [-5, 6]).map((dx, i) => {
      const y = -height * (0.45 + (i % 3) * 0.12)
      return <path key={dx} d={`M ${dx} ${y} l 2.5 3 l -1 1.5 l 2 2.5`} fill="none" />
    })}
  </g>
)

/** Smoke from a battered deck, thicker when she is near done for. */
const DamageSmoke = ({ deck, heavy }: { deck: number; heavy: boolean }) => (
  <g fill="#6f665a">
    {(heavy ? [-8, 2, 10] : [-4, 6]).map((dx, i) => (
      <circle
        key={dx}
        cx={dx}
        cy={-deck - 2}
        r="4.5"
        className="battle-smoke-rise"
        style={{ animationDelay: `${i * 0.7}s` }}
      />
    ))}
  </g>
)

/** A white cloth run up the mast: she has struck her colours. */
const WhiteFlag = ({ height, flip }: { height: number; flip: boolean }) => (
  <g className="battle-fade-in" transform={`translate(0 ${-height - 2}) scale(${flip ? -1 : 1} 1)`}>
    <path d="M0 0 V 12" stroke="#2f1e0f" strokeWidth="0.8" />
    <path
      d="M0 0 q 6 -1.5 12 1 q -2 3 0 6 q -6 -2.5 -12 -1 Z"
      fill="#f7f2e2"
      stroke="#2f1e0f"
      strokeWidth="0.5"
    />
  </g>
)

type RoundEffectsProps = { round: RoundReport; ours: SceneShip; theirs: SceneShip; at: Places }

/** Everything that flies and bursts in one round, and the losses it leaves. */
const RoundEffects = ({ round, ours, theirs, at }: RoundEffectsProps) => {
  const boarded = round.boarding !== undefined && !round.boarding.slipped
  const lossDelay = boarded ? CLASH_AT + 0.5 : FIRE_AT + FLIGHT + 0.15
  return (
    <g>
      {isShot(round.ours) && (
        <Volley
          from="ours"
          shot={round.ours}
          shooter={ours}
          target={theirs}
          at={at}
          hit={round.hullDealt > 0 || round.killed > 0 || round.riggingDealt > 0}
        />
      )}
      {isShot(round.theirs) && (
        <Volley
          from="theirs"
          shot={round.theirs}
          shooter={theirs}
          target={ours}
          at={at}
          hit={round.hullTaken > 0 || round.lost > 0 || round.riggingTaken > 0}
        />
      )}
      {round.repaired !== undefined && round.repaired > 0 && (
        <Repair x={at.ours} ship={ours} mended={round.repaired} />
      )}
      {round.boarding && (
        <Boarding ours={ours} theirs={theirs} at={at} slipped={round.boarding.slipped === true} />
      )}
      <Losses
        x={at.ours}
        top={WATERLINE - shipSize(ours.type).height * SCALE}
        hull={round.hullTaken}
        men={round.lost}
        rigging={round.riggingTaken}
        delay={lossDelay}
      />
      <Losses
        x={at.theirs}
        top={WATERLINE - shipSize(theirs.type).height * SCALE}
        hull={round.hullDealt}
        men={round.killed}
        rigging={round.riggingDealt}
        delay={lossDelay}
      />
    </g>
  )
}

const isShot = (order: Order): order is Shot =>
  order === 'round' || order === 'chain' || order === 'grape'

type VolleyProps = {
  from: Side
  shot: Shot
  shooter: SceneShip
  target: SceneShip
  at: Places
  hit: boolean
}

type Point = { x: number; y: number }

/** How many shots to draw for a broadside of so many guns. */
const shotsFor = (shot: Shot, cannons: number): number =>
  shot === 'grape'
    ? Math.min(10, Math.max(4, cannons))
    : Math.min(5, Math.max(1, Math.ceil(cannons / 3)))

/** Where a shot lands on her when it hits: round shot in the hull, chain in the sails, grape on deck. */
const landingOn = (shot: Shot, x: number, type: ShipTypeId, i: number): Point => {
  const size = shipSize(type)
  const spread = (((i * 37) % 9) - 4) * size.half * SCALE * 0.1
  if (shot === 'chain')
    return { x: x + spread, y: WATERLINE - size.height * SCALE * (0.45 + (i % 3) * 0.12) }
  if (shot === 'grape')
    return { x: x + spread * 1.4, y: WATERLINE - size.deck * SCALE - 2 - (i % 4) * 2 }
  return { x: x + spread, y: WATERLINE - size.deck * SCALE * (0.3 + (i % 3) * 0.2) }
}

/** A broadside: flashes along the gun deck, smoke, shot in flight, then what it hits or the splash. */
const Volley = ({ from, shot, shooter, target, at, hit }: VolleyProps) => {
  const dir = from === 'ours' ? 1 : -1
  const toSide: Side = from === 'ours' ? 'theirs' : 'ours'
  const shooterSize = shipSize(shooter.type)
  const targetSize = shipSize(target.type)
  const count = shotsFor(shot, shooter.cannons)
  const guns = Math.min(5, count)
  const muzzleY = WATERLINE - shooterSize.deck * SCALE * 0.55
  const muzzleAt = (i: number): Point => {
    const g = i % guns
    const along = guns === 1 ? 0 : (g / (guns - 1) - 0.5) * shooterSize.half * SCALE * 1.1
    return { x: at[from] + along, y: muzzleY }
  }
  const near = at[toSide] - dir * targetSize.half * SCALE
  const effects: ReactNode[] = Array.from({ length: count }, (_, i) => {
    const muzzle = muzzleAt(i)
    const fire = FIRE_AT + (i % guns) * 0.07 + (shot === 'grape' ? Math.floor(i / guns) * 0.03 : 0)
    const land = hit
      ? landingOn(shot, at[toSide], target.type, i)
      : { x: near - dir * (8 + ((i * 13) % 14)), y: WATERLINE + 2 + (i % 2) * 3 }
    return (
      <g key={i}>
        {i < guns && <MuzzleFlash x={muzzle.x} y={muzzle.y} dir={dir} delay={fire} />}
        <Projectile shot={shot} from={muzzle} to={land} delay={fire} />
        {!hit && <Splash x={land.x} delay={fire + FLIGHT} small={shot === 'grape'} />}
        {hit && shot === 'round' && <Splinters x={land.x} y={land.y} delay={fire + FLIGHT} />}
        {hit && shot === 'chain' && <Shreds x={land.x} y={land.y} delay={fire + FLIGHT} />}
        {hit && shot === 'grape' && <Puff x={land.x} y={land.y} delay={fire + FLIGHT} />}
      </g>
    )
  })
  return <g className="battle-fx">{effects}</g>
}

const MuzzleFlash = ({ x, y, dir, delay }: Point & { dir: number; delay: number }) => (
  <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
    <g className="battle-smoke" style={{ animationDelay: seconds(delay) }}>
      <circle cx="8" cy="-1" r="6" fill="#e9e2cf" />
      <circle cx="15" cy="-4" r="4.5" fill="#ddd5c0" />
    </g>
    <path
      d="M0 0 l 11 -4 l -3 4 l 3 4 Z"
      fill="#d9a441"
      stroke="#a3502a"
      strokeWidth="0.4"
      className="battle-flash"
      style={{ animationDelay: seconds(delay) }}
    />
  </g>
)

/** Round shot is a ball, chain shot two balls on a chain, grape a scatter of small shot. */
const Projectile = ({
  shot,
  from,
  to,
  delay,
}: {
  shot: Shot
  from: Point
  to: Point
  delay: number
}) => (
  <g transform={`translate(${from.x} ${from.y})`}>
    <g
      className="battle-ball"
      style={vars({
        '--bx': `${to.x - from.x}px`,
        '--by': `${to.y - from.y}px`,
        animationDelay: seconds(delay),
      })}
    >
      {shot === 'round' && <circle r="2.2" fill="#2a2420" />}
      {shot === 'chain' && (
        <g className="battle-spin" fill="#2a2420">
          <path d="M-3 0 H3" stroke="#2a2420" strokeWidth="0.7" />
          <circle cx="-3" r="1.6" />
          <circle cx="3" r="1.6" />
        </g>
      )}
      {shot === 'grape' && <circle r="1" fill="#2a2420" />}
    </g>
  </g>
)

const Splash = ({ x, delay, small }: { x: number; delay: number; small: boolean }) => (
  <g
    transform={`translate(${x} ${WATERLINE + 4}) scale(${small ? 0.5 : 1})`}
    fill="#eef0e4"
    stroke="#7f9089"
    strokeWidth="0.4"
  >
    <path
      d="M-4.5 0 Q -3 -13 0 -18 Q 3 -13 4.5 0 Z"
      className="battle-splash"
      style={{ animationDelay: seconds(delay) }}
    />
  </g>
)

const SPLINTER_DIRS = [
  [-9, -11],
  [8, -12],
  [-12, -3],
  [11, -5],
] as const

const Splinters = ({ x, y, delay }: Point & { delay: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle
      r="6"
      fill="#d9a441"
      opacity="0.8"
      className="battle-flash"
      style={{ animationDelay: seconds(delay) }}
    />
    {SPLINTER_DIRS.map(([sx, sy]) => (
      <path
        key={`${sx}${sy}`}
        d="M-2 0 h4"
        stroke="#5a3c20"
        strokeWidth="1.4"
        className="battle-splinter"
        style={vars({ '--sx': `${sx}px`, '--sy': `${sy}px`, animationDelay: seconds(delay) })}
      />
    ))}
  </g>
)

/** Torn canvas and cordage fluttering down from the sails. */
const Shreds = ({ x, y, delay }: Point & { delay: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {SPLINTER_DIRS.map(([sx, sy]) => (
      <path
        key={`${sx}${sy}`}
        d="M-2 -1.5 l 4 0.5 l -1 2.5 l -3.5 -0.5 Z"
        fill="#efe3c4"
        stroke="#5a3c20"
        strokeWidth="0.4"
        className="battle-splinter"
        style={vars({
          '--sx': `${sx}px`,
          '--sy': `${-sy * 1.2}px`,
          animationDelay: seconds(delay),
        })}
      />
    ))}
  </g>
)

/** A small burst of dust and splinters on deck where the grape strikes. */
const Puff = ({ x, y, delay }: Point & { delay: number }) => (
  <circle
    cx={x}
    cy={y}
    r="2.5"
    fill="#cfc6ae"
    className="battle-smoke"
    style={{ animationDelay: seconds(delay) }}
  />
)

/** Grapnels thrown across, then steel flashing where the crews meet; or the lines falling short. */
type BoardingProps = { ours: SceneShip; theirs: SceneShip; at: Places; slipped: boolean }

const Boarding = ({ ours, theirs, at, slipped }: BoardingProps) => {
  const ourEdge = at.ours + shipSize(ours.type).half * SCALE
  const theirEdge = at.theirs - shipSize(theirs.type).half * SCALE
  const midX = (ourEdge + theirEdge) / 2
  const deckY = WATERLINE - Math.max(shipSize(ours.type).deck, shipSize(theirs.type).deck) * SCALE
  return (
    <g className="battle-fx">
      {[-6, 0, 6].map((dy, i) => (
        <path
          key={dy}
          d={`M ${ourEdge - 10} ${deckY - 4 + dy * 0.3} Q ${midX} ${deckY - 18 + dy} ${theirEdge + 10} ${deckY - 2}`}
          fill="none"
          stroke="#3b2a1a"
          strokeWidth="0.6"
          strokeDasharray="60"
          className="battle-hook"
          style={{ animationDelay: seconds(CLASH_AT - 0.45 + i * 0.08) }}
        />
      ))}
      {!slipped && (
        <g transform={`translate(${midX} ${deckY - 12})`}>
          <g className="battle-clash" style={{ animationDelay: seconds(CLASH_AT) }}>
            <path
              d="M-7 7 L 7 -7 M 5 -9 L 9 -5 M 7 7 L -7 -7 M -5 -9 L -9 -5"
              stroke="#2f1e0f"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <circle r="11" fill="none" stroke="#d9a441" strokeWidth="0.8" opacity="0.7" />
          </g>
          {[-10, 9, -4].map((dx, i) => (
            <circle
              key={dx}
              cx={dx}
              cy={6 + i * 2}
              r="3"
              fill="#cfc6ae"
              className="battle-smoke"
              style={{ animationDelay: seconds(CLASH_AT + 0.2 + i * 0.25) }}
            />
          ))}
        </g>
      )}
    </g>
  )
}

type LossesProps = {
  x: number
  top: number
  hull: number
  men: number
  rigging: number
  delay: number
}

/** What a ship lost this round, rising over her mastheads and fading. */
const Losses = ({ x, top, hull, men, rigging, delay }: LossesProps) => {
  const lines = [
    hull > 0 ? { text: `−${hull} корпусу`, fill: '#8a3a1e', size: 10 } : undefined,
    rigging > 0
      ? { text: `−${Math.round(rigging * 100)}% вітрил`, fill: '#3f5a66', size: 9 }
      : undefined,
    men > 0 ? { text: `−${formatSailors(men)}`, fill: '#5a3c20', size: 9 } : undefined,
  ].filter((line) => line !== undefined)
  if (lines.length === 0) return null
  const firstY = Math.max(12, top - 4 - (lines.length - 1) * 10)
  return (
    <g
      className="battle-float"
      style={{ animationDelay: seconds(delay) }}
      fontFamily="ui-sans-serif, system-ui, sans-serif"
      fontWeight="700"
      textAnchor="middle"
      paintOrder="stroke"
      stroke="#f4e9cc"
      strokeWidth="2.5"
    >
      {lines.map((line, i) => (
        <text key={line.text} x={x} y={firstY + i * 10.5} fontSize={line.size} fill={line.fill}>
          {line.text}
        </text>
      ))}
    </g>
  )
}

type RepairProps = { x: number; ship: SceneShip; mended: number }

/** Carpenters at work: mallets rising and falling along the hull, and what they mended. */
const Repair = ({ x, ship, mended }: RepairProps) => {
  const size = shipSize(ship.type)
  const deckY = WATERLINE - size.deck * SCALE
  return (
    <g>
      <g className="battle-fx" stroke="#2f1e0f" strokeWidth="1" strokeLinecap="round">
        {[-0.5, 0, 0.45].map((along, i) => (
          <g key={along} transform={`translate(${x + along * size.half * SCALE} ${deckY + 4})`}>
            <g className="battle-hammer" style={{ animationDelay: seconds(0.3 + i * 0.15) }}>
              <path d="M0 0 V -6" />
              <path d="M-2.5 -6 H 2.5" strokeWidth="2.2" />
            </g>
          </g>
        ))}
      </g>
      <g
        className="battle-float"
        style={{ animationDelay: seconds(0.6) }}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontWeight="700"
        textAnchor="middle"
        paintOrder="stroke"
        stroke="#f4e9cc"
        strokeWidth="2.5"
      >
        <text
          x={x}
          y={Math.max(12, WATERLINE - size.height * SCALE - 4)}
          fontSize="10"
          fill="#4f6b2a"
        >
          +{mended} корпусу
        </text>
      </g>
    </g>
  )
}
