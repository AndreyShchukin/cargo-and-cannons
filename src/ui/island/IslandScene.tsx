import type { CSSProperties } from 'react'
import {
  CITY_BUILDING_IDS,
  FREE_PORT_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
} from '../../data/island.ts'
import type { EndingId } from '../../data/endings.ts'
import type { NpcKind } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { ageOf, isBuilt, type Island } from '../../engine/island.ts'
import { endingOf, hasCityFlag } from '../../engine/village.ts'
import { Ribbon } from '../PortScene.tsx'
import { SCENE_HEIGHT, SCENE_WIDTH } from '../portSceneSpots.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { useRevealed } from '../useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from '../useStageScale.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { CITY_LOOK, NPC_LOOKS, PLAYER_LOOK, type ShipLook } from '../ships/shipLooks.ts'
import { WideStage } from './WideStage.tsx'
import { END_ART, useHarbourArt, type Harbour } from './islandArt.ts'

/** A place in the scene: its ribbon's middle, and the box around what it names, in stage pixels. */
export type IslandSpot<Id extends string> = {
  id: Id
  label: string
  at: { x: number; y: number }
  box: { x: number; y: number; w: number; h: number }
  /** Somebody there waits for the captain: a seal hangs on the ribbon. */
  isCalling?: boolean
}

type IslandSceneProps<Id extends string> = {
  island: Island
  label: string
  /** The captain's ship at anchor. */
  shipType?: ShipTypeId
  /** A strange boat lies at the quay. */
  hasStranger?: boolean
  /** Foreign merchants in the roads. */
  merchants?: number
  /** Kruk's frigate lies in the bay. */
  hasPirates?: boolean
  /** It is the night of the bell, and so many of the king's ships lie off the harbour. */
  squadron?: number
  spots: readonly IslandSpot<Id>[]
  picked?: Id | undefined
  onPick: (id: Id) => void
  /** Set for a painting that fills the frame this class sizes, and slides where it is too wide. */
  wideClass?: string
}

const HARBOUR_OF_AGE: readonly Harbour[] = ['camp', 'village', 'town', 'port', 'city']

/** Half a ribbon's height, in stage pixels. */
const RIBBON_HALF = 17

/** The part of the quay a narrow screen shows first: the square, the bank and the storehouse. */
const WIDE_START = 560

/** What is built shows in the picture itself: the drawings keep those parts hidden until told otherwise. */
const builtStyle = (island: Island, isHoy: boolean, hasStranger: boolean): CSSProperties =>
  ({
    ...(isHoy && { '--isle-boat': 'inline' }),
    ...(hasStranger && { '--isle-stranger': 'inline' }),
    ...Object.fromEntries(
      [...VILLAGE_BUILDING_IDS, ...TOWN_BUILDING_IDS, ...FREE_PORT_BUILDING_IDS, ...CITY_BUILDING_IDS]
        .filter((id) => isBuilt(island, id))
        .flatMap((id) => [
          [`--isle-${id}`, 'inline'],
          [`--isle-${id}-site`, 'none'],
        ]),
    ),
    ...(island.village?.town?.secrecy?.lamp?.state === 'lit' && { '--isle-light': 'inline' }),
    // The city's own flags come down when another one goes up, or none.
    ...(island.village && !hasCityFlag(island.village) && { '--isle-flags': 'none' }),
    ...(isBuilt(island, 'well') && { '--isle-well': 'inline' }),
    ...(isBuilt(island, 'garden') && { '--isle-garden': 'inline' }),
    ...(isBuilt(island, 'store') && { '--isle-store': 'inline', '--isle-store-ruin': 'none' }),
  }) as CSSProperties

type Anchored = { type: ShipTypeId; look: NpcKind; x: number; y: number; scale: number }

const MERCHANT_AT: Anchored = { type: 'nava', look: 'trader', x: 930, y: 500, scale: 2.3 }
const KRUK_AT: Anchored = { type: 'frigate', look: 'pirate', x: 690, y: 500, scale: 2.7 }

/** In the port the slipway takes the corner where a lone merchant used to lie. */
const PORT_MERCHANTS_AT: readonly Anchored[] = [
  { type: 'nava', look: 'trader', x: 628, y: 486, scale: 2.2 },
  { type: 'fluyt', look: 'trader', x: 762, y: 494, scale: 2.1 },
]
const PORT_KRUK_AT: Anchored = { ...KRUK_AT, x: 930, y: 512 }

