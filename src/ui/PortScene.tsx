import { useState, type KeyboardEvent, type ReactNode } from 'react'
import type { PortId } from '../data/ports.ts'
import { BuildingShape } from './PortVignette.tsx'
import { buildingsOf } from './townSkyline.ts'
import { QuayPalms, SceneExtras, SkyLife } from './SceneExtras.tsx'
import { HILL_PATHS, SCENE_LOOKS, type SceneLook } from './sceneLooks.ts'

/** The places a captain can walk to from the quay. */
export type PlaceId = 'tavern' | 'market' | 'bank' | 'workshops' | 'shipyard' | 'harbour'

export type PlaceInfo = {
  label: string
  /** Shut places are drawn but can't be entered; the note says why. */
  isOpen: boolean
  note?: string
}

export type Places = Record<PlaceId, PlaceInfo>

type PortSceneProps = {
  portId: PortId
  places: Places
  onPick: (place: PlaceId) => void
}

const INK = '#2f1e0f'
const PAPER = '#f4e9cc'
const PLASTER = '#ecdfbf'
const STONE = '#d8c39a'
const STONE_DARK = '#b89a68'
const ROOF = '#9a5a32'
const TIMBER = '#6b3f1d'
const SEA = '#9fb0a6'
const SEA_DARK = '#7f948b'
const OLIVE = '#6b7a3a'

const QUAY = 385

/** Where each place's name hangs above it, in scene units. */
const LABEL_AT = {
  tavern: { x: 128, y: 102 },
  market: { x: 400, y: 150 },
  bank: { x: 546, y: 196 },
  workshops: { x: 655, y: 92 },
  shipyard: { x: 905, y: 268 },
  harbour: { x: 392, y: 458 },
} as const satisfies Record<PlaceId, { x: number; y: number }>

/** Drawing order: buildings at the back, the ship in the foreground. */
const PLACE_ORDER = [
  'tavern',
  'market',
  'bank',
  'workshops',
  'shipyard',
  'harbour',
] as const satisfies readonly PlaceId[]

/** The harbour as one engraved picture: the player chooses where to go by clicking a building. */
export const PortScene = ({ portId, places, onPick }: PortSceneProps) => {
  const [hovered, setHovered] = useState<PlaceId | undefined>(undefined)
  const look = SCENE_LOOKS[portId]

  return (
    <svg
      viewBox="0 0 1000 500"
      className="block h-auto w-full select-none"
      role="group"
      aria-label="Порт: куди піти"
    >
      <SceneDefs look={look} />
      <Backdrop portId={portId} look={look} />
      {PLACE_ORDER.map((place) => (
        <Hotspot
          key={place}
          place={place}
          info={places[place]}
          isHovered={hovered === place}
          onHover={setHovered}
          onPick={onPick}
        >
          {drawingOf(place, look)}
        </Hotspot>
      ))}
      {PLACE_ORDER.map((place) => (
        <Ribbon
          key={place}
          {...LABEL_AT[place]}
          text={places[place].label}
          note={places[place].isOpen ? undefined : (places[place].note ?? 'скоро')}
          isHovered={hovered === place}
        />
      ))}
      <rect width="1000" height="500" fill="url(#scene-vignette)" pointerEvents="none" />
    </svg>
  )
}

type HotspotProps = {
  place: PlaceId
  info: PlaceInfo
  isHovered: boolean
  onHover: (place: PlaceId | undefined) => void
  onPick: (place: PlaceId) => void
  children: ReactNode
}

const Hotspot = ({ place, info, isHovered, onHover, onPick, children }: HotspotProps) => {
  const pick = () => {
    if (info.isOpen) onPick(place)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    pick()
  }
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={info.isOpen ? info.label : `${info.label} (${info.note ?? 'скоро'})`}
      aria-disabled={!info.isOpen}
      data-place={place}
      onClick={pick}
      onKeyDown={onKeyDown}
      onMouseEnter={() => onHover(place)}
      onMouseLeave={() => onHover(undefined)}
      onFocus={() => onHover(place)}
      onBlur={() => onHover(undefined)}
      filter={info.isOpen ? (isHovered ? 'url(#scene-glow)' : undefined) : 'url(#scene-shut)'}
      className="outline-none transition-opacity duration-200"
      stroke={INK}
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </g>
  )
}

