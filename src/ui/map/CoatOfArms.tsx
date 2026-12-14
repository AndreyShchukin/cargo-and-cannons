import type { ReactNode } from 'react'
import type { StateId } from '../../data/states.ts'
import { MAP_INK } from './palette.ts'

/** Heraldic shield outline, 20 × 24 units, top-left at (-10, -12). */
const SHIELD = 'M-10 -12 H10 V0 C10 7 5 10.5 0 12 C-5 10.5 -10 7 -10 0 Z'

/*
 * Heraldic tinctures, toned down to the old-map palette (brick, slate,
 * olive, ochre) yet still readable as the colours heralds named.
 */
const GOLD = '#c99a2e'
const RED = '#9e3324'
const BLUE = '#3d5577'
const WHITE = '#f1e6cc'
const BLACK = '#2a1d12'
const GREEN = '#566b3c'
const PURPLE = '#6a3557'
const MAROON = '#6b2a20'
const SLATE = '#56636d'

type At = { x?: number; y?: number; s?: number; fill?: string }
const place = ({ x = 0, y = 0, s = 1 }: At) => `translate(${x} ${y}) scale(${s})`

/** A fleur-de-lis, about 6 units tall. */
const Lily = ({ fill = GOLD, ...at }: At) => (
  <path
    transform={place(at)}
    fill={fill}
    d="M0 -3.4 C1.1 -2.4 1.3 -1 0.6 0.4 H-0.6 C-1.3 -1 -1.1 -2.4 0 -3.4 Z M-0.7 0.2 C-1.4 -1.4 -3.2 -1.6 -3 0 C-2.9 0.8 -2.2 1 -1.8 0.7 C-2.2 0.2 -1.9 -0.4 -1.3 -0.1 L-0.7 1 Z M0.7 0.2 C1.4 -1.4 3.2 -1.6 3 0 C2.9 0.8 2.2 1 1.8 0.7 C2.2 0.2 1.9 -0.4 1.3 -0.1 L0.7 1 Z M-2 0.9 H2 V1.6 H-2 Z M-0.5 1.6 H0.5 L0.9 3 H-0.9 Z"
  />
)

/** A lion rampant facing dexter (the viewer's left), about 12 × 17 units. */
const LionRampant = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill} stroke={fill} strokeLinecap="round" strokeLinejoin="round">
    {/* Mane, head with open jaws. */}
    <path
      strokeWidth="0.3"
      d="M-0.6 -9.2 L0.4 -8.6 L1.4 -8.9 L1.5 -7.8 L2.5 -7.4 L1.9 -6.5 L2.6 -5.6 L1.6 -5.2 L1.6 -4 L0.4 -4.2 L-0.6 -3.4 L-1.6 -4.4 L-2.8 -4.8 L-2.2 -5.4 L-4.2 -5.5 L-3.2 -6.3 L-4.6 -6.8 L-3.6 -7.9 L-2.2 -8.4 Z"
    />
    {/* Body: chest high, waist narrow, haunch low. */}
    <path
      strokeWidth="0.3"
      d="M-1.4 -4.4 C0.6 -5 2 -3.6 1.6 -1.6 C1.4 -0.4 2.6 0.4 3.2 1.6 C3.8 3 2.6 4 1.2 3.6 C0 3.2 -0.6 2 -0.4 0.6 C-0.2 -0.6 -1.6 -1.4 -1.6 -2.6 Z"
    />
    {/* Forelegs raised, hind legs braced. */}
    <path
      fill="none"
      strokeWidth="1.2"
      d="M-0.8 -3.4 L-3.4 -3.8 L-5.4 -5.6 M-0.8 -2 L-3.2 -1.4 L-5.2 -2.4 M1.2 2.6 L0.2 5.4 L-1.6 7.6 M2.6 2.8 L3.6 5.4 L5.4 7.2"
    />
    <path
      fill="none"
      strokeWidth="0.45"
      d="M-5.4 -5.6 L-6.4 -5.6 M-5.4 -5.6 L-6.1 -6.5 M-5.2 -2.4 L-6.2 -2.2 M-5.2 -2.4 L-6 -3.1 M-1.6 7.6 L-2.6 7.6 M-1.6 7.6 L-2.2 8.4 M5.4 7.2 L6.4 7 M5.4 7.2 L5.8 8.1"
    />
    {/* Tail curled over the back, ending in a tuft. */}
    <path fill="none" strokeWidth="0.75" d="M3 2 C6 1 4.4 -2.6 5.8 -4.4" />
    <path
      strokeWidth="0.2"
      d="M5.8 -4.4 L5.2 -6.2 L6.2 -5.2 L6.8 -6.4 L6.8 -4.8 L7.8 -5.2 L6.6 -3.8 Z"
    />
  </g>
)

/** A lion passant guardant (walking, face to the viewer), about 13 × 8 units. */
const LionPassant = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-4.6 -3.9 C-3 -4.3 -2.3 -3.1 -2.5 -2 L3 -1.8 C4.2 -1.8 4.6 -1 4.4 0.3 L5 3.8 L3.8 3.8 L3.5 1.2 L2.6 1.4 L2.8 3.8 L1.6 3.8 L1.5 1.2 L-2 1.2 L-2.2 3.8 L-3.4 3.8 L-3.4 1 L-4 1.2 L-4.8 2.4 L-6.4 2.6 L-6.2 1.8 L-5 1.4 L-5 0 C-6 -0.6 -6.3 -2.5 -5.6 -3.3 Z" />
    <path
      d="M4.4 -0.4 C6.2 -1.4 4.8 -3.8 6.4 -4.4"
      fill="none"
      stroke={fill}
      strokeWidth="0.8"
      strokeLinecap="round"
    />
    <circle cx="6.6" cy="-4.6" r="0.8" />
  </g>
)

const EAGLE_WING =
  'M-1.4 -2.2 C-3 -4.8 -5.6 -6.4 -8 -6.6 L-7.2 -5.2 L-8.4 -4.8 L-7.3 -3.8 L-8.2 -3.2 L-7 -2.4 L-7.6 -1.6 L-6.1 -1.2 L-6.3 -0.3 L-4.4 -0.4 L-1.6 0.6 Z'

