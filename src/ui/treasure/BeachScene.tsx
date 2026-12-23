import type { Dig } from '../../engine/treasure.ts'

type BeachSceneProps = {
  dig: Dig
  /** Palms grow only in the south; pines stand on northern shores. */
  isSouthern: boolean
  className?: string
}

const INK = '#2f1e0f'

/** The lonely beach: the ship at anchor, the party at the pit, and whatever has come up so far. */
export const BeachScene = ({ dig, isSouthern, className = '' }: BeachSceneProps) => {
  const isDug = dig.days >= 3
  const hands = dig.party === 'many' ? [150, 192, 330, 366, 402] : [184, 340]
  return (
    <svg
      viewBox="0 0 560 270"
      className={className}
      role="img"
      aria-label="Матроси копають на березі"
    >
      <rect width="560" height="270" fill="#d9cfae" />
      <rect width="560" height="70" fill="#c9cdb8" opacity="0.7" />
      <circle cx="452" cy="42" r="19" fill="#f2deb0" />
      <path d="M0 98 Q90 78 170 94 T330 92 L560 100 V130 H0 Z" fill="#8f9a80" opacity="0.55" />
      <rect y="98" width="560" height="62" fill="#5f7d88" />
      <path
        d="M20 114 h46 M110 124 h60 M250 112 h40 M330 126 h70 M470 114 h50 M60 138 h50 M410 140 h60"
        stroke="#c9d6d2"
        strokeWidth="1.8"
        opacity="0.6"
      />
      <Ship />
      <path d="M0 158 Q120 138 250 152 T560 146 V270 H0 Z" fill="#e6d3a0" />
      <path d="M0 158 Q120 138 250 152 T560 146" fill="none" stroke="#f7f0dc" strokeWidth="5" />
      <path d="M0 212 Q180 190 330 208 T560 200 V270 H0 Z" fill="#d6bd84" />
      {isSouthern ? (
        <>
          <Palm x={62} y={226} scale={1.15} />
          <Palm x={512} y={214} scale={0.95} isFlipped />
        </>
      ) : (
        <>
          <Pine x={52} y={230} scale={1.15} />
          <Pine x={98} y={214} scale={0.75} />
          <Pine x={518} y={222} scale={1} />
        </>
      )}
      <Pit days={dig.days} />
      {hands.map((x, i) => (
        <Digger
          key={x}
          x={x}
          y={206 + (i % 2) * 16}
          isFlipped={x > 262}
          shirt={SHIRTS[i % 4] ?? '#e8ddc0'}
        />
      ))}
      {dig.days >= 1 && <Coins x={214} y={250} />}
      {dig.days >= 2 &&
        (dig.goods.length > 0 ? <Sacks x={446} y={246} /> : <Coins x={446} y={250} />)}
      {isDug && <Chest />}
      {dig.ambush && <Raiders isBeaten={dig.ambush.held} />}
    </svg>
  )
}

const SHIRTS = ['#e8ddc0', '#7a4a3a', '#5a7078', '#b48a4e']

const Ship = () => (
  <g transform="translate(262 62)" stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
    <path d="M0 42 H66 L58 58 H9 Z" fill="#5a3a1c" />
    <path d="M18 42 V4 M40 42 V-2 M66 42 L82 32" fill="none" />
    <path d="M9 10 h18 v13 h-18 z M29 4 h22 v14 h-22 z M29 21 h22 v13 h-22 z" fill="#efe6cc" />
    <path d="M40 -2 l12 -4 l-12 -4 z" fill="#8a3a1e" />
  </g>
)

/** Deeper and wider with every day dug. */
const Pit = ({ days }: { days: number }) => {
  const width = 44 + days * 14
  return (
    <>
      <ellipse
        cx={262 - width - 12}
        cy="232"
        rx={18 + days * 7}
        ry={8 + days * 4}
        fill="#c2a468"
        stroke="#8f6f3c"
        strokeWidth="1.4"
      />
      <ellipse
        cx={262 + width + 12}
        cy="230"
        rx={18 + days * 7}
        ry={8 + days * 4}
        fill="#c2a468"
        stroke="#8f6f3c"
        strokeWidth="1.4"
      />
      <ellipse
        cx="262"
        cy="230"
        rx={width}
        ry={12 + days * 3}
        fill="#a58350"
        stroke="#6f5127"
        strokeWidth="1.8"
      />
      <ellipse cx="262" cy="233" rx={width - 8} ry={8 + days * 3} fill="#4a3216" />
    </>
  )
}

type PlacedProps = { x: number; y: number; scale?: number; isFlipped?: boolean }

const placed = ({ x, y, scale = 1, isFlipped = false }: PlacedProps): string =>
  `translate(${x} ${y}) scale(${isFlipped ? -scale : scale} ${scale})`