type RibbonProps = {
  x: number
  y: number
  text: string
  note: string | undefined
  isHovered: boolean
}

/** A little parchment banner with the place's name, like a cartouche on a town view. */
const Ribbon = ({ x, y, text, note, isHovered }: RibbonProps) => {
  const caption = note ? `${text} · ${note}` : text
  const half = caption.length * 5.4 + 18
  const height = 30
  const top = y - height / 2
  return (
    <g pointerEvents="none" opacity={note && !isHovered ? 0.75 : 1}>
      <path
        d={`M${x - half - 14} ${top + 4} L${x - half} ${top + 4} L${x - half} ${top + height + 4} L${x - half - 14} ${top + height + 4} L${x - half - 7} ${top + height / 2 + 4} Z
            M${x + half + 14} ${top + 4} L${x + half} ${top + 4} L${x + half} ${top + height + 4} L${x + half + 14} ${top + height + 4} L${x + half + 7} ${top + height / 2 + 4} Z`}
        fill={STONE_DARK}
        stroke={INK}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <rect
        x={x - half}
        y={top}
        width={half * 2}
        height={height}
        rx="2"
        fill={isHovered && !note ? '#fbf3dc' : PAPER}
        stroke={INK}
        strokeWidth={isHovered ? 1.8 : 1.1}
      />
      <text
        x={x}
        y={y + 6}
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="17"
        fontWeight={isHovered ? 700 : 600}
        fontStyle={note ? 'italic' : 'normal'}
        fill={note ? '#6b5a44' : INK}
      >
        {caption}
      </text>
    </g>
  )
}

const SceneDefs = ({ look }: { look: SceneLook }) => (
  <defs>
    <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={look.sky[0]} />
      <stop offset="1" stopColor={look.sky[1]} />
    </linearGradient>
    <clipPath id="scene-hill-clip">
      <path d={HILL_PATHS[look.hills]} />
    </clipPath>
    <linearGradient id="scene-sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={SEA} />
      <stop offset="1" stopColor={SEA_DARK} />
    </linearGradient>
    <radialGradient id="scene-vignette" cx="0.5" cy="0.5" r="0.75">
      <stop offset="0.6" stopColor="#3a2410" stopOpacity="0" />
      <stop offset="1" stopColor="#3a2410" stopOpacity="0.35" />
    </radialGradient>
    <pattern id="scene-cobbles" width="22" height="10" patternUnits="userSpaceOnUse">
      <path
        d="M0 10 H22 M11 0 V5 M0 5 H22 M5 5 V10 M16 5 V10"
        stroke={INK}
        strokeWidth="0.5"
        opacity="0.25"
        fill="none"
      />
    </pattern>
    <pattern id="scene-bricks" width="16" height="8" patternUnits="userSpaceOnUse">
      <path
        d="M0 8 H16 M0 4 H16 M8 0 V4 M0 4 V8"
        stroke={INK}
        strokeWidth="0.5"
        opacity="0.3"
        fill="none"
      />
    </pattern>
    <pattern
      id="scene-hatch"
      width="5"
      height="5"
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(35)"
    >
      <path d="M0 0 V5" stroke={INK} strokeWidth="0.6" opacity="0.35" />
    </pattern>
    {/* Shut places fade to the colour of old ink. */}
    <filter id="scene-shut">
      <feColorMatrix type="saturate" values="0.25" />
    </filter>
    {/* A warm lamp-light halo traced around the shape under the pointer. */}
    <filter id="scene-glow" x="-10%" y="-10%" width="120%" height="120%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="grown" />
      <feGaussianBlur in="grown" stdDeviation="3.5" result="soft" />
      <feFlood floodColor="#fff1c2" floodOpacity="0.95" />
      <feComposite in2="soft" operator="in" result="halo" />
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="halo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
)