/** A spread eagle; `heads` 2 gives the imperial double-headed one. About 16 × 15 units. */
const Eagle = ({
  fill = BLACK,
  heads,
  beak = GOLD,
  ...at
}: At & { heads: 1 | 2; beak?: string }) => (
  <g transform={place(at)} fill={fill}>
    <path d={EAGLE_WING} />
    <path d={EAGLE_WING} transform="scale(-1 1)" />
    <ellipse cx="0" cy="-0.4" rx="2" ry="3.4" />
    <path d="M-1.5 2.2 L-3 6.2 L-1.4 5.4 L0 7 L1.4 5.4 L3 6.2 L1.5 2.2 Z" />
    <path
      d="M-1.6 1.8 L-3.4 2.6 L-4.2 4.2 M1.6 1.8 L3.4 2.6 L4.2 4.2"
      fill="none"
      stroke={fill}
      strokeWidth="0.8"
      strokeLinecap="round"
    />
    {heads === 2 ? (
      <>
        <path
          d="M-1.2 -3 C-1.4 -4.2 -1.8 -4.6 -2.4 -4.4"
          fill="none"
          stroke={fill}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="M1.2 -3 C1.4 -4.2 1.8 -4.6 2.4 -4.4"
          fill="none"
          stroke={fill}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="-2.6" cy="-5" r="1.2" />
        <circle cx="2.6" cy="-5" r="1.2" />
        <path d="M-3.6 -5.4 L-4.8 -5 L-3.6 -4.5 Z M3.6 -5.4 L4.8 -5 L3.6 -4.5 Z" fill={beak} />
      </>
    ) : (
      <>
        <path d="M0 -3 V-4.4" stroke={fill} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="-0.3" cy="-5.2" r="1.3" />
        <path d="M-1.4 -5.6 L-2.8 -5.1 L-1.4 -4.6 Z" fill={beak} />
      </>
    )}
  </g>
)

/** An open crown with three points, about 6 units wide. */
const Crown = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-3 1.4 L-3.2 -1.2 L-1.6 0 L0 -2 L1.6 0 L3.2 -1.2 L3 1.4 Z" />
    <circle cx="-3.2" cy="-1.5" r="0.6" />
    <circle cx="0" cy="-2.4" r="0.6" />
    <circle cx="3.2" cy="-1.5" r="0.6" />
    <rect x="-3" y="1.6" width="6" height="0.9" />
  </g>
)

/** A castle of three towers, as in the arms of Castile. */
const Castle = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)}>
    <path
      fill={fill}
      d="M-3.4 3 V-0.6 H-2.6 V-1.4 H-1.4 V-3.2 H-1.8 V-4 H-1 V-3.6 H-0.4 V-4 H0.4 V-3.6 H1 V-4 H1.8 V-3.2 H1.4 V-1.4 H2.6 V-0.6 H3.4 V3 Z M-3.4 -0.6 V-1.6 H-2.9 V-1.1 H-2.5 V-1.6 H-1.9 V-0.6 Z M3.4 -0.6 V-1.6 H2.9 V-1.1 H2.5 V-1.6 H1.9 V-0.6 Z"
    />
    <path d="M-0.6 3 V1.4 C-0.6 0.6 0.6 0.6 0.6 1.4 V3 Z" fill={BLUE} />
  </g>
)

/** A small inner shield, for arms set over arms. */
const Inescutcheon = ({ id, children, ...at }: At & { id: string; children: ReactNode }) => (
  <g transform={place(at)}>
    <clipPath id={`inescutcheon-${id}`}>
      <path d={SHIELD} />
    </clipPath>
    <g clipPath={`url(#inescutcheon-${id})`}>{children}</g>
    <path d={SHIELD} fill="none" stroke={BLACK} strokeWidth="0.8" />
  </g>
)

/** Crescent opening to the viewer's right. */
const Crescent = ({ fill = WHITE, field, ...at }: At & { field: string }) => (
  <g transform={place(at)}>
    <circle cx="0" cy="0" r="3" fill={fill} />
    <circle cx="1.1" cy="-0.3" r="2.5" fill={field} />
  </g>
)

/** A five-pointed star, about 6 units across. */
const Star = ({ fill = WHITE, ...at }: At) => (
  <path
    transform={place(at)}
    fill={fill}
    d="M0 -3 L0.9 -0.9 L3 -0.9 L1.3 0.5 L1.9 2.6 L0 1.3 L-1.9 2.6 L-1.3 0.5 L-3 -0.9 L-0.9 -0.9 Z"
  />
)

/** A sun in splendour: a disc with twelve straight rays, about 10 units across. */
const Sun = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <circle r="2.7" />
    {Array.from({ length: 12 }, (_, i) => (
      <path key={i} transform={`rotate(${i * 30})`} d="M-0.7 -3.2 L0 -5.2 L0.7 -3.2 Z" />
    ))}
  </g>
)

/** A straight sword, point up, about 16 units long. */
const Sword = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-0.7 -8 L0 -9.4 L0.7 -8 V3.4 H-0.7 Z" />
    <rect x="-3" y="3.4" width="6" height="1" rx="0.4" />
    <rect x="-0.55" y="4.4" width="1.1" height="2.8" />
    <circle cy="7.8" r="0.9" />
  </g>
)

/** A Malay kris, its blade waved, point up, about 15 units long. */
const Kris = ({ fill = BLACK, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M0 -9 C1.2 -7.6 -0.4 -6.6 0.8 -5.2 C2 -3.8 0.4 -2.8 1.4 -1.4 C2.2 -0.2 1.4 1 1.6 2.4 H-1.6 C-1.6 1 -0.6 -0.2 -1 -1.4 C-1.6 -2.8 0.2 -3.8 -0.8 -5.2 C-1.8 -6.6 -0.6 -7.6 0 -9 Z" />
    <path d="M-2.4 2.4 H2.4 L1.6 3.4 H-1.6 Z" />
    <path d="M-0.5 3.4 H0.5 L0.8 6.4 C1.8 6.6 1.8 7.8 0.4 7.6 H-0.8 Z" />
  </g>
)

/** A horse walking to the viewer's left, about 11 units long. */
const HORSE =
  'M-5.4 -0.8 L-4 -2.6 L-2.6 -2.2 L-2 -1.2 L3 -1.2 L4.6 -2.4 L5.4 -1.6 L4.2 -0.6 L4 1.2 L5.6 3.6 L4.6 3.8 L3 1.8 L-1 1.8 L-2.6 3.8 L-3.6 3.6 L-2.2 1.2 L-2.6 -0.4 L-4.4 -0.2 Z'

/** A mounted knight with raised sword or spear: Lithuania's Pogoń, Moscow's St George. */
const Rider = ({ fill = WHITE, cloak = BLUE, ...at }: At & { cloak?: string }) => (
  <g transform={place(at)} fill={fill}>
    <path d={HORSE} />
    <path d="M-0.6 -1.4 L-0.2 -4 L1 -4.4 L1.6 -3.4 L1.2 -1.2 Z" />
    <path d="M-0.4 -3.6 L-3.4 -6.4" stroke={fill} strokeWidth="0.7" strokeLinecap="round" />
    <circle cx="1.6" cy="-2.2" r="1.1" fill={cloak} />
  </g>
)

/** A plain horse, the riding beast of the cavalry states. */
const Horse = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d={HORSE} />
    <path d="M-5.4 -0.8 L-5 -2 M-4.6 -2.2 L-4.8 -3.2" stroke={fill} strokeWidth="0.6" />
    <path d="M4.6 -2.2 C5.8 -2.6 6.4 -1 6.6 0.6" fill="none" stroke={fill} strokeWidth="0.7" />
  </g>
)

