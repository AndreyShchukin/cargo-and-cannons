import type { CSSProperties } from 'react'
import {
  CITY_BUILDING_IDS,
  FREE_PORT_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
} from '../../data/island.ts'
import type { NpcKind } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { ageOf, isBuilt, type Island } from '../../engine/island.ts'
import { Ribbon } from '../PortScene.tsx'
import { SCENE_HEIGHT, SCENE_WIDTH } from '../portSceneSpots.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { useRevealed } from '../useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from '../useStageScale.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { CITY_LOOK, NPC_LOOKS, PLAYER_LOOK } from '../ships/shipLooks.ts'
import { WideStage } from './WideStage.tsx'
import { useHarbourArt, type Harbour } from './islandArt.ts'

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
  spots,
  picked,
  onPick,
  scale,
}: Omit<IslandSceneProps<Id>, 'wideClass'> & { scale: number }) => {
  const harbour = HARBOUR_OF_AGE[ageOf(island)] ?? 'port'
  const art = useHarbourArt(harbour)
  const isShown = useRevealed(art)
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
        {art && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {isBuilt(island, 'guardship') && (
              <g transform={GUARDSHIP_AT}>
                <ShipFigure type="galleon" look={CITY_LOOK} />
              </g>
            )}
            {shipType !== 'hoy' && (
              <g transform="translate(250 490) scale(2.6)">
                <ShipFigure type={shipType} look={PLAYER_LOOK} />
              </g>
            )}
            {shipsAt(harbour === 'port' || harbour === 'city', merchants, hasPirates).map((ship) => (
              <g key={ship.x} transform={`translate(${ship.x} ${ship.y}) scale(${ship.scale})`}>
                <ShipFigure type={ship.type} look={NPC_LOOKS[ship.look]} />
              </g>
            ))}
          </svg>
        )}
        <SceneSpots spots={spots} picked={picked} scale={scale} onPick={onPick} />
      </div>
      <SceneLoader kind="port" isGone={isShown} />
    </>
  )
}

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