/** Sky, hills, the town behind the quay, the quay itself and the sea: none of it clickable. */
const Backdrop = ({ portId, look }: { portId: PortId; look: SceneLook }) => (
  <g pointerEvents="none">
    <rect width="1000" height="500" fill="url(#scene-sky)" />
    <g stroke={INK} strokeWidth="0.8" opacity="0.12">
      {Array.from({ length: 22 }, (_, i) => (
        <path key={i} d={`M860 60 L${i * 48 - 40} -20`} />
      ))}
    </g>
    <SkyLife />
    <path
      d={HILL_PATHS[look.hills]}
      fill={look.hillColor}
      stroke={INK}
      strokeWidth="0.9"
      opacity="0.6"
    />
    <path d={HILL_PATHS[look.hills]} fill="url(#scene-hatch)" opacity="0.5" />
    <SceneExtras extras={look.extras} />
    <g transform="translate(-160 178) scale(1.9)" stroke={INK} strokeWidth="0.45" opacity="0.7">
      {buildingsOf(portId).map((building) => (
        <BuildingShape key={building.x} {...building} />
      ))}
    </g>
    <rect
      x="0"
      y="300"
      width="1000"
      height={QUAY - 300 + 6}
      fill={STONE}
      stroke={INK}
      strokeWidth="0.9"
    />
    <rect x="0" y="300" width="1000" height={QUAY - 300 + 6} fill="url(#scene-cobbles)" />
    {look.extras.includes('palms') && <QuayPalms />}
    <rect
      x="0"
      y={QUAY + 6}
      width="1000"
      height="14"
      fill={STONE_DARK}
      stroke={INK}
      strokeWidth="1"
    />
    <path
      d={Array.from({ length: 25 }, (_, i) => `M${i * 42} ${QUAY + 6} V${QUAY + 20}`).join(' ')}
      stroke={INK}
      strokeWidth="0.6"
      opacity="0.5"
    />
    <rect x="0" y={QUAY + 20} width="1000" height={500 - QUAY - 20} fill="url(#scene-sea)" />
    <g fill="none" stroke={INK} strokeWidth="0.9" opacity="0.45">
      {WAVES.map(([x, y], i) => (
        <path
          key={i}
          className="map-wave"
          style={{ animationDelay: `${(i % 5) * 1.3}s` }}
          d={`M${x} ${y} q8 -4 16 0 t16 0`}
        />
      ))}
    </g>
  </g>
)

const WAVES = [
  [40, 430],
  [120, 470],
  [470, 440],
  [560, 482],
  [610, 432],
  [700, 462],
  [790, 438],
  [690, 490],
  [380, 494],
  [30, 488],
  [530, 418],
  [760, 486],
  [640, 470],
] as const

/** A half-timbered inn with an overhanging upper storey and a hanging sign. */
const Tavern = ({ look }: { look: SceneLook }) => (
  <g>
    <rect x="40" y="140" width="190" height="250" fill="transparent" stroke="none" />
    <rect x="50" y="300" width="160" height={QUAY - 300} fill={look.plaster} />
    <rect x="42" y="222" width="176" height="78" fill={look.plaster} />
    {look.isTimbered && <TavernTimbers />}
    <Roof shape={TAVERN_ROOFS[look.roofline]} fill={look.roof} />
    <TavernRest hasChimney={look.roofline !== 'flat'} />
  </g>
)

const TavernTimbers = () => (
  <>
    <path
      d="M42 222 H218 M42 300 H218 M50 300 V385 M210 300 V385 M42 222 V300 M218 222 V300"
      fill="none"
      strokeWidth="3"
      stroke={TIMBER}
    />
    <path
      d="M42 222 L86 300 M86 222 L42 300 M174 222 L218 300 M218 222 L174 300 M130 222 V300"
      fill="none"
      strokeWidth="2.2"
      stroke={TIMBER}
    />
  </>
)

/** A roof outline filled and hatched like an engraving. */
const Roof = ({ shape, fill }: { shape: string; fill: string }) => (
  <>
    <path d={shape} fill={fill} />
    <path d={shape} fill="url(#scene-hatch)" />
  </>
)

