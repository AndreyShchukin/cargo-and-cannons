import { BELL_AIR, LIFTS } from '../../data/galleon.ts'
import { leftInWreck, type Galleon } from '../../engine/galleon.ts'
import { INK } from '../treasure/sceneParts.ts'

type DiveSceneProps = { galleon: Galleon; className?: string }

const BELL_X = 330
/** How far the bell hangs down: under the ship's side, or at the wreck. */
const BELL_Y = { up: 74, down: 150 } as const

/** Where the chests lie about the wreck, and the guns on the sand. */
const CHESTS = [
  [206, 262, -8],
  [240, 268, 6],
  [176, 270, 4],
  [272, 262, -4],
  [146, 262, 10],
  [306, 271, 0],
] as const
const GUNS = [
  [392, 262, -10],
  [438, 270, 8],
  [476, 258, -16],
] as const

/** The sea cut open: the ship above, the bell on its chain, and the galleon on her side below. */
export const DiveScene = ({ galleon, className = '' }: DiveSceneProps) => {
  const { dive, parted } = galleon
  const left = leftInWreck(galleon)
  return (
    <svg
      viewBox="0 0 560 300"
      className={className}
      role="img"
      aria-label={
        dive ? 'Водолазний дзвін біля затонулого галеона' : 'Затонулий галеон під кораблем'
      }
    >
      <defs>
        <linearGradient id="dive-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7f9f9c" />
          <stop offset="0.45" stopColor="#48686c" />
          <stop offset="1" stopColor="#22393f" />
        </linearGradient>
        <linearGradient id="dive-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0e6c0" stopOpacity="0.36" />
          <stop offset="1" stopColor="#f0e6c0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="560" height="44" fill="#dccfa6" />
      <rect y="40" width="560" height="260" fill="url(#dive-water)" />
      <g fill="url(#dive-ray)">
        <path d="M70 40 H128 L64 270 H-30 Z" />
        <path d="M196 40 H236 L200 262 H124 Z" />
        <path d="M430 40 H500 L548 262 H436 Z" />
      </g>
      <Fish />
      <path
        d="M0 262 Q70 246 150 256 T330 254 T560 246 V300 H0 Z"
        fill="#a8946a"
        stroke="#6f5f42"
        strokeWidth="1.5"
      />
      <path d="M0 284 Q120 268 260 282 T560 272 V300 H0 Z" fill="#8c7950" />
      <Wreck hasCabin={left.cabin > 0} />
      {CHESTS.slice(LIFTS.chests.count - left.chests).map(([x, y, turn]) => (
        <SilverChest key={x} x={x} y={y} turn={turn} />
      ))}
      {GUNS.slice(LIFTS.guns.count - left.guns).map(([x, y, turn]) => (
        <BronzeGun key={x} x={x} y={y} turn={turn} />
      ))}
      <Weed x={40} y={266} />
      <Weed x={520} y={262} />
      <Weed x={362} y={276} scale={0.7} />
      <Surface />
      {parted ? (
        <>
          <path
            d={`M${BELL_X} 46 q6 14 -2 26 t4 24`}
            fill="none"
            stroke={INK}
            strokeWidth="3"
            strokeDasharray="5 2.5"
          />
          <g transform={`translate(${BELL_X + 26} 236) rotate(68)`}>
            <Bell air={0} />
          </g>
          <Bubbles x={BELL_X + 40} y={214} />
        </>
      ) : (
        <HangingBell air={dive?.air} trips={dive?.trips ?? 0} />
      )}
      {dive && (
        <>
          <Diver x={262} y={206} />
          <Bubbles x={250} y={184} />
        </>
      )}
    </svg>
  )
}

/** Above: the ship's waist with a boom over the side, on a quiet sea. */
const Surface = () => (
  <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
    <path
      d="M196 20 L206 58 Q216 66 236 66 H306 Q320 64 324 52 L330 14 L300 24 H232 Z"
      fill="#5a3a1c"
    />
    <path d="M200 34 H327" stroke="#b98b3a" strokeWidth="2.4" />
    <path d="M246 24 V0 M286 24 V0" strokeWidth="4" stroke="#4a2f16" />
    <path d="M286 12 L330 4 V44" fill="none" strokeWidth="2.6" />
    <path
      d="M0 42 q14 -5 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0"
      fill="none"
      stroke="#eef0e2"
      strokeWidth="2.4"
      opacity="0.85"
    />
  </g>
)