/** The boar (varaha) of the Vijayanagara coinage, facing left, about 12 units long. */
const Boar = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-6 -0.2 L-5 -1.8 C-3.6 -3.4 -0.6 -4.2 2.4 -3.6 L3.4 -4.6 L3.6 -3.4 C5.2 -2.8 5.8 -1.4 5.4 0 L6.2 1.2 L5.2 1.2 C4.8 1.6 4.2 1.8 3.8 1.8 L4 3.8 L3 3.8 L2.6 1.8 L-1.8 1.8 L-2.2 3.8 L-3.2 3.8 L-3 1.4 C-4 1.2 -5 0.8 -6 0.4 Z" />
    <path d="M-5.2 -0.2 C-5 -1 -4.4 -1.6 -4.2 -2.2" fill="none" stroke={WHITE} strokeWidth="0.5" />
  </g>
)

/** A white elephant with three heads (Erawan) under the royal parasol of Lan Xang. */
const Elephant = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-4.6 -2 C-4.6 -4.2 4 -4.4 4.8 -1.6 C5.4 0.4 4.6 1.4 4.4 1.8 L4.4 4.4 L3 4.4 L2.8 2.2 L-1.6 2.2 L-1.8 4.4 L-3.2 4.4 L-3.4 1.6 C-4.2 1 -4.6 -0.4 -4.6 -2 Z" />
    {[-4.6, -3.4, -2.2].map((x, i) => (
      <path
        key={x}
        d={`M${x} -2.6 C${x - 1.8} ${-1.6 + i * 0.4} ${x - 1.4} 1.6 ${x - 2.4} 3`}
        fill="none"
        stroke={fill}
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    ))}
  </g>
)

/** A tiered royal parasol on its staff. */
const Parasol = ({ fill = WHITE, tiers = 3, ...at }: At & { tiers?: number }) => (
  <g transform={place(at)} fill={fill}>
    <rect x="-0.3" y="-4" width="0.6" height="8" />
    {Array.from({ length: tiers }, (_, i) => (
      <path
        key={i}
        d={`M${-3 + i * 0.7} ${-1.6 - i * 1.4} H${3 - i * 0.7} L${2.4 - i * 0.7} ${-0.8 - i * 1.4} H${-2.4 + i * 0.7} Z`}
      />
    ))}
  </g>
)

/** A long-bodied dragon chasing the flaming pearl, as on Ming banners. */
const Dragon = ({ fill = RED, ...at }: At) => (
  <g transform={place(at)}>
    <path
      d="M-5 8 C-9 4 -1 2.4 -3.4 -1 C-5.4 -4 0.4 -6.4 3.4 -4.4"
      fill="none"
      stroke={fill}
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M-6.6 6.2 l-1.2 -0.6 M-4.4 3.4 l-0.4 -1.2 M-2.4 0.8 l1.2 -0.4 M-4.2 -2.4 l-1.2 0.2 M-1 -4.8 l-0.2 -1.2 M1.6 -5.4 l0.4 -1.2"
      stroke={fill}
      strokeWidth="0.7"
      strokeLinecap="round"
    />
    <path
      d="M-1.8 2.6 L-0.4 4.2 M-3 -2.8 L-1.4 -1.6 M-0.6 3.8 l0.8 0 M-0.6 3.8 l0.4 0.8"
      stroke={fill}
      strokeWidth="0.6"
      strokeLinecap="round"
    />
    <path
      d="M2.6 -5.6 C4.4 -6.6 6.4 -5.6 6.8 -4.4 L5.2 -4 L6.6 -3 C5.4 -2.2 3.6 -2.6 2.8 -3.4 Z"
      fill={fill}
    />
    <path d="M4.2 -5.8 L4.8 -7.6 M5.2 -5.4 L6.6 -6.8" stroke={fill} strokeWidth="0.5" />
    <circle cx="6.4" cy="2.4" r="1.4" fill={fill} />
    <path
      d="M6.4 0.4 L5.8 1.2 M7.6 0.8 L7.4 1.4 M5.2 0.8 L5.4 1.4"
      stroke={fill}
      strokeWidth="0.5"
    />
  </g>
)

/** The hintha, the sacred goose of Pegu, walking left with its tail in a plume. */
const Hintha = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-3.6 -5.4 C-2.2 -6.6 -0.6 -5.8 -1 -4.2 C-1.4 -2.4 -2.4 -1 -1 0.4 C1 2 4 1 5.4 -1.6 C5.6 -3.8 4.2 -6 6.4 -7.6 C7.2 -5.4 7.6 -2 6.4 0.6 C5 3.4 1 4.4 -1.6 3 C-4.2 1.6 -4.2 -1.4 -3 -3.6 L-4.6 -3.8 L-3.8 -4.6 Z" />
    <path d="M-3 -6 C-3.4 -7.4 -2.4 -8.4 -1.6 -8.2" fill="none" stroke={fill} strokeWidth="0.6" />
    <path d="M0 3.4 L-0.6 6 M2 3.6 L2.2 6 M-1.6 6 H0 M1.4 6 H3" stroke={fill} strokeWidth="0.7" />
  </g>
)

/** Leopard spots, scattered over a beast's body. */
const SPOTS = [
  [-1.4, -1],
  [0.6, -0.8],
  [2.4, -0.4],
  [-0.4, 0.4],
  [1.6, 0.6],
  [-2.6, 0],
] as const

/** A spotted leopard walking left, the royal beast of Benin. */
const Leopard = ({ fill = WHITE, spots = BLACK, ...at }: At & { spots?: string }) => (
  <g transform={place(at)}>
    <LionPassant fill={fill} />
    {SPOTS.map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r="0.42" fill={spots} />
    ))}
  </g>
)

