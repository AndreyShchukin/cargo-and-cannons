import { DIVE_CHANCE, HOURS_ASHORE } from '../../data/whale.ts'
import type { WhaleMeeting } from '../../engine/whale.ts'
import { Digger, FarShip } from '../treasure/sceneFigures.tsx'
import { INK, SHIRTS } from '../treasure/sceneParts.ts'

type WhaleSceneProps = { whale: WhaleMeeting; className?: string }

const FOAM = '#e6ebdf'
const HIDE = '#5d6561'

/** The island no chart shows, from the first sight of it to the water closing over its tail. */
export const WhaleScene = ({ whale, className = '' }: WhaleSceneProps) => {
  const shore = whale.stage === 'ashore' ? whale.shore : undefined
  const isEvening = whale.stage === 'over' && !whale.dived
  const dusk = isEvening ? 0.8 : (shore?.hours ?? 0) / HOURS_ASHORE
  return (
    <svg viewBox="0 0 560 270" className={className} role="img" aria-label={labelOf(whale)}>
      <defs>
        <linearGradient id="whale-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9c2b2" />
          <stop offset="1" stopColor="#e9dcb4" />
        </linearGradient>
        <linearGradient id="whale-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b5a5c" />
          <stop offset="1" stopColor="#cf8f55" />
        </linearGradient>
        <linearGradient id="whale-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c9596" />
          <stop offset="1" stopColor="#3b5459" />
        </linearGradient>
      </defs>
      <rect width="560" height="112" fill="url(#whale-sky)" />
      <rect width="560" height="112" fill="url(#whale-dusk)" opacity={dusk} />
      <circle cx="80" cy={34 + dusk * 62} r="18" fill="#f5e2ae" />
      <rect y="108" width="560" height="162" fill="url(#whale-sea)" />
      <path
        d="M20 122 h44 M120 130 h56 M400 120 h50 M476 134 h60 M40 146 h50"
        stroke={FOAM}
        strokeWidth="1.8"
        opacity="0.5"
      />
      {whale.stage === 'sighted' && <Sighted />}
      {shore && <Ashore stir={shore.stir} share={shore.share} />}
      {whale.stage === 'over' && (whale.dived ? <Dived /> : <Asleep hasAmber={whale.pounds > 0} />)}
      <rect width="560" height="270" fill="#3a2a3a" opacity={dusk * 0.22} />
    </svg>
  )
}

const labelOf = (whale: WhaleMeeting): string => {
  if (whale.stage === 'sighted') return 'Низький острів посеред океану'
  if (whale.stage === 'ashore') return 'Матроси збирають амбру на спині кита'
  return whale.dived ? 'Хвіст кита над перекинутою шлюпкою' : 'Шлюпка відходить від сплячого кита'
}

/** From the ship: a long low hump with gulls over it. */
const Sighted = () => (
  <>
    <g strokeLinejoin="round" stroke={INK} strokeWidth="1.8">
      <path d="M96 152 Q150 104 268 100 Q400 98 480 152 Z" fill={HIDE} />
      <path
        d="M126 134 Q190 108 272 106 Q372 106 442 134 Q360 122 280 124 Q196 124 126 134 Z"
        fill="#c9b684"
        stroke="none"
      />
      <Scrub x={214} y={112} />
      <Scrub x={248} y={108} scale={0.7} />
      <Scrub x={346} y={112} scale={0.9} />
    </g>
    <Shoreline from={84} to={492} y={153} />
    <Gulls x={250} y={62} />
    <Gulls x={360} y={48} />
    <g transform="translate(18 214)">
      <path d="M-20 60 V14 Q60 26 150 10 L176 60 Z" fill="#5a3a1c" stroke={INK} strokeWidth="2" />
      <path d="M-20 22 Q60 34 152 18" fill="none" stroke="#b98b3a" strokeWidth="3" />
      <g transform="translate(96 -14)">
        <Lookout />
      </g>
    </g>
  </>
)

/** A sailor at the rail with a spyglass. */
const Lookout = () => (
  <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
    <path d="M-9 32 Q-11 2 0 0 Q12 2 10 32 Z" fill={SHIRTS[2]} />
    <circle cx="2" cy="-8" r="8" fill="#d8a878" />
    <path d="M-8 -9 Q-4 -20 6 -17 Q12 -14 10 -10 Z" fill="#8a3a1e" />
    <path d="M8 -9 L34 -14 V-7 L9 -5 Z" fill="#b98b3a" />
    <path d="M4 10 Q16 6 20 -6" fill="none" stroke={SHIRTS[2]} strokeWidth="6" />
  </g>
)