const shipsAt = (isPort: boolean, merchants: number, hasPirates: boolean): Anchored[] => [
  ...(isPort ? PORT_MERCHANTS_AT : [MERCHANT_AT]).slice(0, merchants),
  ...(hasPirates ? [isPort ? PORT_KRUK_AT : KRUK_AT] : []),
]

/** Tomé's ship guards the mouth of the city's harbour. */
const GUARDSHIP_AT = 'translate(88 490) scale(2.3)'

const guardshipOf = (island: Island): ShipLook | undefined => {
  if (!isBuilt(island, 'guardship')) return undefined
  const ending = island.village && endingOf(island.village)
  // The king keeps a galleon of his own there; in a free city the captain may have taken her.
  if (ending?.kind === 'governor') return KING_SHIP_LOOK
  return ending?.shipOn === undefined ? CITY_LOOK : undefined
}

const KING_SHIP_LOOK: ShipLook = { ...NPC_LOOKS.navy, pennant: '#eee4cc', stripe: '#8a3428' }

/** Kruk's friends, who come to a harbour of their own. */
const PIRATES_AT: readonly Anchored[] = [
  { type: 'xebec', look: 'pirate', x: 610, y: 492, scale: 2.4 },
  { type: 'frigate', look: 'pirate', x: 770, y: 498, scale: 2.4 },
]

type EndLayerProps = { kind: EndingId }

/** Bunting and soldiers stand behind the ships, dusk and fog lie over everything. */
const EndLayer = ({ kind }: EndLayerProps) => (
  <>
    {kind === 'pirate' && (
      <div className="absolute inset-0 bg-[#c79a7a] mix-blend-multiply" aria-hidden="true" />
    )}
    <img src={END_ART[kind]} alt="" className="absolute inset-0 h-full w-full max-w-none" />
  </>
)

/** The island's harbour as one painted view; ribbons on it lead further. */
export const IslandScene = <Id extends string>({ wideClass, ...stage }: IslandSceneProps<Id>) => {
  const { frame, scale } = useStageScale(SCENE_WIDTH)
  if (wideClass !== undefined)
    return (
      <WideStage
        width={SCENE_WIDTH}
        height={SCENE_HEIGHT}
        start={WIDE_START}
        className={`bg-[#b9c4c0] ${wideClass}`}
      >
        {(wide) => <Stage {...stage} scale={wide} />}
      </WideStage>
    )
  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden rounded border-2 border-amber-900/50 bg-[#b9c4c0] shadow-inner"
      style={{ aspectRatio: `${SCENE_WIDTH} / ${SCENE_HEIGHT}` }}
    >
      <Stage {...stage} scale={scale} />
    </div>
  )
}

const Stage = <Id extends string>({
  island,
  label,
  shipType = 'hoy',
  hasStranger = false,
  merchants = 0,
  hasPirates = false,
  squadron,
  spots,
  picked,
  onPick,
  scale,
}: Omit<IslandSceneProps<Id>, 'wideClass'> & { scale: number }) => {
  const harbour = HARBOUR_OF_AGE[ageOf(island)] ?? 'port'
  const art = useHarbourArt(harbour)
  const isShown = useRevealed(art)
  const ending = island.village && endingOf(island.village)?.kind
  const isEndBehind = ending === 'free' || ending === 'governor'
  const guardship = guardshipOf(island)
  const anchored = [
    ...shipsAt(harbour === 'port' || harbour === 'city', merchants, hasPirates),
    ...(ending === 'pirate' ? PIRATES_AT : []),
  ]
  return (
    <>
      <div
        role="group"
        aria-label={label}
        aria-busy={!isShown}
        className="absolute top-0 left-0 origin-top-left select-none"
        style={{ width: SCENE_WIDTH, height: SCENE_HEIGHT, transform: `scale(${scale})` }}
      >
        {art && (
          // The picture is our own file from the repository, drawn without scripts or links.
          <div
            className="absolute inset-0"
            style={builtStyle(island, shipType === 'hoy', hasStranger)}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: art }}
          />
        )}
        {art && ending && isEndBehind && <EndLayer kind={ending} />}
        {art && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {guardship && (
              <g transform={GUARDSHIP_AT}>
                <ShipFigure type="galleon" look={guardship} />
              </g>
            )}
            {shipType !== 'hoy' && (
              <g transform="translate(250 490) scale(2.6)">
                <ShipFigure type={shipType} look={PLAYER_LOOK} />
              </g>
            )}
            {anchored.map((ship) => (
              <g key={ship.x} transform={`translate(${ship.x} ${ship.y}) scale(${ship.scale})`}>
                <ShipFigure type={ship.type} look={NPC_LOOKS[ship.look]} />
              </g>
            ))}
          </svg>
        )}
        {art && ending && !isEndBehind && <EndLayer kind={ending} />}
        {art && squadron !== undefined && <NightFall ships={squadron} />}
        <SceneSpots spots={spots} picked={picked} scale={scale} onPick={onPick} />
      </div>
      <SceneLoader kind="port" isGone={isShown} />
    </>
  )
}

