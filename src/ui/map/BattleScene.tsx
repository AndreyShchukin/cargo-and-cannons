import type { CSSProperties, ReactNode } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import type { BattleEnd, RoundReport } from '../../engine/battle.ts'
import { formatSailors } from '../format.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { shipSize } from '../ships/shipBuilds.ts'
import type { ShipLook } from '../ships/shipLooks.ts'

/** How long one round plays out on the scene, in milliseconds; the card waits this long. */
export const ROUND_MS = 2300

/** One ship on the scene: what she is, how she is inked and how much of her hull is left. */
export type SceneShip = { type: ShipTypeId; look: ShipLook; hullShare: number; cannons: number }

type BattleSceneProps = {
  ours: SceneShip
  theirs: SceneShip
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
/** How far a ship slips aside when she manoeuvres. */
const DODGE = 20
/** When the guns fire, how long a ball flies, and when the boarders clash, in seconds. */
const FIRE_AT = 0.35
const FLIGHT = 0.5
const CLASH_AT = 0.75

type Side = 'ours' | 'theirs'

/** Where each ship stands at the moment of impact, after closing in or slipping aside. */
type Moves = { ours: number; theirs: number }

const vars = (values: Record<string, string>): CSSProperties => values as CSSProperties

const seconds = (value: number): string => `${value.toFixed(2)}s`

/**
 * The two ships on a strip of open sea, rocking on the swell. Each round they
 * close, fire or slip aside as the tactics say; the hits, splashes and losses
 * show where they land. Drawn in the chart's inks, nothing bright.
 */
export const BattleScene = ({ ours, theirs, round, finale }: BattleSceneProps) => {
  const moves = round ? movesOf(round, ours.type, theirs.type) : { ours: 0, theirs: 0 }
  const alongside = finale === 'beaten' ? boardingGap(ours.type, theirs.type) : 0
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
        motion={round ? motionOf(round.ours, moves.ours) : undefined}
        finale={finale === 'beaten' ? 'beaten' : undefined}
      />
      <ShipOnScene
        side="theirs"
        ship={theirs}
        motion={round ? motionOf(round.theirs, moves.theirs) : undefined}
        finale={finale}
        restAt={-alongside}
      />
      <Foam />
      {round && <RoundEffects round={round} ours={ours} theirs={theirs} moves={moves} />}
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

/** How a ship moves in a round: closing to board or slipping aside, by so many units. */
type Motion = { kind: 'advance' | 'dodge'; dx: number }

const motionOf = (tactic: RoundReport['ours'], dx: number): Motion | undefined => {
  if (tactic === 'manoeuvre') return { kind: 'dodge', dx }
  if (tactic === 'boarding') return { kind: 'advance', dx }
  return undefined
}

/** Clear water between the two hulls. */
const gapBetween = (ours: ShipTypeId, theirs: ShipTypeId): number =>
  THEIR_X - shipSize(theirs).half * SCALE - (OUR_X + shipSize(ours).half * SCALE)

/** Boarders close until the hulls nearly touch; bowsprits may cross. */
const boardingGap = (ours: ShipTypeId, theirs: ShipTypeId): number =>
  Math.max(0, gapBetween(ours, theirs) - 6)

/** Where each ship stands when the shots land: boarders close the gap, manoeuvres slip aside. */
const movesOf = (round: RoundReport, ours: ShipTypeId, theirs: ShipTypeId): Moves => {
  const gap = boardingGap(ours, theirs)
  const bothBoard = round.ours === 'boarding' && round.theirs === 'boarding'
  const close = bothBoard ? gap / 2 : gap
  const step = (tactic: RoundReport['ours'], sign: number): number =>
    tactic === 'boarding' ? sign * close : tactic === 'manoeuvre' ? -sign * DODGE : 0
  return { ours: step(round.ours, 1), theirs: step(round.theirs, -1) }
}

type ShipOnSceneProps = {
  side: Side
  ship: SceneShip
  motion?: Motion | undefined
  finale?: BattleEnd | undefined
  /** Where she lies once the battle is over, off her usual place. */
  restAt?: number
}

const FINALE_CLASS = {
  sunk: 'battle-sink',
  withdrew: 'battle-sail-away',
  captured: '',
  beaten: '',
} as const satisfies Record<BattleEnd, string>

const ShipOnScene = ({ side, ship, motion, finale, restAt = 0 }: ShipOnSceneProps) => {
  const x = side === 'ours' ? OUR_X : THEIR_X
  const flip = side === 'theirs'
  const size = shipSize(ship.type)
  const lean = ship.hullShare < 0.3 ? (flip ? -3 : 3) : 0
  const motionClass = motion ? (motion.kind === 'advance' ? 'battle-advance' : 'battle-dodge') : ''
  const finaleClass = finale ? FINALE_CLASS[finale] : ''
  return (
    <g transform={`translate(${x + restAt} ${WATERLINE})`}>
      <g
        className={`${motionClass} ${finaleClass}`}
        style={vars({ '--dx': `${motion?.dx ?? 0}px` })}
      >
        <g className="battle-rock" style={{ animationDelay: side === 'ours' ? '0s' : '-1.3s' }}>
          <g transform={`rotate(${lean}) scale(${flip ? -SCALE : SCALE} ${SCALE})`}>
            <ShipFigure type={ship.type} look={ship.look} />
          </g>
          {ship.hullShare < 0.6 && <DamageSmoke deck={size.deck * SCALE} heavy={lean !== 0} />}
        </g>
        {finale === 'captured' && <WhiteFlag height={size.height * SCALE} flip={flip} />}
      </g>
    </g>
  )
}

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

type RoundEffectsProps = { round: RoundReport; ours: SceneShip; theirs: SceneShip; moves: Moves }

/** Everything that flies and bursts in one round, and the losses it leaves. */
const RoundEffects = ({ round, ours, theirs, moves }: RoundEffectsProps) => {
  const boarded = round.boarding !== undefined
  return (
    <g>
      {round.ours === 'volley' && (
        <Volley
          from="ours"
          shooter={ours}
          target={theirs}
          moves={moves}
          hit={round.hullDealt > 0}
        />
      )}
      {round.theirs === 'volley' && (
        <Volley
          from="theirs"
          shooter={theirs}
          target={ours}
          moves={moves}
          hit={round.hullTaken > 0}
        />
      )}
      {boarded && <Boarding ours={ours} theirs={theirs} moves={moves} />}
      <Losses
        x={OUR_X + moves.ours}
        top={WATERLINE - shipSize(ours.type).height * SCALE}
        hull={round.hullTaken}
        men={round.lost}
        delay={boarded ? CLASH_AT + 0.6 : FIRE_AT + FLIGHT + 0.15}
      />
      <Losses
        x={THEIR_X + moves.theirs}
        top={WATERLINE - shipSize(theirs.type).height * SCALE}
        hull={round.hullDealt}
        men={round.killed}
        delay={boarded ? CLASH_AT + 0.6 : FIRE_AT + FLIGHT + 0.15}
      />
    </g>
  )
}

type VolleyProps = {
  from: Side
  shooter: SceneShip
  target: SceneShip
  moves: Moves
  hit: boolean
}

/** A broadside: flashes along the gun deck, smoke, balls in flight, then splinters or splashes. */
const Volley = ({ from, shooter, target, moves, hit }: VolleyProps) => {
  const dir = from === 'ours' ? 1 : -1
  const fromX = (from === 'ours' ? OUR_X : THEIR_X) + moves[from]
  const toSide: Side = from === 'ours' ? 'theirs' : 'ours'
  const toX = (toSide === 'ours' ? OUR_X : THEIR_X) + moves[toSide]
  const shooterSize = shipSize(shooter.type)
  const targetSize = shipSize(target.type)
  const balls = Math.min(5, Math.max(1, Math.ceil(shooter.cannons / 3)))
  const muzzleY = WATERLINE - shooterSize.deck * SCALE * 0.55
  const muzzles = Array.from({ length: balls }, (_, i) => {
    const along = balls === 1 ? 0 : (i / (balls - 1) - 0.5) * shooterSize.half * SCALE * 1.1
    return { x: fromX + along, y: muzzleY }
  })
  const near = toX - dir * targetSize.half * SCALE
  const effects: ReactNode[] = muzzles.map((muzzle, i) => {
    const fire = FIRE_AT + i * 0.07
    const land = hit
      ? {
          x: toX + (((i * 37) % 9) - 4) * targetSize.half * SCALE * 0.1,
          y: WATERLINE - targetSize.deck * SCALE * (0.3 + (i % 3) * 0.2),
        }
      : { x: near - dir * (8 + ((i * 13) % 14)), y: WATERLINE + 2 + (i % 2) * 3 }
    return (
      <g key={i}>
        <MuzzleFlash x={muzzle.x} y={muzzle.y} dir={dir} delay={fire} />
        <Ball from={muzzle} to={land} delay={fire} />
        {hit ? (
          <Splinters x={land.x} y={land.y} delay={fire + FLIGHT} />
        ) : (
          <Splash x={land.x} delay={fire + FLIGHT} />
        )}
      </g>
    )
  })
  return <g className="battle-fx">{effects}</g>
}

type Point = { x: number; y: number }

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

const Ball = ({ from, to, delay }: { from: Point; to: Point; delay: number }) => (
  <circle
    cx={from.x}
    cy={from.y}
    r="2.2"
    fill="#2a2420"
    className="battle-ball"
    style={vars({
      '--bx': `${to.x - from.x}px`,
      '--by': `${to.y - from.y}px`,
      animationDelay: seconds(delay),
    })}
  />
)

const Splash = ({ x, delay }: { x: number; delay: number }) => (
  <g
    transform={`translate(${x} ${WATERLINE + 4})`}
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

/** Grapnels thrown across, then steel flashing where the crews meet. */
const Boarding = ({
  ours,
  theirs,
  moves,
}: {
  ours: SceneShip
  theirs: SceneShip
  moves: Moves
}) => {
  const ourEdge = OUR_X + moves.ours + shipSize(ours.type).half * SCALE
  const theirEdge = THEIR_X + moves.theirs - shipSize(theirs.type).half * SCALE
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
          style={{ animationDelay: seconds(CLASH_AT - 0.35 + i * 0.08) }}
        />
      ))}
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
    </g>
  )
}

type LossesProps = { x: number; top: number; hull: number; men: number; delay: number }

/** What a ship lost this round, rising over her mastheads and fading. */
const Losses = ({ x, top, hull, men, delay }: LossesProps) => {
  if (hull <= 0 && men <= 0) return null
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
      {hull > 0 && (
        <text x={x} y={Math.max(14, top - 4)} fontSize="10" fill="#8a3a1e">
          −{hull} корпусу
        </text>
      )}
      {men > 0 && (
        <text x={x} y={Math.max(14, top - 4) + (hull > 0 ? 11 : 0)} fontSize="9" fill="#5a3c20">
          −{formatSailors(men)}
        </text>
      )}
    </g>
  )
}