/** On its back: the more it is stirred, the plainer it is what the island really is. */
const Ashore = ({ stir, share }: { stir: number; share: number }) => (
  <>
    <FarShip x={446} y={58} scale={0.9} />
    <g transform={`translate(0 ${-Math.min(stir, 8) * 0.8})`}>
      {stir >= 6 && <Flukes x={52} y={150} scale={0.62} />}
      <g strokeLinejoin="round" stroke={INK} strokeWidth="1.8">
        <path
          d="M30 214 Q70 146 200 134 Q360 122 470 160 Q536 184 548 226 Q400 252 240 246 Q90 242 30 214 Z"
          fill={HIDE}
        />
        <path
          d="M78 186 Q160 146 280 142 Q400 142 468 172 Q380 176 300 188 Q180 206 78 186 Z"
          fill="#cdb988"
          stroke="none"
        />
        <path
          d="M430 232 Q492 230 542 214 M414 224 Q480 222 536 204"
          fill="none"
          stroke="#414946"
          strokeWidth="2"
        />
        <Scrub x={128} y={168} />
        <Scrub x={98} y={180} scale={0.7} />
        <Scrub x={372} y={150} scale={0.9} />
      </g>
      <Barnacles />
      <Eye isOpen={stir >= 5} />
      {stir >= 3 && <Spout isHigh={stir >= 6} />}
      <Amber left={1 - share} />
      <Digger x={196} y={166} shirt={SHIRTS[0]} />
      <Digger x={318} y={164} shirt={SHIRTS[1]} isFlipped />
      <Digger x={350} y={176} shirt={SHIRTS[3]} />
    </g>
    <Boat x={196} y={240} load={share} />
    <Shoreline from={14} to={548} y={234} isRough={stir >= 3} />
    {stir >= DIVE_CHANCE.length - 5 && <Shoreline from={0} to={560} y={250} isRough />}
  </>
)

const Barnacles = () => (
  <g fill="#b9b498" stroke={INK} strokeWidth="0.9">
    {[
      [120, 214],
      [134, 222],
      [148, 216],
      [292, 226],
      [306, 232],
      [322, 226],
      [398, 206],
      [410, 212],
      [80, 208],
    ].map(([x, y]) => (
      <circle key={`${x}`} cx={x} cy={y} r="4.4" />
    ))}
  </g>
)

const Eye = ({ isOpen }: { isOpen: boolean }) => (
  <g transform="translate(488 200)" stroke={INK} strokeWidth="1.8" strokeLinecap="round">
    {isOpen ? (
      <>
        <path d="M-13 0 Q0 -12 13 0 Q0 10 -13 0 Z" fill="#efe0b2" />
        <circle r="4.8" cy="-1" fill="#2a1c10" />
      </>
    ) : (
      <path d="M-13 -1 Q0 7 13 -1" fill="none" strokeWidth="2.4" />
    )}
    <path d="M-15 -8 Q0 -19 15 -8" fill="none" stroke="#414946" />
  </g>
)

const Spout = ({ isHigh }: { isHigh: boolean }) => (
  <g transform={`translate(436 152) scale(${isHigh ? 1.2 : 0.75})`} fill="none">
    <path
      d="M0 4 Q-2 -30 -22 -46 M0 4 Q2 -34 24 -48 M0 4 V-54"
      stroke={FOAM}
      strokeWidth="6"
      strokeLinecap="round"
      opacity="0.9"
    />
    <path
      d="M-30 -36 l-4 10 M32 -38 l5 10 M-10 -52 l-4 -9 M12 -54 l4 -8"
      stroke={FOAM}
      strokeWidth="3"
      strokeLinecap="round"
    />
  </g>
)

/** Grey waxy lumps on the sand, fewer as they are carried off. */
const Amber = ({ left }: { left: number }) => {
  const lumps = [
    [230, 176, 13],
    [262, 168, 10],
    [286, 180, 12],
    [246, 188, 9],
    [158, 178, 10],
    [410, 168, 10],
    [390, 160, 8],
    [214, 192, 8],
  ] as const
  return (
    <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
      {lumps.slice(Math.round((1 - left) * lumps.length)).map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path
            d={`M${-r} 3 Q${-r} ${-r * 0.8} ${-r * 0.2} ${-r * 0.8} Q${r * 0.9} ${-r * 0.9} ${r} 3 Q0 ${r * 0.6} ${-r} 3 Z`}
            fill="#d9cba6"
          />
          <path
            d={`M${-r * 0.5} -1 q${r * 0.4} ${-r * 0.4} ${r * 0.8} 0`}
            fill="none"
            stroke="#9d8a5d"
          />
        </g>
      ))}
    </g>
  )
}

const Boat = ({ x, y, load = 0 }: { x: number; y: number; load?: number }) => (
  <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
    {load > 0 && (
      <path
        d={`M-22 -8 Q-16 ${-14 - load * 14} 0 ${-12 - load * 12} Q18 ${-16 - load * 12} 24 -8 Z`}
        fill="#d9cba6"
      />
    )}
    <path d="M-46 -12 Q0 -2 46 -14 Q40 10 22 12 H-26 Q-40 8 -46 -12 Z" fill="#7a4a22" />
    <path d="M-42 -3 Q0 6 42 -5" fill="none" stroke="#b98b3a" />
    <path d="M-8 -6 L-34 20 M16 -6 L42 18" strokeWidth="2.6" stroke="#4a2f16" />
  </g>
)