const TAVERN_ROOFS = {
  gable: 'M28 224 L130 132 L232 224 Z',
  stepped:
    'M36 224 V208 H50 V192 H64 V176 H78 V160 H92 V144 H106 V128 H154 V144 H168 V160 H182 V176 H196 V192 H210 V208 H224 V224 Z',
  flat: 'M34 224 V204 H226 V224 Z M38 204 V194 H52 V204 M66 204 V194 H80 V204 M94 204 V194 H108 V204 M122 204 V194 H136 V204 M150 204 V194 H164 V204 M178 204 V194 H192 V204 M206 204 V194 H220 V204',
} as const satisfies Record<SceneLook['roofline'], string>

/** Chimney, windows, door and the hanging sign: the same inn everywhere. */
const TavernRest = ({ hasChimney }: { hasChimney: boolean }) => (
  <g>
    {hasChimney && (
      <>
        <rect x="160" y="140" width="16" height="44" fill={STONE_DARK} />
        <g fill="#e9e1cf" stroke={INK} strokeWidth="0.8" opacity="0.8" className="port-smoke">
          <circle cx="170" cy="128" r="7" />
          <circle cx="180" cy="114" r="9" />
          <circle cx="194" cy="98" r="11" />
        </g>
      </>
    )}
    <rect x="96" y="246" width="22" height="30" fill="#8a7a5a" />
    <rect x="142" y="246" width="22" height="30" fill="#8a7a5a" />
    <path d="M107 246 V276 M96 261 H118 M153 246 V276 M142 261 H164" strokeWidth="0.8" />
    <rect x="66" y="320" width="30" height="26" fill="#8a7a5a" />
    <path d="M81 320 V346 M66 333 H96" strokeWidth="0.8" />
    <path d="M128 385 V338 Q143 320 158 338 V385 Z" fill={TIMBER} />
    <circle cx="152" cy="360" r="1.6" fill={INK} />
    {/* The sign: a tankard on a board swinging from an iron bracket. */}
    <path d="M218 262 H250 M218 278 L240 262" fill="none" strokeWidth="2" />
    <path d="M232 262 V268 M248 262 V268" strokeWidth="1" />
    <rect x="226" y="268" width="30" height="26" rx="2" fill={STONE} />
    <path d="M235 275 h10 v13 h-10 Z M245 278 q5 0 5 4 t-5 4" fill={PLASTER} strokeWidth="1" />
    <rect x="178" y="360" width="22" height="25" rx="4" fill={TIMBER} />
    <path d="M178 368 H200 M178 377 H200" strokeWidth="0.8" />
  </g>
)