/** Where the king's ships show their lanterns, the flagship in the middle. */
const SQUADRON_AT = [
  { x: 640, y: 530, scale: 3.6, type: 'galleon' },
  { x: 440, y: 520, scale: 3, type: 'galleon' },
  { x: 860, y: 524, scale: 3, type: 'frigate' },
] as const satisfies readonly { x: number; y: number; scale: number; type: ShipTypeId }[]

/** Lit windows and quay lamps of the city by night. */
const LAMPS = [
  [92, 118, 26], [28, 330, 20], [118, 300, 20], [204, 290, 20], [284, 340, 20], [366, 300, 20],
  [512, 190, 26], [470, 330, 22], [556, 330, 22], [672, 300, 20], [776, 320, 18], [836, 340, 16],
  [1000, 204, 22], [990, 360, 18],
] as const

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 397) % SCENE_WIDTH,
  y: (i * 61) % 150,
  r: 0.6 + ((i * 7) % 10) / 11,
}))

/** Dark over the painted harbour, lamps in the windows and the squadron's lanterns on the water. */
const NightFall = ({ ships }: { ships: number }) => (
  <svg
    viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
    className="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="night-fall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#24324e" />
        <stop offset=".6" stopColor="#46546e" />
        <stop offset="1" stopColor="#33435c" />
      </linearGradient>
      <radialGradient id="night-lamp">
        <stop offset="0" stopColor="#ffd98a" stopOpacity=".85" />
        <stop offset=".35" stopColor="#d08a34" stopOpacity=".38" />
        <stop offset="1" stopColor="#b87228" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      fill="url(#night-fall)"
      style={{ mixBlendMode: 'multiply' }}
    />
    {STARS.map((star) => (
      <circle key={`${star.x}-${star.y}`} cx={star.x} cy={star.y} r={star.r} fill="#f2ecd8" opacity=".7" />
    ))}
    <g style={{ mixBlendMode: 'screen' }}>
      {LAMPS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r * 1.8} fill="url(#night-lamp)" />
      ))}
    </g>
    {SQUADRON_AT.slice(0, ships).map(({ x, y, scale, type }) => (
      <g key={x}>
        <g transform={`translate(${x} ${y}) scale(${scale})`} style={{ filter: 'brightness(.36) saturate(.6)' }}>
          <ShipFigure type={type} look={NPC_LOOKS.navy} />
        </g>
        {[-14, 13].map((aside) => (
          <g key={aside}>
            <circle cx={x + aside * scale} cy={y - 9 * scale} r={26} fill="url(#night-lamp)" />
            <circle cx={x + aside * scale} cy={y - 9 * scale} r={2.8} fill="#fff0c4" />
          </g>
        ))}
      </g>
    ))}
  </svg>
)

type SceneSpotsProps<Id extends string> = {
  spots: readonly IslandSpot<Id>[]
  picked: Id | undefined
  scale: number
  onPick: (id: Id) => void
}

/** The places of a painting, each to touch, under ribbons that stay readable at any scale. */
export const SceneSpots = <Id extends string>({
  spots,
  picked,
  scale,
  onPick,
}: SceneSpotsProps<Id>) => {
  const zoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  return (
    <>
      {spots.map(({ id, label: name, at, box, isCalling = false }) => (
        <button
          key={id}
          type="button"
          aria-label={isCalling ? `${name}, тебе чекають` : name}
          aria-pressed={picked === undefined ? undefined : picked === id}
          onClick={() => onPick(id)}
          className="tavern-spot absolute rounded outline-none hover:bg-[#fff2cc]/15 focus-visible:ring-4 focus-visible:ring-[#e8c66e]"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          {zoom !== undefined && (
            <Ribbon
              label={name}
              note={undefined}
              isCalling={isCalling}
              style={{
                left: at.x - box.x,
                top: at.y - box.y - RIBBON_HALF,
                ...({ '--tag-zoom': zoom } as CSSProperties),
                ...(picked === id && {
                  filter: 'drop-shadow(0 0 2px #5a3a20) drop-shadow(0 0 9px #f2cf7a)',
                }),
              }}
            />
          )}
        </button>
      ))}
    </>
  )
}