const Palm = (at: PlacedProps) => (
  <g transform={placed(at)} strokeLinejoin="round">
    <path
      d="M-5 4 Q2 -50 22 -92 L30 -88 Q12 -46 8 4 Z"
      fill="#8a653a"
      stroke={INK}
      strokeWidth="1.6"
    />
    <path d="M-1 -14 h11 M3 -34 h11 M9 -54 h11 M15 -72 h11" stroke="#5a3f20" strokeWidth="1.5" />
    <g fill="#66753c" stroke="#3a4622" strokeWidth="1.5">
      <path d="M26 -92 Q-4 -112 -26 -84 Q0 -96 26 -86 Z" />
      <path d="M26 -92 Q4 -132 -20 -124 Q8 -116 26 -88 Z" />
      <path d="M26 -92 Q40 -134 66 -126 Q44 -114 29 -88 Z" />
      <path d="M26 -92 Q60 -110 80 -80 Q54 -94 27 -85 Z" />
      <path d="M26 -92 Q46 -80 50 -56 Q36 -76 24 -86 Z" />
    </g>
  </g>
)

const Pine = (at: PlacedProps) => (
  <g transform={placed(at)} strokeLinejoin="round" stroke={INK} strokeWidth="1.6">
    <path d="M-5 0 V-28 H5 V0 Z" fill="#7a5530" />
    <path
      d="M0 -122 L18 -84 H10 L28 -52 H16 L36 -18 H-36 L-16 -52 H-28 L-10 -84 H-18 Z"
      fill="#56643a"
    />
  </g>
)

const Digger = ({ shirt, ...at }: PlacedProps & { shirt: string }) => (
  <g transform={placed(at)} stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
    <ellipse cx="4" cy="27" rx="17" ry="4" fill="#8f6f3c" opacity="0.5" stroke="none" />
    <path d="M-7 26 L-5 6 H7 L12 26 H5 L1 14 L-1 26 Z" fill="#4a3a2a" />
    <path d="M-7 8 Q-8 -14 2 -16 Q13 -15 10 8 Z" fill={shirt} />
    <circle cx="6" cy="-23" r="7" fill="#d8a878" />
    <path d="M-2 -25 Q0 -34 8 -32 Q15 -30 14 -25 Z" fill="#8a3a1e" />
    <path d="M10 -20 L34 20" strokeWidth="3.4" stroke="#6e4823" />
    <path d="M30 14 L42 22 L36 33 L27 23 Z" fill="#8b9093" />
    <path d="M4 -10 Q16 -6 18 -4 M6 -2 Q18 4 24 4" fill="none" strokeWidth="4" stroke="#d8a878" />
  </g>
)

const Coins = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#d9a93f" stroke="#7a5620" strokeWidth="1.3">
    {[
      [-14, 2],
      [-3, 4],
      [9, 3],
      [19, 5],
      [-8, -3],
      [4, -3],
      [14, -2],
      [0, -8],
      [8, -9],
    ].map(([cx, cy]) => (
      <ellipse key={`${cx}`} cx={cx} cy={cy} rx="7" ry="4" />
    ))}
  </g>
)

const Sacks = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#c7a877" stroke={INK} strokeWidth="1.5">
    <path d="M-26 10 Q-32 -12 -16 -16 L-18 -22 H-6 L-8 -16 Q8 -12 2 10 Z" />
    <path d="M2 12 Q-4 -10 12 -14 L10 -20 H22 L20 -14 Q36 -10 30 12 Z" fill="#b89661" />
  </g>
)

const Chest = () => (
  <g transform="translate(262 222)" stroke={INK} strokeWidth="2" strokeLinejoin="round">
    <path d="M-40 -18 Q-40 -46 0 -48 Q40 -46 40 -18 Z" fill="#5a3a1c" />
    <path d="M-33 -18 Q-33 -38 0 -40 Q33 -38 33 -18 Z" fill="#2f1e0f" />
    <path
      d="M-32 -12 Q-20 -32 -4 -26 Q8 -36 20 -24 Q30 -22 32 -12 Z"
      fill="#e6b94a"
      stroke="#7a5620"
    />
    <rect x="-40" y="-14" width="80" height="34" fill="#7a4a22" />
    <path d="M-40 -4 H40" />
    <path d="M-26 -14 V20 M26 -14 V20" stroke="#b98b3a" strokeWidth="6" />
    <rect x="-8" y="-10" width="16" height="15" rx="2" fill="#b98b3a" />
    <path d="M0 -5 v5" strokeWidth="3" />
  </g>
)

/** Pirates at the edge of the trees; beaten off, they run. */
const Raiders = ({ isBeaten }: { isBeaten: boolean }) => (
  <g fill="#33261c" stroke="#1c130b" strokeWidth="1.2">
    {[430, 458, 486].map((x, i) => (
      <g key={x} transform={`translate(${x} ${178 + (i % 2) * 8}) scale(${isBeaten ? 1 : -1} 1)`}>
        <path d="M-6 24 L-3 4 H6 L13 22 L8 24 L2 12 L-1 24 Z" />
        <path d="M-6 6 Q-7 -12 2 -13 Q11 -12 8 6 Z" />
        <circle cx="4" cy="-19" r="6" />
        <path d="M-6 -21 Q4 -33 14 -21 Z" />
        <path d="M8 -8 L22 -22 L25 -36" fill="none" stroke="#b9bdba" strokeWidth="2.6" />
      </g>
    ))}
  </g>
)