/** An arcaded market hall with a bell gable, its stalls spilling out under awnings. */
const Market = ({ look }: { look: SceneLook }) => (
  <g>
    <rect x="280" y="160" width="240" height="230" fill="transparent" stroke="none" />
    {look.roofline === 'flat' ? (
      <>
        <path d="M400 202 V180" strokeWidth="1.2" />
        {look.hasCrescent ? (
          <path
            d="M400 172 a5 5 0 1 0 5 8 a4 4 0 1 1 -5 -8 Z"
            fill={STONE_DARK}
            strokeWidth="0.8"
          />
        ) : (
          <path d="M395 178 H405 M400 172 V184" strokeWidth="1.6" />
        )}
        <path d="M352 238 A48 40 0 0 1 448 238 Z" fill={look.roof} />
        <path d="M352 238 A48 40 0 0 1 448 238 Z" fill="url(#scene-hatch)" />
        <path d="M290 250 V236 H510 V250 Z" fill={look.plaster} />
      </>
    ) : (
      <>
        <path d="M396 196 V170 L400 158 L404 170 V196" fill={STONE_DARK} />
        <path className="port-flag" d="M400 140 L418 145 L400 150 Z" fill={OLIVE} strokeWidth="1" />
        <path d="M400 158 V140" strokeWidth="1" />
        <rect x="384" y="190" width="32" height="34" fill={look.plaster} />
        <path d="M392 224 V206 Q400 196 408 206 V224" fill="#8a7a5a" />
        <Roof shape="M286 250 L314 214 H486 L514 250 Z" fill={look.roof} />
      </>
    )}
    <rect x="294" y="250" width="212" height={QUAY - 250} fill={look.plaster} />
    <path d="M294 266 H506" strokeWidth="1" />
    {[0, 1, 2, 3].map((i) => {
      const x = 304 + i * 50
      return (
        <path key={i} d={`M${x} 385 V318 Q${x + 21} 290 ${x + 42} 318 V385 Z`} fill="#6e5a3e" />
      )
    })}
    {/* Striped awnings over the stalls. */}
    {[0, 1, 2].map((i) => {
      const x = 300 + i * 70
      return (
        <g key={i}>
          <path
            d={`M${x} 312 H${x + 60} L${x + 66} 334 H${x - 6} Z`}
            fill={i === 1 ? '#c9b98a' : '#b9694a'}
          />
          <path
            d={`M${x + 12} 312 L${x + 10.8} 334 M${x + 24} 312 L${x + 23.6} 334 M${x + 36} 312 L${x + 36.4} 334 M${x + 48} 312 L${x + 49.2} 334`}
            strokeWidth="4"
            stroke={i === 1 ? OLIVE : PLASTER}
          />
          <path d={`M${x} 312 H${x + 60} L${x + 66} 334 H${x - 6} Z`} fill="none" />
          <path d={`M${x - 2} 334 V385 M${x + 62} 334 V385`} strokeWidth="2" stroke={TIMBER} />
          <rect x={x - 4} y="356" width="68" height="7" fill={TIMBER} />
        </g>
      )
    })}
    {/* Goods on the counters and in front: sacks, a basket of fruit, crates. */}
    <path
      d="M304 356 q4 -14 12 -12 q8 -2 10 12 Z M330 356 q4 -12 10 -10 q7 -2 9 10 Z"
      fill="#d9c690"
    />
    <path d="M372 356 q12 -8 26 0 Z" fill="#a57b3f" />
    <circle cx="380" cy="350" r="3.4" fill="#b9694a" strokeWidth="0.8" />
    <circle cx="388" cy="349" r="3.4" fill="#c79a3a" strokeWidth="0.8" />
    <circle cx="384" cy="345" r="3.4" fill={OLIVE} strokeWidth="0.8" />
    <path d="M444 356 v-12 h18 v12 M466 356 v-9 h14 v9" fill="#c79a3a" />
    <rect x="324" y="368" width="22" height="17" fill={STONE_DARK} />
    <path d="M324 368 L346 385 M346 368 L324 385" strokeWidth="0.8" />
    <rect x="452" y="368" width="26" height="17" fill={STONE_DARK} />
    <path d="M452 376 H478" strokeWidth="0.8" />
  </g>
)