/** The longer below, the more it sways on its chain. */
const HangingBell = ({ air, trips }: { air: number | undefined; trips: number }) => {
  const y = air === undefined ? BELL_Y.up : BELL_Y.down
  return (
    <g transform={`rotate(${air === undefined ? 0 : trips * -1.6} ${BELL_X} 6)`}>
      <path
        d={`M${BELL_X} 44 V${y}`}
        stroke={INK}
        strokeWidth="3"
        strokeDasharray="5 2.5"
        fill="none"
      />
      <g transform={`translate(${BELL_X} ${y})`}>
        <Bell air={air ?? BELL_AIR} />
      </g>
    </g>
  )
}

/** An open bell of leaded oak: the water stands higher in it with every breath spent. */
const Bell = ({ air }: { air: number }) => {
  const level = 66 - (air / BELL_AIR) * 46
  return (
    <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M-14 0 Q-30 8 -36 66 H36 Q30 8 14 0 Z" fill="#7a5a34" />
      <path d="M-15 14 Q-24 26 -27 62 H27 Q24 26 15 14 Z" fill="#e9dfb4" strokeWidth="1.2" />
      {air < BELL_AIR && (
        <path
          d={`M${-27 + (62 - Math.min(62, level)) * 0.14} ${Math.min(62, level)} H${27 - (62 - Math.min(62, level)) * 0.14} L27 62 H-27 Z`}
          fill="#48686c"
          stroke="none"
        />
      )}
      <path d="M-32 34 H-24 M24 34 H32 M-36 66 H36" stroke="#3a3f40" strokeWidth="4.5" />
      <circle cy="-5" r="5" fill="none" strokeWidth="2.6" />
      <path d="M-26 66 V80 M26 66 V80" strokeWidth="1.4" />
      <path d="M-33 80 h14 l-2 8 h-10 Z M19 80 h14 l-2 8 h-10 Z" fill="#3a3f40" />
    </g>
  )
}

/** The bell by itself, for lists and links. */
export const BellArt = ({ className = '' }: { className?: string }) => (
  <svg viewBox="-52 -18 104 112" className={className} aria-hidden="true">
    <path d="M0 -18 V-8" stroke={INK} strokeWidth="3" />
    <Bell air={BELL_AIR} />
  </svg>
)

/** The galleon heeled over on the sand, her stern castle to the left. */
const Wreck = ({ hasCabin }: { hasCabin: boolean }) => (
  <g transform="rotate(-7 230 250)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
    <path d="M196 200 L176 96 L184 95 L206 200 Z" fill="#4b3a26" />
    <path d="M150 128 L214 114 L215 119 L151 133 Z" fill="#4b3a26" />
    <path
      d="M156 132 Q170 150 166 172 Q182 158 190 164 Q200 142 210 120 Z"
      fill="#a79c78"
      opacity="0.7"
    />
    <path d="M300 214 L318 168 L325 170 L310 216 Z" fill="#4b3a26" />
    <path
      d="M54 168 L112 176 L118 206 L300 212 L382 196 Q392 214 372 236 Q352 268 310 276 H112 Q74 268 66 226 Z"
      fill="#5b4a30"
    />
    <path d="M62 196 L118 206 L300 212 L386 206" fill="none" stroke="#8f7a45" strokeWidth="3" />
    <path d="M70 238 Q200 246 368 238 M84 256 Q200 262 344 258" fill="none" opacity="0.55" />
    {/* the hole that sank her, ribs showing */}
    <path d="M206 224 L226 218 L262 222 L280 236 L266 262 L222 266 L200 248 Z" fill="#1c2a2c" />
    <path
      d="M218 220 Q214 244 222 265 M236 219 Q232 244 238 265 M254 221 Q252 244 254 263"
      fill="none"
      stroke="#7b6540"
      strokeWidth="4"
    />
    {[128, 152, 176, 306, 330].map((x) => (
      <path key={x} d={`M${x} 222 h13 v11 h-13 Z`} fill="#1c2a2c" />
    ))}
    {/* the captain's cabin: a gleam in the stern windows until it has been cleared */}
    <g fill={hasCabin ? '#e6c273' : '#1c2a2c'} strokeWidth="1.4">
      <path d="M68 180 l12 2 v13 l-11 -2 Z M85 183 l12 1 v13 l-12 -2 Z" />
    </g>
    <path d="M54 168 L50 150 L62 160 Q84 150 112 176" fill="#6b5836" />
  </g>
)

