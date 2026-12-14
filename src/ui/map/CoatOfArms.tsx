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
        <g key={`${x}`} transform={`translate(${x} ${y}) scale(0.62)`} fill={WHITE}>
          <path d="M-5.4 -0.8 L-4 -2.6 L-2.6 -2.2 L-2 -1.2 L3 -1.2 L4.6 -2.4 L5.4 -1.6 L4.2 -0.6 L4 1.2 L5.6 3.6 L4.6 3.8 L3 1.8 L-1 1.8 L-2.6 3.8 L-3.6 3.6 L-2.2 1.2 L-2.6 -0.4 L-4.4 -0.2 Z" />
          <path d="M-0.6 -1.4 L-0.2 -4 L1 -4.4 L1.6 -3.4 L1.2 -1.2 Z" />
          <path d="M-0.4 -3.6 L-3.4 -6.4" stroke={WHITE} strokeWidth="0.7" strokeLinecap="round" />
          <circle cx="1.6" cy="-2.2" r="1.1" fill={BLUE} />
        </g>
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
} as const satisfies Partial<Record<StateId, ReactNode>>

const chargesOf = (stateId: StateId): ReactNode | undefined =>
  (CHARGES as Partial<Record<StateId, ReactNode>>)[stateId]

type CoatOfArmsProps = { stateId: StateId; x: number; y: number; size: number }

/**
 * Arms of a state around 1600, drawn for this map. `size` is the
 * shield's height in map units; (x, y) is its centre.
 */
export const CoatOfArms = ({ stateId, x, y, size }: CoatOfArmsProps) => {
  const charges = chargesOf(stateId)
  if (charges === undefined) return null
  const clipId = `arms-${stateId}`
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 24})`} pointerEvents="none">
      <clipPath id={clipId}>
        <path d={SHIELD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <path d={SHIELD} fill={WHITE} />
        {charges}
      </g>
      <path d={SHIELD} fill="none" stroke={MAP_INK.brown} strokeWidth="1.2" />
    </g>
  )
}