/** A tall gabled warehouse with a hoist, a distillery shed and barrels on the quay. */
const Workshops = ({ look }: { look: SceneLook }) => (
  <g>
    <rect x="578" y="96" width="237" height="294" fill="transparent" stroke="none" />
    <path d={WAREHOUSE_FRONTS[look.roofline]} fill={look.wall} />
    {look.isBrick && <path d={WAREHOUSE_FRONTS[look.roofline]} fill="url(#scene-bricks)" />}
    {look.roofline === 'gable' && (
      <path d="M572 200 L655 102 L738 200" fill="none" strokeWidth="3" />
    )}
    {look.roofline === 'flat' && (
      <path
        d={Array.from({ length: 11 }, (_, i) => `M${580 + i * 14} 132 v-10 h8 v10`).join(' ')}
        fill={look.wall}
      />
    )}
    {/* Loft doors stacked under the hoist beam. */}
    <path
      d="M655 120 V108 M655 122 H700 M694 122 V176"
      fill="none"
      strokeWidth="2.4"
      stroke={TIMBER}
    />
    <path d="M694 176 V214" strokeWidth="0.9" />
    <rect x="684" y="214" width="20" height="16" fill="#d9c690" />
    <rect x="642" y="140" width="26" height="30" fill={TIMBER} />
    <rect x="640" y="214" width="30" height="40" fill={TIMBER} />
    <rect x="640" y="272" width="30" height="40" fill={TIMBER} />
    <path d="M655 214 V254 M655 272 V312" strokeWidth="0.8" />
    <rect x="596" y="226" width="18" height="24" fill="#8a7a5a" />
    <rect x="596" y="282" width="18" height="24" fill="#8a7a5a" />
    <rect x="696" y="282" width="18" height="24" fill="#8a7a5a" />
    <path d="M626 385 V340 Q655 318 684 340 V385 Z" fill={TIMBER} />
    <path d="M655 330 V385" strokeWidth="0.9" />
    {/* Barrels: a pyramid of three by the door, one more rolling out. */}
    {(
      [
        [592, 371],
        [612, 371],
        [602, 352],
        [714, 371],
      ] as const
    ).map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <rect x={x - 9} y={y - 9} width="18" height="20" rx="5" fill="#9a6a3a" />
        <path d={`M${x - 9} ${y - 3} H${x + 9} M${x - 9} ${y + 5} H${x + 9}`} strokeWidth="0.9" />
      </g>
    ))}
    {/* A treadwheel crane on the quay edge, its jib over the water. */}
    <rect x="752" y="330" width="40" height="55" fill={STONE_DARK} />
    <path d="M748 330 L772 312 L796 330 Z" fill={ROOF} />
    <circle cx="772" cy="352" r="16" fill="none" strokeWidth="1.6" />
    <path d="M756 352 H788 M772 336 V368 M761 341 L783 363 M783 341 L761 363" strokeWidth="0.8" />
    <path d="M772 312 L812 250 M812 250 V300" fill="none" strokeWidth="2.6" stroke={TIMBER} />
    <path d="M812 300 V312" strokeWidth="0.9" />
    <rect x="804" y="312" width="16" height="12" fill="#d9c690" />
  </g>
)

/** A narrow stone counting-house with a pediment, columns and a gilt coin over the door. */
const Bank = () => (
  <g>
    <rect x="512" y="210" width="66" height="180" fill="transparent" stroke="none" />
    <rect x="519" y="248" width="54" height={QUAY - 248} fill={STONE} />
    <path d="M514 248 L546 222 L578 248 Z" fill={STONE_DARK} />
    <path d="M514 248 H578 M517 254 H575" strokeWidth="1.1" />
    <circle cx="546" cy="238" r="5" fill="#c99a3b" strokeWidth="1" />
    <path d="M546 235 V241" strokeWidth="0.8" />
    {/* Two columns framing the door. */}
    {[525, 559].map((x) => (
      <g key={x}>
        <rect x={x} y="262" width="8" height="112" fill={PLASTER} />
        <path d={`M${x - 2} 262 H${x + 10} M${x - 2} 374 H${x + 10}`} strokeWidth="1.4" />
      </g>
    ))}
    <rect x="537" y="276" width="18" height="16" fill="#8a7a5a" />
    <path d="M546 276 V292" strokeWidth="0.7" />
    <path d="M537 385 V322 Q546 312 555 322 V385 Z" fill={TIMBER} />
    <path d="M516 374 H576 V385 H516 Z" fill={STONE_DARK} />
  </g>
)

/** The warehouse front, ground to roof, for each roofline. */
const WAREHOUSE_FRONTS = {
  gable: 'M578 385 V200 L655 108 L732 200 V385 Z',
  stepped:
    'M578 385 V200 V184 H588 V168 H598 V152 H608 V136 H618 V120 H628 V104 H682 V120 H692 V136 H702 V152 H712 V168 H722 V184 H732 V385 Z',
  flat: 'M578 385 V132 H732 V385 Z',
} as const satisfies Record<SceneLook['roofline'], string>

