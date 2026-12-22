import type { CSSProperties, ReactNode } from 'react'
import { STAGE, type CabinFit } from './cabinLayout.ts'
import '@fontsource/im-fell-english-sc/latin-400.css'
import '@fontsource/im-fell-english/latin-400-italic.css'
import chart from './cabinArt/chart.webp'
import { chartArt } from './map/chartArt.ts'

/**
 * The merchant's cabin of the first screen (design «Cargo & Cannons — головний екран»):
 * a stern window on the sea at sunset, a lantern, a desk with a spyglass, an inkwell,
 * dividers and ducats, the sea chart (new game), the ship's log (carry on) and
 * the encyclopedia.
 *
 * Everything is laid out on a fixed stage, 1280×720 on a wide screen and 720×1280
 * on a tall one, and the stage is scaled to fit; the room bleeds past its edges.
 */

type CabinStageProps = { fit: CabinFit; children?: ReactNode }

/** The room scaled into the window, centred, with whatever lies on the desk. */
export const CabinStage = ({ fit, children }: CabinStageProps) => {
  const stage = STAGE[fit.layout]
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#2a1a0e]">
      <div
        className="absolute top-1/2 left-1/2 font-serif text-stone-800"
        style={{
          width: stage.width,
          height: stage.height,
          transform: `translate(-50%, -50%) scale(${fit.scale})`,
        }}
      >
        {fit.layout === 'landscape' ? <RoomLandscape /> : <RoomPortrait />}
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ room */

const SkyDefs = ({ id }: { id: string }) => (
  <>
    <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#1d2238" />
      <stop offset=".45" stopColor="#4a3a55" />
      <stop offset=".78" stopColor="#c46a3c" />
      <stop offset="1" stopColor="#f2b46a" />
    </linearGradient>
    <linearGradient id={`sea${id}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#4d6b78" />
      <stop offset="1" stopColor="#1b2a33" />
    </linearGradient>
    <linearGradient id={`desk${id}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#7a4a22" />
      <stop offset="1" stopColor="#3a2412" />
    </linearGradient>
    <pattern id={`planks${id}`} width="80" height="10" patternUnits="userSpaceOnUse">
      <rect width="3" height="10" fill="#160d06" />
      <rect x="3" width="1" height="10" fill="#3d2614" />
    </pattern>
    <clipPath id={`win${id}`}>
      <path d="M420 440 V200 A220 150 0 0 1 860 200 V440 Z" />
    </clipPath>
    <filter id={`soft${id}`} x="-20%" y="-60%" width="140%" height="220%">
      <feGaussianBlur stdDeviation="6" />
    </filter>
  </>
)

const Glow = ({ id, cx, cy }: { id: string; cx: number; cy: number }) => (
  <radialGradient id={`glow${id}`} cx={cx} cy={cy} r="760" gradientUnits="userSpaceOnUse">
    <stop offset="0" stopColor="#ffcf7a" stopOpacity=".5" />
    <stop offset=".45" stopColor="#d98a3a" stopOpacity=".16" />
    <stop offset="1" stopColor="#000" stopOpacity="0" />
  </radialGradient>
)

const Vignette = ({ id, cx, cy }: { id: string; cx: number; cy: number }) => (
  <radialGradient id={`vig${id}`} cx={cx} cy={cy} r="900" gradientUnits="userSpaceOnUse">
    <stop offset=".5" stopColor="#000" stopOpacity="0" />
    <stop offset="1" stopColor="#000" stopOpacity=".75" />
  </radialGradient>
)

/** The stern window: sunset, a far shore with towers, and a ship riding at anchor. */
const SternWindow = ({ id }: { id: string }) => (
  <>
    <g clipPath={`url(#win${id})`}>
      <rect x="420" y="40" width="440" height="312" fill={`url(#sky${id})`} />
      <circle cx="520" cy="130" r="17" fill="#f7ecd0" opacity=".85" />
      <ellipse cx="770" cy="346" rx="120" ry="28" fill="#ffd9a0" opacity=".45" />
      <path
        d="M420 346 L450 332 L486 338 L512 324 L530 324 L530 300 L537 288 L544 300 L544 324 L586 330 L612 318 L620 318 L620 306 L626 298 L632 306 L632 320 L660 332 L700 328 L740 338 L860 340 V352 H420Z"
        fill="#3a2a3a"
      />
      <rect x="420" y="350" width="440" height="100" fill={`url(#sea${id})`} />
      <path
        d="M730 362h80M708 374h112M740 388h60M720 402h90M748 416h44"
        stroke="#f2b46a"
        strokeWidth="2"
        opacity=".5"
      />
      <g className="cabin-ship">
        <path d="M604 354 L704 354 L692 371 L616 371 Z" fill="#1e1a26" />
        <path
          d="M628 354V292M654 354V278M680 354V298M704 356 L728 340"
          stroke="#1e1a26"
          strokeWidth="2.5"
        />
        <path
          d="M617 300h22l-2 18h-18zM617 322h22l-2 16h-18zM642 286h24l-2 20h-20zM642 310h24l-2 20h-20zM670 304h20l-2 16h-16zM670 324h20l-2 14h-16z"
          fill="#2b2533"
        />
        <path d="M654 278l11 3-11 3z" fill="#9a3412" />
      </g>
      <path
        d="M530 40V440M640 40V440M750 40V440M420 250H860M420 350H860"
        stroke="#3a2412"
        strokeWidth="7"
      />
    </g>
    <path
      d="M420 440 V200 A220 150 0 0 1 860 200 V440 Z"
      fill="none"
      stroke="#5a3a1c"
      strokeWidth="22"
    />
    <rect x="396" y="436" width="488" height="22" fill="#6e4823" />
    <rect x="396" y="456" width="488" height="6" fill="#1a0f07" />
  </>
)

const Lantern = () => (
  <>
    <path d="M1150 52V138" stroke="#1a0f07" strokeWidth="3" />
    <defs>
      <radialGradient id="lanternGlow">
        <stop offset="0" stopColor="#ffd88a" stopOpacity=".42" />
        <stop offset=".35" stopColor="#f0a850" stopOpacity=".16" />
        <stop offset="1" stopColor="#d98a3a" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle className="cabin-glow" cx="1150" cy="195" r="210" fill="url(#lanternGlow)" />
    <circle cx="1150" cy="132" r="6" fill="none" stroke="#3a2a1c" strokeWidth="3" />
    <path d="M1124 152h52l-9-14h-34z" fill="#3a2a1c" />
    <rect className="cabin-flame" x="1124" y="152" width="52" height="78" rx="4" fill="#ffd27a" />
    <ellipse cx="1150" cy="196" rx="6" ry="14" fill="#fff4d0" />
    <path d="M1124 152v78M1150 152v78M1176 152v78" stroke="#3a2a1c" strokeWidth="4" />
    <path d="M1118 230h64l-8 12h-48z" fill="#3a2a1c" />
  </>
)

const Spyglass = () => (
  <>
    <path d="M40 662 L180 644" stroke="#5a3a1c" strokeWidth="24" />
    <path d="M180 644 L262 633" stroke="#b7791f" strokeWidth="19" />
    <path d="M262 633 L340 623" stroke="#d9a441" strokeWidth="14" />
    <path
      d="M60 659 l2 14M120 651 l2 14M178 632 l3 24M260 624 l2 18"
      stroke="#2f1e0f"
      strokeWidth="3"
    />
    <ellipse cx="40" cy="662" rx="5" ry="12" fill="#1c1e24" stroke="#b7791f" strokeWidth="3" />
  </>
)

const InkwellAndQuill = () => (
  <>
    <path d="M152 544 v-28 a20 6 0 0 1 40 0 v28z" fill="#1c1e24" />
    <ellipse cx="172" cy="516" rx="20" ry="6" fill="#2d3038" />
    <rect x="164" y="500" width="16" height="16" fill="#1c1e24" />
    <path
      d="M176 502 C150 470 128 430 104 392 C122 418 150 452 182 492Z"
      fill="#f7ecd0"
      stroke="#8a5a2e"
      strokeWidth="1"
    />
    <path d="M176 504 L104 392" stroke="#8a5a2e" strokeWidth="1.5" />
  </>
)

const RoomLandscape = () => (
  <svg
    width="2080"
    height="1320"
    viewBox="-400 -300 2080 1320"
    aria-hidden="true"
    className="absolute"
    style={{ left: -400, top: -300 }}
  >
    <defs>
      <SkyDefs id="L" />
      <Glow id="L" cx={1150} cy={220} />
      <Vignette id="L" cx={640} cy={380} />
    </defs>
    <rect x="-400" y="-300" width="2080" height="1320" fill="#2a1a0e" />
    <rect x="-400" y="-300" width="2080" height="766" fill="url(#planksL)" />
    <rect x="-400" y="-300" width="2080" height="344" fill="#1a0f07" />
    <rect x="-400" y="44" width="2080" height="8" fill="#0f0904" />
    <SternWindow id="L" />
    <Lantern />
    <rect x="-400" y="446" width="2080" height="20" fill="#000" opacity=".3" />
    <path d="M-400 466H1680V700H-400Z" fill="url(#deskL)" />
    <path d="M-400 466H1680" stroke="#a4723f" strokeWidth="2" opacity=".55" />
    <path
      d="M-400 522 C100 506 600 535 1680 514M-400 592 C200 578 800 610 1680 590M-400 652 C250 640 900 665 1680 643"
      stroke="#2a1a0e"
      strokeWidth="2"
      fill="none"
      opacity=".35"
    />
    <rect x="-400" y="690" width="2080" height="30" fill="#2a170a" />
    <rect x="-400" y="720" width="2080" height="300" fill="#1c1008" />
    <path d="M-400 690H1680" stroke="#a4723f" strokeWidth="2" opacity=".6" />
    <g filter="url(#softL)" fill="#000" opacity=".5">
      <ellipse cx="190" cy="662" rx="160" ry="12" />
      <ellipse cx="172" cy="548" rx="34" ry="8" />
    </g>
    <Spyglass />
    <InkwellAndQuill />
    <rect x="-400" y="-300" width="2080" height="1320" fill="url(#glowL)" />
    <rect x="-400" y="-300" width="2080" height="1320" fill="url(#vigL)" />
  </svg>
)

const RoomPortrait = () => (
  <svg
    width="1320"
    height="2080"
    viewBox="-300 -400 1320 2080"
    aria-hidden="true"
    className="absolute"
    style={{ left: -300, top: -400 }}
  >
    <defs>
      <SkyDefs id="P" />
      <Glow id="P" cx={640} cy={200} />
      <Vignette id="P" cx={360} cy={660} />
    </defs>
    <rect x="-300" y="-400" width="1320" height="2080" fill="#2a1a0e" />
    <rect x="-300" y="-400" width="1320" height="1116" fill="url(#planksP)" />
    <rect x="-300" y="-400" width="1320" height="444" fill="#1a0f07" />
    <rect x="-300" y="44" width="1320" height="8" fill="#0f0904" />
    <g transform="translate(-280 250)">
      <SternWindow id="P" />
    </g>
    <g transform="translate(-510 0)">
      <Lantern />
    </g>
    <rect x="-300" y="696" width="1320" height="20" fill="#000" opacity=".3" />
    <path d="M-300 716H1020V1240H-300Z" fill="url(#deskP)" />
    <path d="M-300 716H1020" stroke="#a4723f" strokeWidth="2" opacity=".55" />
    <path
      d="M-300 790 C100 776 400 804 1020 784M-300 920 C150 906 500 936 1020 914M-300 1060 C200 1046 520 1076 1020 1052M-300 1180 C150 1170 500 1192 1020 1172"
      stroke="#2a1a0e"
      strokeWidth="2"
      fill="none"
      opacity=".35"
    />
    <rect x="-300" y="1240" width="1320" height="40" fill="#2a170a" />
    <rect x="-300" y="1280" width="1320" height="400" fill="#1c1008" />
    <path d="M-300 1240H1020" stroke="#a4723f" strokeWidth="2" opacity=".6" />
    <g transform="translate(380 560)">
      <ellipse cx="190" cy="662" rx="160" ry="12" fill="#000" opacity=".5" filter="url(#softP)" />
      <Spyglass />
    </g>
    <g transform="translate(480 222)">
      <ellipse cx="172" cy="548" rx="34" ry="8" fill="#000" opacity=".5" filter="url(#softP)" />
      <InkwellAndQuill />
    </g>
    <rect x="-300" y="-400" width="1320" height="2080" fill="url(#glowP)" />
    <rect x="-300" y="-400" width="1320" height="2080" fill="url(#vigP)" />
  </svg>
)

/* ------------------------------------------------------------ desk things */

const BRASS_NAIL: CSSProperties = {
  position: 'absolute',
  width: 12,
  height: 12,
  borderRadius: '50%',
  background: 'radial-gradient(circle at 35% 35%, #e0d2b0, #6b6256 50%, #24201c)',
  boxShadow: '1px 2px 2px rgba(0,0,0,.7)',
}

/** The carved board over the desk with the game's name. */
export const NamePlank = ({ style }: { style: CSSProperties }) => (
  <div
    className="absolute"
    style={{
      ...style,
      width: 360,
      height: 188,
      transform: 'rotate(-2.5deg)',
      filter: 'drop-shadow(0 14px 12px rgba(0,0,0,.65))',
    }}
  >
    <div
      className="absolute inset-0"
      style={{
        clipPath:
          'polygon(1% 5%, 28% 0, 63% 3%, 99% 1%, 100% 46%, 98% 97%, 61% 100%, 24% 96%, 0 99%, 1% 50%)',
        backgroundColor: '#6e4823',
        backgroundImage:
          'repeating-linear-gradient(177deg, rgba(0,0,0,0) 0 6px, rgba(40,22,8,.24) 6px 8px, rgba(0,0,0,0) 8px 14px, rgba(255,214,150,.07) 14px 15px), linear-gradient(180deg, #8d5829 0%, #6e4823 45%, #4a2d14 100%)',
        boxShadow:
          'inset 0 3px 2px rgba(255,214,150,.35), inset 0 -8px 10px rgba(0,0,0,.5), inset 8px 0 10px rgba(0,0,0,.3), inset -8px 0 10px rgba(0,0,0,.3)',
      }}
    />
    <div
      className="absolute"
      style={{
        left: 254,
        top: 142,
        width: 34,
        height: 14,
        borderRadius: '50%',
        background: '#3a2412',
        boxShadow: '0 0 0 3px rgba(58,36,18,.45), 0 0 0 7px rgba(58,36,18,.18)',
      }}
    />
    <div style={{ ...BRASS_NAIL, left: 14, top: 14 }} />
    <div style={{ ...BRASS_NAIL, right: 14, top: 12 }} />
    <div style={{ ...BRASS_NAIL, left: 16, bottom: 14 }} />
    <div style={{ ...BRASS_NAIL, right: 16, bottom: 16 }} />
    <div className="absolute inset-0 box-border flex flex-col items-center justify-center gap-2 px-7 py-[18px] text-center">
      <h1
        className="m-0"
        style={{
          fontFamily: "'IM Fell English SC', Georgia, serif",
          fontSize: 46,
          lineHeight: '44px',
          fontWeight: 400,
          letterSpacing: '0.03em',
          color: '#f3d79b',
          textShadow:
            '0 -1px 0 rgba(0,0,0,.55), 0 1px 0 #b07a2c, 0 2px 0 #8a5a22, 0 3px 0 #6b4318, 0 4px 0 #4a2d10, 0 6px 7px rgba(0,0,0,.6)',
        }}
      >
        Cargo
        <br />
        <span
          style={{
            fontFamily: "'IM Fell English', Georgia, serif",
            fontStyle: 'italic',
            color: '#e9b866',
          }}
        >
          &amp;
        </span>{' '}
        Cannons
      </h1>
      <div className="flex items-center gap-2.5">
        <span className="h-px w-[26px] bg-[#d9b06a] shadow-[0_1px_0_rgba(0,0,0,.6)]" />
        <p className="m-0 text-sm leading-[18px] text-[#ecd3a0] italic [text-shadow:0_1px_0_rgba(0,0,0,.7)]">
          Морська торгівля XVI–XVII ст.
        </p>
        <span className="h-px w-[26px] bg-[#d9b06a] shadow-[0_1px_0_rgba(0,0,0,.6)]" />
      </div>
    </div>
  </div>
)

/** Brass dividers lying open on the desk. */
export const Dividers = ({ style }: { style: CSSProperties }) => (
  <svg
    width="150"
    height="120"
    viewBox="0 0 150 120"
    aria-hidden="true"
    className="pointer-events-none absolute"
    style={style}
  >
    <path
      d="M20 12 L86 110M20 12 L140 80"
      stroke="#2a1a0e"
      strokeWidth="5"
      strokeLinecap="round"
      opacity=".35"
      transform="translate(4 8)"
    />
    <path
      d="M20 12 L86 110M20 12 L140 80"
      stroke="#b7791f"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    <path d="M24 16 L84 104" stroke="#f7ecd0" strokeWidth="1" opacity=".6" />
    <circle cx="20" cy="12" r="6" fill="#d9a441" stroke="#7a5a32" strokeWidth="1.5" />
  </svg>
)

/** A little pile of ducats, and two strays. */
export const Coins = ({ style, few = false }: { style: CSSProperties; few?: boolean }) =>
  few ? (
    <svg
      width="70"
      height="34"
      viewBox="0 0 70 34"
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={style}
    >
      <g fill="#d9a441" stroke="#7a5a32" strokeWidth="1.5">
        <ellipse cx="18" cy="20" rx="15" ry="6.5" />
        <ellipse cx="50" cy="14" rx="14" ry="6" />
      </g>
    </svg>
  ) : (
    <svg
      width="120"
      height="60"
      viewBox="0 0 120 60"
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={style}
    >
      <g fill="#d9a441" stroke="#7a5a32" strokeWidth="1.5">
        <ellipse cx="30" cy="42" rx="16" ry="7" />
        <ellipse cx="30" cy="36" rx="16" ry="7" />
        <ellipse cx="32" cy="30" rx="16" ry="7" />
        <ellipse cx="70" cy="46" rx="15" ry="6.5" />
        <ellipse cx="98" cy="28" rx="14" ry="6" />
      </g>
      <g fill="none" stroke="#7a5a32" strokeWidth="1">
        <ellipse cx="32" cy="30" rx="9" ry="3.5" />
        <ellipse cx="70" cy="46" rx="8" ry="3" />
      </g>
    </svg>
  )

/** The ports named on the desk's chart, where they stand on its picture. */
const CHART_PORTS = [
  { name: 'Лісабон', x: 178, y: 166 },
  { name: 'Генуя', x: 411, y: 66 },
  { name: 'Мадейра', x: 77, y: 258 },
] as const

/**
 * The sea chart with a course from Lisbon to Genoa. The picture is the game's own map of
 * these waters, shot without its labels: the painted sea, the coasts, states and arms.
 */
export const SeaChart = () => (
  <svg width="540" height="320" viewBox="0 0 540 320" aria-hidden="true" className="block">
    <image href={chart} width="540" height="320" />
    <path
      d="M172 168 C154 182 166 207 196 207 S226 208 250 205 C300 200 352 188 370 150 S396 96 409 72"
      fill="none"
      stroke="#f1e4c3"
      strokeWidth="3"
      strokeDasharray="8 6"
      strokeLinecap="round"
    />
    {CHART_PORTS.map(({ name, x, y }) => (
      <g key={name}>
        <image href={chartArt.city} x={x - 14} y={y - 19} width="28" height="28" />
        <text
          x={x + 15}
          y={y + 5}
          fontFamily="Georgia, 'Times New Roman', serif"
          fontSize="19"
          fontWeight="700"
          fill="#2f1e0f"
          stroke="#f1e4c3"
          strokeWidth="4"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {name}
        </text>
      </g>
    ))}
    <rect x="3" y="3" width="534" height="314" fill="none" stroke="#4a2c14" strokeWidth="6" />
    <path d="M1.5 1.5 H538.5 V318.5 H1.5 Z M7 7 H533 V313 H7 Z" fill="none" stroke="#d9a441" />
  </svg>
)

/** Where the encyclopedia's thickness shows: straight down the screen once the book lies turned. */
const TOME_DEPTH = { x: -5, y: 34 } as const

/**
 * The encyclopedia lying shut on the desk: slate leather with gilt tooling, the spine on the
 * left, the edges of its pages towards the reader. CSS lays it flat, like the chart and the log.
 */
export const Tome = () => {
  const { x: dx, y: dy } = TOME_DEPTH
  return (
    <svg width="165" height="208" viewBox="0 0 190 240" aria-hidden="true" className="block overflow-visible">
      <defs>
        <linearGradient id="tomeCover" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4d6b7b" />
          <stop offset="1" stopColor="#2a404b" />
        </linearGradient>
        <linearGradient id="tomePages" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8916a" />
          <stop offset=".3" stopColor="#ecdcb4" />
          <stop offset="1" stopColor="#c9b48a" />
        </linearGradient>
      </defs>
      <rect x={dx} y={dy} width="190" height="240" rx="5" fill="#1c2c34" stroke="#131f25" />
      <path d={`M0 4 V236 L${dx} ${236 + dy} V${4 + dy} Z`} fill="#22343d" stroke="#131f25" />
      <path
        d={`M8 238 H184 L${184 + dx} ${234 + dy} H${8 + dx} Z`}
        fill="url(#tomePages)"
        stroke="#5a3c20"
      />
      <path
        d={`M7 246 H183 M6 252 H182 M5 258 H181 M4 263 H180`}
        stroke="#8a6f48"
        strokeWidth=".8"
        opacity=".7"
      />
      <path d={`M0 236 Q0 240 12 240 L${12 + dx} ${240 + dy} Q${dx} ${240 + dy} ${dx} ${236 + dy} Z`} fill="#22343d" stroke="#131f25" />
      <rect width="190" height="240" rx="5" fill="url(#tomeCover)" stroke="#131f25" strokeWidth="1.5" />
      <path d="M18 1 V239" stroke="#131f25" strokeWidth="3" opacity=".55" />
      <path d="M21 1 V239" stroke="#7f9dab" strokeWidth="1" opacity=".5" />
      <g fill="none" stroke="#d9a441">
        <rect x="29" y="11" width="151" height="218" rx="2" strokeWidth="2.2" />
        <rect x="35" y="17" width="139" height="206" rx="1" />
        <circle cx="104.5" cy="138" r="46" strokeWidth="1.8" />
        <circle cx="104.5" cy="138" r="39" strokeDasharray="2.5 3" />
      </g>
      <path
        d="M104.5 86 L112 130.5 L156.5 138 L112 145.5 L104.5 190 L97 145.5 L52.5 138 L97 130.5 Z"
        fill="#d9a441"
      />
      <path
        d="M104.5 86 L112 130.5 L104.5 138 Z M156.5 138 L112 145.5 L104.5 138 Z M104.5 190 L97 145.5 L104.5 138 Z M52.5 138 L97 130.5 L104.5 138 Z"
        fill="#8a5a22"
      />
      <path
        d="M188 2 h-24 l24 24 z M188 238 h-24 l24 -24 z"
        fill="#d9a441"
        stroke="#7a5a32"
      />
      <text
        x="104.5"
        y="52"
        textAnchor="middle"
        textLength="126"
        lengthAdjust="spacingAndGlyphs"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="20"
        fontWeight="700"
        fill="#f3d79b"
      >
        ЕНЦИКЛОПЕДІЯ
      </text>
      <path d="M64 63 H145" stroke="#d9a441" strokeWidth="1.5" />
    </svg>
  )
}

/** The little ship sketched on the log's first page. */
export const LogShipSketch = () => (
  <svg width="174" height="78" viewBox="0 0 174 78" aria-hidden="true" className="block">
    <path d="M84 8 V56" stroke="#2f1e0f" strokeWidth="2" />
    <path d="M87 12 L132 22 L142 54 L87 54Z" fill="#e8d6a8" stroke="#2f1e0f" strokeWidth="1.5" />
    <path d="M81 12 L36 54 L80 54Z" fill="#e8d6a8" stroke="#2f1e0f" strokeWidth="1.5" />
    <path d="M84 8 l12 3 -12 3z" fill="#9a3412" />
    <path
      d="M18 56 Q28 72 86 72 Q146 72 158 54 L146 52 Q86 60 28 55Z"
      fill="#8a5a2e"
      stroke="#2f1e0f"
      strokeWidth="1.5"
    />
    <path d="M146 52 l2 -10 h10 l0 12" fill="none" stroke="#2f1e0f" strokeWidth="1.5" />
    <path
      d="M4 75 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0"
      fill="none"
      stroke="#3f5a66"
      strokeWidth="1.5"
    />
  </svg>
)

/** A gold ducat, as on the log's treasury line. */
export const DucatCoin = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <circle cx="9" cy="9" r="8" fill="#d9a441" stroke="#7a5a32" strokeWidth="1.5" />
    <circle cx="9" cy="9" r="4.5" fill="none" stroke="#7a5a32" strokeWidth="1" />
  </svg>
)

/* ------------------------------------------------------------- the candle */

/** A tallow candle in a brass dish, wax run down its side, the flame alive in the draught. */
export const Candle = ({ flame }: { flame: { x: number; y: number } }) => (
  <svg
    width="90"
    height="150"
    viewBox="0 0 90 150"
    aria-hidden="true"
    className="pointer-events-none absolute overflow-visible"
    style={{ left: flame.x - 45, top: flame.y - 30 }}
  >
    <defs>
      <linearGradient id="candleWax" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#c9b48a" />
        <stop offset=".35" stopColor="#f4e6c4" />
        <stop offset=".7" stopColor="#e6d3a8" />
        <stop offset="1" stopColor="#a8916a" />
      </linearGradient>
      <radialGradient id="candleFlame" cx=".5" cy=".7" r=".6">
        <stop offset="0" stopColor="#fffbe8" />
        <stop offset=".35" stopColor="#ffe08a" />
        <stop offset=".75" stopColor="#ff9a2e" />
        <stop offset="1" stopColor="#d2541a" stopOpacity=".8" />
      </radialGradient>
      <radialGradient id="candleHalo">
        <stop offset="0" stopColor="#ffd98a" stopOpacity=".55" />
        <stop offset=".4" stopColor="#ffb85a" stopOpacity=".18" />
        <stop offset="1" stopColor="#ff9a3a" stopOpacity="0" />
      </radialGradient>
    </defs>
    {/* its own shadow, thrown down and away across the desk */}
    <ellipse
      className="cabin-candle-shadow"
      cx="70"
      cy="140"
      rx="34"
      ry="6"
      fill="#000"
      opacity=".45"
    />
    {/* the brass dish */}
    <ellipse cx="45" cy="138" rx="30" ry="8" fill="#7a5a32" />
    <ellipse cx="45" cy="135" rx="30" ry="8" fill="#b7791f" stroke="#7a5a32" strokeWidth="1.5" />
    <ellipse cx="45" cy="134" rx="20" ry="5" fill="#8a5a2e" opacity=".6" />
    <path d="M73 133 q14 -2 12 -12 q-2 -7 -9 -4" fill="none" stroke="#b7791f" strokeWidth="3.5" />
    {/* the wax, burnt low and uneven, with runs down the side */}
    <path
      d="M33 132 V56 q0 -4 4 -5 q4 3 8 1 q4 -3 8 0 q3 1 4 4 V132 Z"
      fill="url(#candleWax)"
      stroke="#8a7350"
      strokeWidth="1"
    />
    <path
      d="M36 52 q-3 10 -2 18 q1 5 3 0 q1 -6 1 -14 Z M52 54 q3 12 2 26 q-1 6 -3 1 q-1 -12 -1 -24 Z M41 52 q-1 6 0 9 q1 3 2 0 v-8 Z"
      fill="#fbf1d6"
      stroke="#b8a37a"
      strokeWidth=".8"
    />
    <path d="M31 131 q-4 -2 -2 -5 q3 -2 6 1 Z M57 131 q5 0 5 -3 q-2 -3 -6 0 Z" fill="#efe0b8" />
    <ellipse cx="45" cy="53" rx="11" ry="3" fill="#fff6dc" opacity=".8" />
    {/* the wick and the flame */}
    <path d="M45 53 q-1 -5 1 -9" stroke="#1c140c" strokeWidth="1.6" fill="none" />
    <circle className="cabin-candle-halo" cx="45" cy="30" r="44" fill="url(#candleHalo)" />
    <g className="cabin-candle-flame">
      <path
        d="M45 4 C50 16 56 26 55 36 C54 44 50 48 45 48 C40 48 36 44 35 36 C34 26 40 16 45 4 Z"
        fill="url(#candleFlame)"
      />
      <path
        d="M45 26 C47 32 49 37 48 41 C47 44 46 45 45 45 C44 45 43 44 42 41 C41 37 43 32 45 26 Z"
        fill="#9fc3ff"
        opacity=".45"
      />
    </g>
  </svg>
)

/** The warm pool the candle lights on the desk, breathing with the flame. */
export const CandleLight = ({ flame }: { flame: { x: number; y: number } }) => (
  <div
    aria-hidden="true"
    className="cabin-candle-light pointer-events-none absolute rounded-full"
    style={{
      left: flame.x - 420,
      top: flame.y - 420,
      width: 840,
      height: 840,
      background:
        'radial-gradient(circle, rgb(255 200 110 / 0.34) 0%, rgb(255 170 80 / 0.14) 30%, rgb(255 150 60 / 0) 62%)',
      mixBlendMode: 'screen',
    }}
  />
)
