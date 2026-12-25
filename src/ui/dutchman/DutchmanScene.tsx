import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK } from '../ships/shipLooks.ts'

export type DutchmanMoment = 'sighted' | 'gone' | 'letters'

type DutchmanSceneProps = { moment: DutchmanMoment; className?: string }

const LABELS: Record<DutchmanMoment, string> = {
  sighted: 'Корабель-привид виходить із туману',
  gone: 'Корабель-привид тане на світанку',
  letters: 'Пачка старих листів на столі каюти',
}

/** The Dutchman coming out of the fog, fading at dawn, and her letters on the cabin table. */
export const DutchmanScene = ({ moment, className = '' }: DutchmanSceneProps) => (
  <svg viewBox="0 0 560 270" className={className} role="img" aria-label={LABELS[moment]}>
    <defs>
      <linearGradient id="dutch-night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1d2b30" />
        <stop offset="1" stopColor="#5b7270" />
      </linearGradient>
      <linearGradient id="dutch-dawn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#66747a" />
        <stop offset="1" stopColor="#d9b48c" />
      </linearGradient>
      <linearGradient id="dutch-sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#48605f" />
        <stop offset="1" stopColor="#1a292c" />
      </linearGradient>
      <radialGradient id="dutch-glow">
        <stop offset="0" stopColor="#cfe8da" stopOpacity="0.75" />
        <stop offset="1" stopColor="#cfe8da" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="dutch-lamp">
        <stop offset="0" stopColor="#f3cf86" stopOpacity="0.85" />
        <stop offset="1" stopColor="#f3cf86" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="dutch-fog" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#b9c9c2" stopOpacity="0" />
        <stop offset="0.5" stopColor="#b9c9c2" stopOpacity="0.55" />
        <stop offset="1" stopColor="#b9c9c2" stopOpacity="0" />
      </linearGradient>
      {/* The living ship's drawing drained to the colours of the dead. */}
      <filter id="dutch-pale" x="-20%" y="-20%" width="140%" height="140%">
        <feColorMatrix values="0.28 0.42 0.12 0 0.3  0.3 0.48 0.14 0 0.4  0.28 0.44 0.14 0 0.36  0 0 0 0.86 0" />
      </filter>
    </defs>
    {moment === 'letters' ? <Letters /> : <AtSea isDawn={moment === 'gone'} />}
  </svg>
)

const AtSea = ({ isDawn }: { isDawn: boolean }) => (
  <>
    <rect width="560" height="170" fill={isDawn ? 'url(#dutch-dawn)' : 'url(#dutch-night)'} />
    {!isDawn && <circle cx="120" cy="46" r="17" fill="#d6e0cf" opacity="0.8" />}
    {!isDawn && <circle cx="120" cy="46" r="52" fill="url(#dutch-glow)" opacity="0.4" />}
    <rect y="166" width="560" height="104" fill="url(#dutch-sea)" />
    <ellipse
      cx="318"
      cy="120"
      rx="190"
      ry="108"
      fill="url(#dutch-glow)"
      opacity={isDawn ? 0.3 : 0.7}
    />
    <g
      transform={`translate(318 180) scale(${isDawn ? 2.9 : 3.6})`}
      filter="url(#dutch-pale)"
      opacity={isDawn ? 0.34 : 0.9}
    >
      <ShipFigure type="galleon" look={PLAYER_LOOK} />
    </g>
    <path
      d="M230 194 h176 M250 204 h128 M282 214 h70"
      stroke="#cfe4d8"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity={isDawn ? 0.2 : 0.5}
    />
    <rect y="132" width="560" height="72" fill="url(#dutch-fog)" />
    <ellipse cx="90" cy="172" rx="190" ry="20" fill="#b9c9c2" opacity="0.26" />
    <ellipse cx="480" cy="190" rx="170" ry="17" fill="#b9c9c2" opacity="0.24" />
    {/* One's own rail, with a lantern on it. */}
    <circle cx="62" cy="206" r="74" fill="url(#dutch-lamp)" />
    <g stroke="#1d1712" strokeWidth="2" strokeLinejoin="round">
      <path d="M-4 236 Q280 214 564 240 V274 H-4 Z" fill="#4a3019" />
      <path d="M-4 236 Q280 214 564 240 V249 Q280 224 -4 246 Z" fill="#8a5c30" />
      <path d="M52 198 Q62 182 72 198" fill="none" />
      <path d="M50 199 H74 L71 204 V224 L75 230 H49 L53 224 V204 Z" fill="#5a4326" />
      <path d="M56 205 H68 V223 H56 Z" fill="#f6d68e" strokeWidth="1" />
    </g>
  </>
)

const PILE = [
  { x: 232, y: 176, turn: -9, tint: '#cdb98a' },
  { x: 318, y: 184, turn: 7, tint: '#d8c698' },
  { x: 276, y: 160, turn: -3, tint: '#e6d7ab' },
] as const

const Letters = () => (
  <>
    <rect width="560" height="270" fill="#2e2015" />
    <rect y="96" width="560" height="174" fill="#5b3a1f" />
    <path
      d="M0 132 H560 M0 178 H560 M0 228 H560"
      stroke="#3b2513"
      strokeWidth="2.4"
      opacity="0.75"
    />
    <circle cx="442" cy="110" r="150" fill="url(#dutch-lamp)" />
    <circle cx="276" cy="164" r="120" fill="url(#dutch-glow)" opacity="0.55" />
    {PILE.map(({ x, y, turn, tint }) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`} strokeLinejoin="round">
        <path d="M-66 -38 H66 V38 H-66 Z" fill={tint} stroke="#3a2715" strokeWidth="2" />
        <path d="M-66 -38 L0 10 L66 -38" fill="none" stroke="#8a744a" strokeWidth="2" />
        <circle cy="8" r="11" fill="#7c3420" stroke="#3a1a10" strokeWidth="1.6" />
        <path d="M-4 8 h8 M0 4 v8" stroke="#b5694a" strokeWidth="1.8" />
      </g>
    ))}
    <g stroke="#1d1712" strokeWidth="2" strokeLinejoin="round">
      <path d="M426 166 H462 V104 Q444 96 426 104 Z" fill="#e9dcb6" />
      <path d="M412 166 H476 L468 178 H420 Z" fill="#b98b3a" />
      <path d="M444 98 Q456 82 444 64 Q432 82 444 98 Z" fill="#f6d68e" stroke="#a8641c" />
    </g>
  </>
)

/** The bundle of letters, small. */
export const LettersArt = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <g stroke="#3a2715" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M10 26 L50 18 L55 42 L15 50 Z" fill="#cdb98a" />
      <path d="M8 18 H54 V46 H8 Z" fill="#e6d7ab" />
      <path d="M8 18 L31 35 L54 18" fill="none" stroke="#8a744a" />
      <circle cx="31" cy="35" r="5.5" fill="#7c3420" />
    </g>
  </svg>
)