/** A ship's frame rising on the slipway: ribs, scaffold and a stack of timber. */
const Shipyard = () => (
  <g>
    <rect x="830" y="270" width="170" height="210" fill="transparent" stroke="none" />
    <path d="M838 380 L1000 470 V500 H930 L838 400 Z" fill={STONE_DARK} />
    <path d="M846 384 L1000 468" strokeWidth="1" />
    <path
      d="M858 300 V398 M940 300 V444 M990 300 V470 M858 306 H990"
      fill="none"
      strokeWidth="2"
      stroke={TIMBER}
    />
    <path d="M864 404 Q920 470 996 470" fill="none" strokeWidth="3" stroke={TIMBER} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const x = 878 + i * 20
      const keel = 404 + ((x - 864) / 132) * 50
      return (
        <path
          key={i}
          d={`M${x} ${keel} Q${x - 26} ${keel - 30} ${x - 14} ${keel - 82} M${x} ${keel} Q${x + 22} ${keel - 30} ${x + 14} ${keel - 82}`}
          fill="none"
          strokeWidth="1.8"
          stroke="#7a4a22"
        />
      )
    })}
    <path d="M860 338 Q930 360 996 378" fill="none" strokeWidth="1.6" stroke="#7a4a22" />
    <g fill="#c49a62">
      <rect x="836" y="364" width="60" height="8" />
      <rect x="840" y="356" width="52" height="8" />
      <rect x="846" y="348" width="40" height="8" />
    </g>
  </g>
)

/** The player's own ship at the pier: click it to put to sea. */
const Harbour = () => (
  <g>
    <rect x="80" y="300" width="260" height="190" fill="transparent" stroke="none" />
    <rect x="250" y={QUAY + 6} width="38" height="80" fill="#a5845a" />
    <path
      d={Array.from({ length: 8 }, (_, i) => `M250 ${QUAY + 16 + i * 10} H288`).join(' ')}
      strokeWidth="0.7"
    />
    <path d="M256 471 V490 M282 471 V490" strokeWidth="2" stroke={TIMBER} />
    <g className="port-ship-bob">
      <path d="M96 440 H244 L232 476 Q170 486 112 476 Z" fill="#6b3f1d" />
      <path d="M96 440 L86 424 H124 V440 M244 440 L252 428 H222 V440" fill="#7a4a22" />
      <path d="M104 452 H238" strokeWidth="1" stroke="#c49a62" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={124 + i * 22}
          y="458"
          width="8"
          height="7"
          fill="#2f1e0f"
          strokeWidth="0.6"
        />
      ))}
      <path
        d="M130 424 V318 M172 440 V300 M214 428 V330 M244 432 L282 404"
        fill="none"
        strokeWidth="3.4"
      />
      {/* Furled sails bundled along the yards. */}
      {(
        [
          [110, 150, 352],
          [146, 198, 330],
          [150, 194, 380],
          [196, 232, 360],
        ] as const
      ).map(([x1, x2, y]) => (
        <g key={`${x1}-${y}`}>
          <path d={`M${x1} ${y} H${x2}`} strokeWidth="8" stroke={INK} />
          <path d={`M${x1} ${y} H${x2}`} strokeWidth="6" stroke={PLASTER} />
        </g>
      ))}
      <path
        className="port-flag-left"
        d="M172 300 L150 304 L172 309 Z"
        fill="#7a4a22"
        strokeWidth="0.8"
      />
      <path
        d="M130 424 L96 440 M214 428 L244 440 M172 300 L250 428 M172 300 L96 440"
        strokeWidth="0.5"
        opacity="0.7"
      />
      <path d="M244 436 Q252 420 268 400" fill="none" strokeWidth="0.8" />
    </g>
    <path d="M244 452 Q250 420 252 396" fill="none" strokeWidth="0.8" opacity="0.6" />
  </g>
)

const drawingOf = (place: PlaceId, look: SceneLook): ReactNode => {
  switch (place) {
    case 'tavern':
      return <Tavern look={look} />
    case 'market':
      return <Market look={look} />
    case 'bank':
      return <Bank />
    case 'workshops':
      return <Workshops look={look} />
    case 'shipyard':
      return <Shipyard />
    case 'harbour':
      return <Harbour />
  }
}