const Flukes = ({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${scale})`}
    d="M-16 62 Q-14 10 -6 -22 Q-34 -58 -92 -56 Q-56 -72 -26 -66 Q-6 -62 2 -46 Q12 -62 34 -66 Q64 -70 96 -50 Q42 -56 14 -20 Q16 14 22 62 Z"
    fill={HIDE}
    stroke={INK}
    strokeWidth="2.4"
    strokeLinejoin="round"
  />
)

const Dived = () => (
  <>
    <FarShip x={452} y={64} scale={0.95} />
    <Flukes x={250} y={138} scale={1.35} />
    <path
      d="M236 212 q4 18 -4 30 M262 212 q2 16 10 28 M150 96 q-4 24 2 40 M352 98 q6 22 0 42"
      fill="none"
      stroke={FOAM}
      strokeWidth="3"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path
      d="M150 226 Q184 196 222 214 Q250 196 288 214 Q326 198 356 226 Q300 246 250 242 Q196 244 150 226 Z"
      fill={FOAM}
      opacity="0.85"
    />
    <g transform="translate(92 214) rotate(168)">
      <Boat x={0} y={0} />
    </g>
    <Swimmer x={412} y={214} />
    <Swimmer x={446} y={228} />
    <Swimmer x={150} y={246} />
    <Shoreline from={40} to={160} y={222} isRough />
    <Shoreline from={380} to={490} y={236} isRough />
  </>
)

const Swimmer = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="1.5" strokeLinecap="round">
    <path d="M6 0 Q14 -10 16 -20" fill="none" stroke="#d8a878" strokeWidth="4.4" />
    <circle r="7" cy="-5" fill="#d8a878" />
    <path d="M-8 -6 Q-5 -15 3 -13 Q9 -11 7 -7 Z" fill="#5a3a1c" />
    <path d="M-14 2 q7 -3 14 0 t14 0" fill="none" stroke={FOAM} strokeWidth="2.4" />
  </g>
)

/** Back in the boat in good time, the island a dark line behind. */
const Asleep = ({ hasAmber }: { hasAmber: boolean }) => (
  <>
    <path
      d="M250 156 Q310 112 408 112 Q500 114 544 156 Z"
      fill={HIDE}
      stroke={INK}
      strokeWidth="1.8"
    />
    <path d="M286 134 Q350 118 410 118 Q470 120 514 136 Q400 126 286 134 Z" fill="#bda978" />
    <Shoreline from={240} to={552} y={157} />
    <Gulls x={410} y={78} />
    <FarShip x={60} y={64} scale={1.1} />
    <g transform="translate(236 214) scale(1.45)">
      <g stroke={INK} strokeWidth="1.3">
        {[-32, 30].map((x, i) => (
          <g key={x} transform={`translate(${x} -14)`}>
            <path d="M-6 8 Q-8 -8 1 -9 Q10 -8 7 8 Z" fill={SHIRTS[i]} />
            <circle cx="1" cy="-15" r="5.4" fill="#d8a878" />
            <path d="M-5 -16 Q-3 -23 4 -21 Q9 -20 7 -16 Z" fill="#8a3a1e" />
          </g>
        ))}
      </g>
      <Boat x={0} y={0} load={hasAmber ? 0.6 : 0} />
    </g>
    <Shoreline from={150} to={326} y={234} />
  </>
)

const Scrub = ({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${scale})`}
    d="M-16 3 Q-18 -10 -8 -10 Q-6 -20 3 -16 Q13 -18 12 -8 Q20 -4 15 3 Z"
    fill="#6f7a48"
    stroke={INK}
    strokeWidth="1.4"
  />
)

const Gulls = ({ x, y }: { x: number; y: number }) => (
  <path
    transform={`translate(${x} ${y})`}
    d="M-14 0 Q-7 -8 0 0 Q7 -8 14 0 M20 16 Q25 10 30 16 Q35 10 40 16 M-40 14 Q-35 8 -30 14 Q-25 8 -20 14"
    fill="none"
    stroke={INK}
    strokeWidth="1.8"
    strokeLinecap="round"
  />
)

type ShorelineProps = { from: number; to: number; y: number; isRough?: boolean }

/** Foam where the water meets it. */
const Shoreline = ({ from, to, y, isRough = false }: ShorelineProps) => {
  const waves = Math.round((to - from) / 24)
  const height = isRough ? -11 : -5
  return (
    <path
      d={`M${from} ${y} ${Array.from({ length: waves }, () => `q12 ${height} 24 0`).join(' ')}`}
      fill="none"
      stroke={FOAM}
      strokeWidth={isRough ? 3.4 : 2.2}
      strokeLinecap="round"
      opacity="0.9"
    />
  )
}