/** A scallop shell, the badge of St James. */
const Shell = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)}>
    <path d="M0 2.4 L-2.6 -0.6 C-2.4 -2.4 2.4 -2.4 2.6 -0.6 Z" fill={fill} />
    <path
      d="M0 2.2 L-1.4 -1.8 M0 2.2 V-2 M0 2.2 L1.4 -1.8"
      stroke={BLACK}
      strokeWidth="0.25"
      opacity="0.6"
    />
  </g>
)

/** A cut diamond, seen from the side. */
const Diamond = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)}>
    <path d="M-4 -1.4 L-2.4 -3.4 H2.4 L4 -1.4 L0 4 Z" fill={fill} />
    <path
      d="M-4 -1.4 H4 M-2.4 -3.4 L-1.2 -1.4 L0 4 L1.2 -1.4 L2.4 -3.4 M-1.2 -1.4 L0 -3.4 L1.2 -1.4"
      fill="none"
      stroke={SLATE}
      strokeWidth="0.3"
    />
  </g>
)

/** A fish, the mahi standard of the Indian courts. */
const Fish = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-5 0 C-3 -3 2 -3 4 0 C2 3 -3 3 -5 0 Z" />
    <path d="M3.6 0 L6.4 -2.4 L5.6 0 L6.4 2.4 Z" />
    <circle cx="-3.2" cy="-0.4" r="0.45" fill={BLACK} />
  </g>
)

/** The endless knot, one of the eight auspicious signs of Tibetan Buddhism. */
const EndlessKnot = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill="none" stroke={fill} strokeWidth="0.9">
    <path
      transform="rotate(45)"
      d="M-3.4 -3.4 H3.4 V3.4 H-3.4 Z M-1.1 -3.4 V3.4 M1.1 -3.4 V3.4 M-3.4 -1.1 H3.4 M-3.4 1.1 H3.4"
    />
    <path d="M-4.8 0 C-6.6 -1.8 -6.6 1.8 -4.8 0 M4.8 0 C6.6 -1.8 6.6 1.8 4.8 0 M0 -4.8 C-1.8 -6.6 1.8 -6.6 0 -4.8 M0 4.8 C-1.8 6.6 1.8 6.6 0 4.8" />
  </g>
)

/** A tribal tamga, the clan sign of the steppe khans; `shape` picks which. */
const TAMGA = {
  // two prongs on a staff
  fork: 'M0 7 V-1 M-4 -7 C-4.4 -1 4.4 -1 4 -7',
  // a ring on a stem with a cross-bar
  ring: 'M0 -3 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M0 0 V7 M-3 4 H3',
  // a trident of three prongs
  trident: 'M0 7 V-6 M-4 -6 V-1 H4 V-6',
} as const

const Tamga = ({ fill = WHITE, shape, ...at }: At & { shape: keyof typeof TAMGA }) => (
  <path
    transform={place(at)}
    d={TAMGA[shape]}
    fill="none"
    stroke={fill}
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

/** The tug, the Mongol white banner: a staff hung with a horse-hair tassel. */
const Tug = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-0.4 -6 H0.4 V9 H-0.4 Z" />
    <path d="M-2 -8.6 V-6.4 H2 V-8.6 L1.2 -7.2 L0 -9.6 L-1.2 -7.2 Z" />
    <path d="M-3.6 -3.6 C-2.6 -5.6 2.6 -5.6 3.6 -3.6 L3 1.6 L2 0.2 L1 2.2 L0 0.4 L-1 2.2 L-2 0.2 L-3 1.6 Z" />
  </g>
)

/** Garuda, the bird-man mount of Vishnu, seal of the kings of Siam. */
const Garuda = ({ fill = RED, ...at }: At) => (
  <g transform={place(at)}>
    <Eagle heads={1} fill={fill} beak={fill} />
    <path d="M-1.2 -6.2 L0 -10 L1.2 -6.2 Z" fill={fill} />
    <path d="M-3 -1.6 L-5 -4 M3 -1.6 L5 -4" stroke={fill} strokeWidth="1" strokeLinecap="round" />
  </g>
)