type PlacedThing = { x: number; y: number; turn: number }

const SilverChest = ({ x, y, turn }: PlacedThing) => (
  <g
    transform={`translate(${x} ${y}) rotate(${turn})`}
    stroke={INK}
    strokeWidth="1.3"
    strokeLinejoin="round"
  >
    <path d="M-12 0 V-10 H12 V0 Z" fill="#7a4a22" />
    <path d="M-10 -10 Q-6 -18 0 -14 Q7 -19 10 -10 Z" fill="#d5d8cf" />
    <path d="M-7 -10 V0 M7 -10 V0" stroke="#b98b3a" strokeWidth="2.4" />
  </g>
)

const BronzeGun = ({ x, y, turn }: PlacedThing) => (
  <g
    transform={`translate(${x} ${y}) rotate(${turn})`}
    stroke={INK}
    strokeWidth="1.3"
    strokeLinejoin="round"
  >
    <path d="M-20 -6 Q-25 -1 -20 4 L20 2 V-4 Z" fill="#8f7f45" />
    <path d="M-10 -5.6 V3.4 M4 -5 V2.8 M18 -5.6 V3.4" stroke="#c4a95a" strokeWidth="2.6" />
    <circle cx="-26" cy="-1" r="2.8" fill="#8f7f45" />
  </g>
)

/** A diver swims from the bell on one breath, a line about the waist. */
const Diver = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M6 0 Q40 6 56 -4" fill="none" stroke="#d9c79a" strokeWidth="1.6" />
    <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M12 -2 Q26 -8 36 2 M12 2 Q24 10 34 14"
        fill="none"
        stroke="#c99868"
        strokeWidth="5"
      />
      <path d="M-8 -5 Q4 -9 15 -4 V4 Q4 7 -8 4 Z" fill="#d8a878" />
      <path d="M6 -7 L17 -5 V5 L6 6 Z" fill="#e8ddc0" />
      <path d="M-7 0 Q-20 4 -27 12" fill="none" stroke="#d8a878" strokeWidth="4.4" />
      <circle cx="-14" cy="-6" r="6" fill="#d8a878" />
      <path d="M-20 -7 Q-16 -15 -8 -10 L-9 -5 Q-14 -8 -20 -7 Z" fill="#5a3a1c" />
    </g>
  </g>
)

const Bubbles = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#dbe6dc" fillOpacity="0.3" stroke="#dbe6dc">
    <circle r="4" />
    <circle cx="7" cy="-13" r="5.4" />
    <circle cx="-3" cy="-28" r="3.4" />
    <circle cx="5" cy="-43" r="4.4" />
  </g>
)

const Fish = () => (
  <g fill="#1f3539" opacity="0.55">
    {[
      [92, 116, 1],
      [116, 128, 1],
      [80, 134, 0.8],
      [452, 128, -1.1],
      [478, 142, -0.9],
      [430, 146, -0.8],
    ].map(([x, y, scale = 1]) => (
      <path
        key={`${x}`}
        transform={`translate(${x} ${y}) scale(${scale} ${Math.abs(scale)})`}
        d="M-9 0 Q0 -6 8 0 L14 -4 V5 L8 1 Q0 6 -9 0 Z"
      />
    ))}
  </g>
)

const Weed = ({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${scale})`}
    d="M-8 10 Q-16 -10 -8 -24 Q-2 -38 -10 -50 M0 10 Q8 -12 0 -30 Q-6 -46 4 -64 M8 10 Q18 -6 10 -22 Q6 -32 14 -42"
    fill="none"
    stroke="#5d6b40"
    strokeWidth="4"
    strokeLinecap="round"
  />
)