/** A bell of the Ndongo kings (the ngongo): two iron bells joined at the top. */
const Bells = ({ fill = GOLD, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-4 5 L-3.4 -2 C-3 -4 -1 -4 -0.6 -2 L0 5 Z" />
    <path d="M0 5 L0.6 -2 C1 -4 3 -4 3.4 -2 L4 5 Z" />
    <path d="M-2 -3.6 C-2 -7 2 -7 2 -3.6" fill="none" stroke={fill} strokeWidth="1" />
  </g>
)

/** The double axe of Shango, the thunder god of the Oyo kings. */
const DoubleAxe = ({ fill = WHITE, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <rect x="-0.5" y="-3" width="1" height="11" />
    <path d="M0 -3 L-5 -8 C-6.4 -5.4 -6.4 -2.6 -5 0 Z M0 -3 L5 -8 C6.4 -5.4 6.4 -2.6 5 0 Z" />
  </g>
)

/** The soapstone bird of Great Zimbabwe, perched on its column. */
const StoneBird = ({ fill = BLACK, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-3 -6 C-1.6 -7.4 0.6 -6.6 0.4 -4.8 L3.6 -1.4 L4 0.6 L0.4 0.2 L-1 -4.2 L-3.4 -4.8 Z" />
    <path d="M-0.6 0 L-0.4 3 H0.6 L0.8 0 Z" />
    <rect x="-2" y="3" width="4" height="6" rx="0.6" />
    <path d="M-2 5 H2 M-2 7 H2" stroke={GOLD} strokeWidth="0.4" />
  </g>
)

/** A domed royal umbrella (payung) with its fringes, Malay royal regalia. */
const Payung = ({ fill = BLACK, ...at }: At) => (
  <g transform={place(at)} fill={fill}>
    <path d="M-6 0 C-5.4 -5 5.4 -5 6 0 Z" />
    <path d="M-6 0 V1.2 M-3 0 V1.2 M0 0 V1.2 M3 0 V1.2 M6 0 V1.2" stroke={fill} strokeWidth="0.6" />
    <rect x="-0.45" y="-5.4" width="0.9" height="13" />
    <circle cy="-5.6" r="0.8" />
  </g>
)

/** The sun, the moon and the five peaks of the Joseon throne screen. */
const FivePeaks = () => (
  <>
    <path
      d="M-10 12 V4 L-7 -1 L-4.6 3 L-2.4 -4 L0 1.4 L2.4 -4 L4.6 3 L7 -1 L10 4 V12 Z"
      fill={GREEN}
    />
    <path
      d="M-10 7 C-7 5 -5 9 -2 7 C1 5 3 9 6 7 C8 6 9 6.4 10 7 M-10 10 C-7 8 -5 12 -2 10 C1 8 3 12 6 10 C8 9 9 9.4 10 10"
      fill="none"
      stroke={WHITE}
      strokeWidth="0.8"
    />
    <circle cx="-5.2" cy="-7" r="2.6" fill={RED} />
    <circle cx="5.2" cy="-7" r="2.6" fill={WHITE} />
  </>
)

const Field = ({ fill }: { fill: string }) => <path d={SHIELD} fill={fill} />

/** Quarters of the shield: 1 top-left, 2 top-right, 3 bottom-left, 4 bottom-right. */
const Quarters = ({ q }: { q: readonly [string, string, string, string] }) => (
  <>
    <rect x="-10" y="-12" width="10" height="12" fill={q[0]} />
    <rect x="0" y="-12" width="10" height="12" fill={q[1]} />
    <rect x="-10" y="0" width="10" height="12" fill={q[2]} />
    <rect x="0" y="0" width="10" height="12" fill={q[3]} />
  </>
)

/** Small heart for the semé of the Danish arms. */
const Heart = ({ x, y }: { x: number; y: number }) => (
  <path
    transform={`translate(${x} ${y})`}
    fill={RED}
    d="M0 0.8 L-0.8 0 C-1.2 -0.5 -0.6 -1 0 -0.5 C0.6 -1 1.2 -0.5 0.8 0 Z"
  />
)

/** Arms of Portugal, as set over the Spanish arms after 1580. */
const portugal = (
  <>
    <Field fill={RED} />
    <path d="M-6.5 -8.5 H6.5 V0 C6.5 4.5 3.3 7 0 8 C-3.3 7 -6.5 4.5 -6.5 0 Z" fill={WHITE} />
    {[
      [0, -4.6],
      [-3, -0.6],
      [0, -0.6],
      [3, -0.6],
      [0, 3.4],
    ].map(([x = 0, y = 0]) => (
      <rect key={`${x} ${y}`} x={x - 1} y={y - 1.4} width="2" height="2.8" rx="0.6" fill={BLUE} />
    ))}
  </>
)

/**
 * Arms of each state around 1600, after the armorials of the time,
 * redrawn in simplified form so they read even at map size. Every state
 * has its own arms: no two share field and charge.
 */
const CHARGES = {
  // Philip II–III: Castile and León quarterly, Portugal in the centre (1580–1640).
  spain: (
    <>
      <Quarters q={[RED, WHITE, WHITE, RED]} />
      <Castle x={-5} y={-5.6} s={1.05} />
      <LionRampant x={5} y={-5.8} s={0.5} fill={PURPLE} />
      <LionRampant x={-5} y={5.2} s={0.5} fill={PURPLE} />
      <Castle x={5} y={5} s={1.05} />
      <Inescutcheon id="portugal" x={0} y={-0.4} s={0.32}>
        {portugal}
      </Inescutcheon>
    </>
  ),
  // France moderne: azure, three fleurs-de-lis or.
  france: (
    <>
      <Field fill={BLUE} />
      <Lily x={-4.6} y={-5.2} s={1.15} />
      <Lily x={4.6} y={-5.2} s={1.15} />
      <Lily x={0} y={3.6} s={1.15} />
    </>
  ),
  // Tudor royal arms: France moderne quartered with England.
  england: (
    <>
      <Quarters q={[BLUE, RED, RED, BLUE]} />
      <Lily x={-7.4} y={-8.4} s={0.55} />
      <Lily x={-2.6} y={-8.4} s={0.55} />
      <Lily x={-5} y={-3.6} s={0.55} />
      <Lily x={2.6} y={3.6} s={0.55} />
      <Lily x={7.4} y={3.6} s={0.55} />
      <Lily x={5} y={8} s={0.55} />
      {[-9, -5.8, -2.6].map((y) => (
        <LionPassant key={`a${y}`} x={5} y={y} s={0.42} />
      ))}
      {[3, 6.2, 9].map((y) => (
        <LionPassant key={`b${y}`} x={-4.6} y={y} s={y > 8 ? 0.34 : 0.42} />
      ))}
    </>
  ),
  // Or, a lion rampant within a double tressure flory-counter-flory gules.
  scotland: (
    <>
      <Field fill={GOLD} />
      <path d={SHIELD} transform="scale(0.8)" fill="none" stroke={RED} strokeWidth="0.75" />
      <path d={SHIELD} transform="scale(0.69)" fill="none" stroke={RED} strokeWidth="0.85" />
      {[
        [0, -8.9],
        [-7.4, -4],
        [7.4, -4],
        [-6.4, 3.8],
        [6.4, 3.8],
      ].map(([x = 0, y = 0]) => (
        <Lily key={`${x} ${y}`} x={x} y={y} s={0.32} fill={RED} />
      ))}
      <LionRampant x={-0.3} y={0.2} s={0.68} fill={RED} />
    </>
  ),
  // Or, the double-headed eagle sable, Austria (gules, a fess argent) on its breast.
  empire: (
    <>
      <Field fill={GOLD} />
      <Eagle heads={2} x={0} y={0.8} s={1.15} />
      <Crown x={0} y={-9.6} s={0.5} />
      <Inescutcheon id="austria" x={0} y={0.2} s={0.19}>
        <Field fill={RED} />
        <rect x="-10" y="-4" width="20" height="8" fill={WHITE} />
      </Inescutcheon>
    </>
  ),
  // The Cross of Burgundy, the ragged saltire gules of the Habsburg Low Countries.
  spanishNetherlands: (
    <>
      <Field fill={WHITE} />
      <g stroke={RED} strokeLinecap="round" fill="none">
        <path d="M-7.6 -9.6 L7.2 7.8 M7.6 -9.6 L-7.2 7.8" strokeWidth="2.2" />
        <path
          d="M-5.3 -7.9 l-1 0.8 M-3.1 -5.3 l1 -0.8 M-1.2 -3 l-1 0.8 M1.2 -3 l1 0.8 M3.1 -5.3 l-1 -0.8 M5.3 -7.9 l1 0.8 M-1.6 0.9 l-1 -0.8 M1.6 0.9 l1 -0.8 M-3.5 3.2 l1 0.8 M3.5 3.2 l-1 0.8 M-5.4 5.5 l-1 -0.8 M5.4 5.5 l1 -0.8"
          strokeWidth="1.3"
        />
      </g>
    </>
  ),
  // Generality arms: gules, a lion or, crowned, holding a sword and a sheaf of seven arrows.
  dutchRepublic: (
    <>
      <Field fill={RED} />
      <LionRampant x={0.6} y={1} s={0.66} />
      <Crown x={-0.4} y={-6.6} s={0.42} />
      <path d="M-3.8 -3.4 L-7.8 -9.2" stroke={WHITE} strokeWidth="0.8" strokeLinecap="round" />
      <path d="M-4.6 -3.6 L-3 -4.8" stroke={GOLD} strokeWidth="0.7" />
      <g stroke={GOLD} strokeWidth="0.45" strokeLinecap="round">
        {[-1.4, -0.9, -0.45, 0, 0.45, 0.9, 1.4].map((d) => (
          <path key={d} d={`M${-3.6 + d * 0.4} -1.2 L${-6.4 + d * 1.4} 3.6`} />
        ))}
      </g>
    </>
  ),
  // Sigismund III Vasa: Poland and Lithuania quarterly, the Vasa sheaf in the centre.
  poland: (
    <>
      <Field fill={RED} />
      <Eagle heads={1} fill={WHITE} x={-5} y={-5.4} s={0.6} />
      <Eagle heads={1} fill={WHITE} x={5} y={5} s={0.6} />
      {/* Lithuania: the Pogoń, a mounted knight with raised sword. */}
      {[
        [5, -5.6],
        [-5, 4.8],
      ].map(([x = 0, y = 0]) => (
        <Rider key={`${x}`} x={x} y={y} s={0.62} />
      ))}
      <path d="M0 -12 V12 M-10 0 H10" stroke={BLACK} strokeWidth="0.35" opacity="0.5" />
      <Inescutcheon id="vasa" x={0} y={-0.2} s={0.26}>
        <Field fill={BLUE} />
        <path d="M-10 -2 L10 -8 V-3 L-10 3 Z" fill={WHITE} />
        <path d="M-10 3 L10 -3 V2 L-10 8 Z" fill={RED} />
        <g fill={GOLD}>
          <path d="M-1.4 -8 L1.4 -8 L0.8 0 L3.4 7 L-3.4 7 L-0.8 0 Z" />
          <rect x="-2.8" y="-1.2" width="5.6" height="2" />
        </g>
      </Inescutcheon>
    </>
  ),
  // The Sultan bore no European arms; Western armorials gave him vert, three crescents argent.
  ottoman: (
    <>
      <Field fill={GREEN} />
      <Crescent x={-4.6} y={-5.4} s={1.05} field={GREEN} />
      <Crescent x={4.4} y={-5.4} s={1.05} field={GREEN} />
      <Crescent x={-0.2} y={3.6} s={1.05} field={GREEN} />
    </>
  ),
  // Azure, the winged lion of St Mark or, haloed, with the open Gospel.
  venice: (
    <>
      <Field fill={BLUE} />
      <circle cx="-5.4" cy="-3.8" r="2.4" fill="none" stroke={GOLD} strokeWidth="0.7" />
      <path
        d="M-0.6 -2.8 C0.6 -7.6 4.2 -9.2 8 -8.6 C6 -7.4 6.6 -6.6 5 -5.8 C6.2 -5.4 5.6 -4.4 4.4 -4 C5 -3.4 4 -2.6 2.6 -2.4 Z"
        fill={GOLD}
      />
      <LionPassant x={0} y={1} s={1.2} />
      <rect
        x="-8.4"
        y="3.4"
        width="3.4"
        height="2.6"
        fill={WHITE}
        stroke={GOLD}
        strokeWidth="0.4"
      />
      <path d="M-6.7 3.4 V6" stroke={GOLD} strokeWidth="0.3" />
    </>
  ),
  // Gules, the keys of St Peter in saltire, or and argent, under the papal tiara.
  papalStates: (
    <>
      <Field fill={RED} />
      <g strokeLinecap="round" fill="none" strokeWidth="1.3">
        <path d="M-5.6 7 L5 -4.6" stroke={WHITE} />
        <circle cx="-6.2" cy="7.6" r="1.6" stroke={WHITE} strokeWidth="0.9" />
        <path d="M4 -3.6 L5.4 -2.2 M3 -2.6 L4.2 -1.4" stroke={WHITE} strokeWidth="0.9" />
        <path d="M5.6 7 L-5 -4.6" stroke={GOLD} />
        <circle cx="6.2" cy="7.6" r="1.6" stroke={GOLD} strokeWidth="0.9" />
        <path d="M-4 -3.6 L-5.4 -2.2 M-3 -2.6 L-4.2 -1.4" stroke={GOLD} strokeWidth="0.9" />
      </g>
      <g transform="translate(0 -6.4)">
        <path d="M-2.6 2.4 C-2.8 -0.6 -1.8 -3.2 0 -3.6 C1.8 -3.2 2.8 -0.6 2.6 2.4 Z" fill={WHITE} />
        <path d="M-2.7 1.6 H2.7 M-2.4 -0.2 H2.4 M-1.7 -2 H1.7" stroke={GOLD} strokeWidth="0.6" />
        <circle cx="0" cy="-4" r="0.6" fill={GOLD} />
      </g>
    </>
  ),
  // Argent, a cross gules: the cross of St George of the Republic of Genoa.
  genoa: (
    <>
      <Field fill={WHITE} />
      <path d="M0 -12 V12 M-10 -1.5 H10" stroke={RED} strokeWidth="4" />
    </>
  ),
  // Or, three lions passant azure, semé of hearts gules.
  denmark: (
    <>
      <Field fill={GOLD} />
      {[
        [-7, -10.2],
        [-2.4, -10.4],
        [3, -10.2],
        [7.6, -9.6],
        [-7.6, -4.4],
        [7.4, -3.4],
        [-6.6, 1.8],
        [6.8, 2.8],
        [-3.8, 7.6],
        [3.6, 8],
        [0.2, -4.2],
        [0.6, 1.8],
      ].map(([x = 0, y = 0]) => (
        <Heart key={`${x} ${y}`} x={x} y={y} />
      ))}
      {[-6.4, -0.6, 5].map((y, i) => (
        <LionPassant key={y} x={0} y={y} s={i === 2 ? 0.66 : 0.78} fill={BLUE} />
      ))}
    </>
  ),
  // Azure, three crowns or: the Three Crowns of Sweden.
  sweden: (
    <>
      <Field fill={BLUE} />
      <Crown x={-4.6} y={-5.4} s={1.05} />
      <Crown x={4.6} y={-5.4} s={1.05} />
      <Crown x={0} y={3.6} s={1.05} />
    </>
  ),
  // The Saadi sultans bore no arms; the plain red royal banner of Morocco stands in.
  morocco: <Field fill={RED} />,

  /*
   * Beyond Europe few states bore arms in the European sense. Where a state
   * had a known royal sign (a beast, a seal, a banner) it is drawn here on a
   * shield so the map reads the same everywhere. Where no sign of the time is
   * known, a plain banner with a simple sign of the land stands in; those are
   * marked "stand-in" below.
   */

  // The Tsar's seal (Feodor I, Boris Godunov): the double-headed eagle or,
  // crowned, St George slaying the dragon on its breast.
  muscovy: (
    <>
      <Field fill={RED} />
      <Eagle heads={2} fill={GOLD} beak={BLACK} x={0} y={1.2} s={1.15} />
      <Crown x={0} y={-9.4} s={0.5} />
      <Inescutcheon id="moscow" x={0} y={0.4} s={0.24}>
        <Field fill={RED} />
        <Rider x={0} y={1} s={1.3} cloak={WHITE} />
      </Inescutcheon>
    </>
  ),
  // Shah Abbas I: the lion with the sun rising over its back, on green.
  safavid: (
    <>
      <Field fill={GREEN} />
      <Sun x={1} y={-3.6} s={0.95} />
      <LionPassant x={-0.4} y={2.6} s={1.05} />
    </>
  ),
  // Akbar's sun (the shamsa of the Mughal court); stand-in field colour.
  mughal: (
    <>
      <Field fill={RED} />
      <Sun x={0} y={-0.8} s={1.4} />
    </>
  ),
  // Stand-in: a clan tamga of the steppe on a blue banner.
  nogai: (
    <>
      <Field fill={BLUE} />
      <Tamga shape="fork" fill={GOLD} x={0} y={-0.6} />
    </>
  ),
  // Stand-in: a clan tamga of the steppe.
  kazakh: (
    <>
      <Field fill={SLATE} />
      <Tamga shape="ring" x={0} y={-1} />
    </>
  ),
  // Stand-in: crescent and star of a Muslim khanate.
  khiva: (
    <>
      <Field fill={WHITE} />
      <Crescent x={-1} y={-1} s={1.6} fill={GREEN} field={WHITE} />
      <Star x={3.2} y={-1.4} s={0.6} fill={GREEN} />
    </>
  ),
  // Stand-in: a crescent of a Muslim khanate.
  bukhara: (
    <>
      <Field fill={PURPLE} />
      <Crescent x={-0.6} y={-1} s={1.7} fill={GOLD} field={PURPLE} />
    </>
  ),
  // Stand-in: the fish standard of the Indian courts.
  ahmadnagar: (
    <>
      <Field fill={GREEN} />
      <Fish x={-0.6} y={-1} s={1.25} />
    </>
  ),
  // Stand-in: a diamond, for the Golconda mines.
  golconda: (
    <>
      <Field fill={RED} />
      <Diamond x={0} y={-1} s={1.3} />
    </>
  ),
  // Stand-in: crescent over a sword of a Deccan sultanate.
  bijapur: (
    <>
      <Field fill={SLATE} />
      <Sword x={0} y={1.6} s={0.75} fill={GOLD} />
      <Crescent x={-0.4} y={-6.4} s={0.85} field={SLATE} />
    </>
  ),
  // The royal sign of Vijayanagara: the boar (varaha) with sun, moon and dagger.
  vijayanagara: (
    <>
      <Field fill={RED} />
      <Boar x={0} y={-0.4} s={1.05} />
      <Sun x={-5.4} y={-7.4} s={0.4} />
      <Crescent x={5.2} y={-7.4} s={0.6} fill={GOLD} field={RED} />
      <path d="M-4.4 6.6 H4 L5 7.2 L4 7.8 H-4.4 Z" fill={WHITE} />
    </>
  ),
  // The lion banner of the Sinhalese kings: a lion passant holding a sword, within a border.
  kandy: (
    <>
      <Field fill={MAROON} />
      <path d={SHIELD} transform="scale(0.84)" fill="none" stroke={GOLD} strokeWidth="1.2" />
      <LionPassant x={0.6} y={1.6} s={0.95} />
      <path d="M-5 -0.6 L-6.4 -6" stroke={WHITE} strokeWidth="0.8" strokeLinecap="round" />
    </>
  ),
  // Stand-in: the endless knot, a Buddhist sign of Tibet.
  tibet: (
    <>
      <Field fill={MAROON} />
      <EndlessKnot x={0} y={-0.6} s={1.05} />
    </>
  ),
  // Stand-in: a clan tamga of the Chagatai khans.
  yarkent: (
    <>
      <Field fill={GOLD} />
      <Tamga shape="trident" fill={MAROON} x={0} y={-0.6} />
    </>
  ),
  // The tug, the white standard of the Mongol khans.
  mongols: (
    <>
      <Field fill={BLUE} />
      <Tug x={0} y={0} />
    </>
  ),
  // The Ming imperial dragon on yellow.
  ming: (
    <>
      <Field fill={GOLD} />
      <Dragon x={0} y={-0.4} />
    </>
  ),
  // The Joseon throne screen: sun, moon and five peaks over the waves.
  joseon: (
    <>
      <Field fill={BLUE} />
      <FivePeaks />
    </>
  ),
  // The red sun on white, flown by Japanese ships of the time.
  japan: (
    <>
      <Field fill={WHITE} />
      <circle cx="0" cy="-1" r="5.4" fill={RED} />
    </>
  ),
  // Stand-in: the imperial yellow of the Lê court within a red border.
  daiViet: (
    <>
      <Field fill={GOLD} />
      <path d={SHIELD} transform="scale(0.8)" fill="none" stroke={RED} strokeWidth="3" />
    </>
  ),
  // The white elephant with three heads under the royal parasol: "a million elephants".
  lanXang: (
    <>
      <Field fill={RED} />
      <Parasol x={0.6} y={-6} s={0.9} />
      <Elephant x={0.6} y={2} s={1.05} />
    </>
  ),
  // Stand-in: the Preah Khan, the sacred sword of the Khmer kings.
  cambodia: (
    <>
      <Field fill={PURPLE} />
      <Sword x={0} y={0} s={1.05} fill={GOLD} />
    </>
  ),
  // Garuda, the royal seal of the kings of Ayutthaya.
  ayutthaya: (
    <>
      <Field fill={GOLD} />
      <Garuda x={0} y={1.4} s={1.05} />
    </>
  ),
  // The hintha, the sacred goose of Pegu, capital of the Toungoo kings.
  toungoo: (
    <>
      <Field fill={BLUE} />
      <Hintha x={-1} y={0.6} s={1.1} />
    </>
  ),
  // Aceh's war banner: crescent and star over a sword, white on red.
  aceh: (
    <>
      <Field fill={RED} />
      <Crescent x={-1} y={-4.4} s={1.2} field={RED} />
      <Star x={3} y={-4.8} s={0.55} />
      <path
        d="M-6.4 4 H5 L6.8 4.6 L5 5.2 H-6.4 Z M-6 3 V6.2"
        fill={WHITE}
        stroke={WHITE}
        strokeWidth="0.5"
      />
    </>
  ),
  // Stand-in: the kris, the weapon of the Malay princes.
  johor: (
    <>
      <Field fill={WHITE} />
      <Kris x={0} y={0} s={1.05} />
    </>
  ),
  // Stand-in: a kris of the Javanese sultanate.
  banten: (
    <>
      <Field fill={GREEN} />
      <Kris x={0} y={0} s={1.05} fill={WHITE} />
    </>
  ),
  // Stand-in: red over white, the colours Mataram took from Majapahit.
  mataram: (
    <>
      <Field fill={WHITE} />
      <rect x="-10" y="-12" width="20" height="11" fill={RED} />
    </>
  ),
  // The royal parasol (payung) of the sultans of Brunei, on their yellow.
  brunei: (
    <>
      <Field fill={GOLD} />
      <Payung x={0} y={-1} s={1.05} />
    </>
  ),
  // Stand-in: kris under a crescent, of the Mindanao sultanate.
  maguindanao: (
    <>
      <Field fill={GOLD} />
      <Kris x={0} y={2} s={0.8} fill={BLACK} />
      <Crescent x={-0.6} y={-6.6} s={0.9} fill={BLACK} field={GOLD} />
    </>
  ),
  // The goheba, the two-headed bird of the sultans of Ternate.
  ternate: (
    <>
      <Field fill={BLUE} />
      <Eagle heads={2} fill={GOLD} beak={WHITE} x={0} y={0.6} s={1.1} />
    </>
  ),
  // The Lion of Judah of the Solomonic emperors, crowned, bearing the cross.
  ethiopia: (
    <>
      <Field fill={GREEN} />
      <LionPassant x={0} y={2.4} s={1.05} />
      <Crown x={-2.6} y={-3.2} s={0.42} />
      <path
        d="M-3 1 L-6.2 -8.4 M-7.4 -6.6 H-4.6 M-6.6 -9.6 L-5.8 -7.2"
        stroke={GOLD}
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </>
  ),
  // The Blue Sultanate (al-Saltana al-Zarqa) of Sennar: stand-in crescent on blue.
  funj: (
    <>
      <Field fill={BLUE} />
      <Crescent x={-0.6} y={-1} s={1.7} field={BLUE} />
    </>
  ),
  // Stand-in: a white star on a plain banner.
  ajuran: (
    <>
      <Field fill={WHITE} />
      <Star x={0} y={-1} s={1.7} fill={BLUE} />
    </>
  ),
  // Stand-in: the horse of the armoured cavalry of Bornu.
  bornu: (
    <>
      <Field fill={GREEN} />
      <Horse x={0} y={-1} s={1.1} />
    </>
  ),
  // Stand-in: a gold disc, for the gold of the Mali mansas.
  mali: (
    <>
      <Field fill={MAROON} />
      <circle cx="0" cy="-1" r="4.6" fill={GOLD} />
    </>
  ),
  // The double axe of Shango, god of the Oyo kings.
  oyo: (
    <>
      <Field fill={RED} />
      <DoubleAxe x={0} y={-0.8} />
    </>
  ),
  // The leopard, the beast of the Oba of Benin.
  benin: (
    <>
      <Field fill={RED} />
      <Leopard x={0} y={0} s={1.1} />
    </>
  ),
  // Arms granted to Afonso I (1512), simplified: gules, five swords;
  // in chief the cross between two scallop shells.
  kongo: (
    <>
      <Field fill={RED} />
      <rect x="-10" y="-12" width="20" height="7" fill={BLUE} />
      <path d="M0 -11 V-6 M-2 -8.8 H2" stroke={WHITE} strokeWidth="1.1" />
      <Shell x={-5.4} y={-8.6} s={0.8} />
      <Shell x={5.4} y={-8.6} s={0.8} />
      <Sword x={-5.4} y={2.4} s={0.5} fill={GOLD} />
      <Sword x={5.4} y={2.4} s={0.5} fill={GOLD} />
      <Sword x={0} y={0.4} s={0.5} fill={GOLD} />
      <Sword x={-2.8} y={6.8} s={0.4} fill={GOLD} />
      <Sword x={2.8} y={6.8} s={0.4} fill={GOLD} />
    </>
  ),
  // Stand-in: the double iron bell, a sign of chiefly rank in Ndongo.
  ndongo: (
    <>
      <Field fill={BLACK} />
      <Bells x={0} y={0} s={1.1} />
    </>
  ),
  // Stand-in: the soapstone bird of Great Zimbabwe, the old seat of the Shona kings.
  mutapa: (
    <>
      <Field fill={GOLD} />
      <StoneBird x={0} y={-1} s={1.05} />
    </>
  ),
} as const satisfies Record<StateId, ReactNode>

type CoatOfArmsProps = { stateId: StateId; x: number; y: number; size: number }

/**
 * Arms of a state around 1600, drawn for this map. `size` is the
 * shield's height in map units; (x, y) is its centre.
 */
export const CoatOfArms = ({ stateId, x, y, size }: CoatOfArmsProps) => {
  const clipId = `arms-${stateId}`
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 24})`} pointerEvents="none">
      <clipPath id={clipId}>
        <path d={SHIELD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <path d={SHIELD} fill={WHITE} />
        {CHARGES[stateId]}
      </g>
      <path d={SHIELD} fill="none" stroke={MAP_INK.brown} strokeWidth="1.2" />
    </g>
  )
}
