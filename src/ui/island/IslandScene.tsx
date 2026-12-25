import type { CSSProperties } from 'react'
import { TOWN_BUILDING_IDS, VILLAGE_BUILDING_IDS } from '../../data/island.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { ageOf, isBuilt, type Island } from '../../engine/island.ts'
import { Ribbon } from '../PortScene.tsx'
import { SCENE_HEIGHT, SCENE_WIDTH } from '../portSceneSpots.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { useRevealed } from '../useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from '../useStageScale.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { NPC_LOOKS, PLAYER_LOOK } from '../ships/shipLooks.ts'
import { useHarbourArt, type Harbour } from './islandArt.ts'

/** A place in the scene: its ribbon's middle, and the box around what it names, in stage pixels. */
export type IslandSpot<Id extends string> = {
  id: Id
  label: string
  at: { x: number; y: number }
  box: { x: number; y: number; w: number; h: number }
}

type IslandSceneProps<Id extends string> = {
  island: Island
  label: string
  /** The captain's ship at anchor. */
  shipType?: ShipTypeId
  /** A strange boat lies at the quay. */
  hasStranger?: boolean
  /** A foreign merchant lies in the roads. */
  hasMerchant?: boolean
  /** Kruk's frigate lies in the bay. */
  hasPirates?: boolean
  spots: readonly IslandSpot<Id>[]
  picked?: Id | undefined
  onPick: (id: Id) => void
}

const HARBOUR_OF_AGE: readonly Harbour[] = ['camp', 'village', 'town']

/** Half a ribbon's height, in stage pixels. */
const RIBBON_HALF = 17

/** What is built shows in the picture itself: the drawings keep those parts hidden until told otherwise. */
const builtStyle = (island: Island, isHoy: boolean, hasStranger: boolean): CSSProperties =>
  ({
    ...(isHoy && { '--isle-boat': 'inline' }),
    ...(hasStranger && { '--isle-stranger': 'inline' }),
    ...Object.fromEntries(
      [...VILLAGE_BUILDING_IDS, ...TOWN_BUILDING_IDS]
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

/** The camp's harbour as one painted view; ribbons on it lead further. */
export const IslandScene = <Id extends string>({
  island,
  label,
  shipType = 'hoy',
  hasStranger = false,
  hasMerchant = false,
  hasPirates = false,
  spots,
  picked,
  onPick,
}: IslandSceneProps<Id>) => {
  const art = useHarbourArt(HARBOUR_OF_AGE[ageOf(island)] ?? 'town')
  const isShown = useRevealed(art)
  const { frame, scale } = useStageScale(SCENE_WIDTH)
  const zoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden rounded border-2 border-amber-900/50 bg-[#b9c4c0] shadow-inner"
      style={{ aspectRatio: `${SCENE_WIDTH} / ${SCENE_HEIGHT}` }}
    >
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
        {art && shipType !== 'hoy' && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <g transform="translate(250 490) scale(2.6)">
              <ShipFigure type={shipType} look={PLAYER_LOOK} />
            </g>
          </svg>
        )}
        {art && hasMerchant && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <g transform="translate(930 500) scale(2.3)">
              <ShipFigure type="nava" look={NPC_LOOKS.trader} />
            </g>
          </svg>
        )}
        {art && hasPirates && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <g transform="translate(690 500) scale(2.7)">
              <ShipFigure type="frigate" look={NPC_LOOKS.pirate} />
            </g>
          </svg>
        )}
        {spots.map(({ id, label: name, at, box }) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-pressed={picked === undefined ? undefined : picked === id}
            onClick={() => onPick(id)}
            className="tavern-spot absolute rounded outline-none hover:bg-[#fff2cc]/15 focus-visible:ring-4 focus-visible:ring-[#e8c66e]"
            style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          >
            {zoom !== undefined && (
              <Ribbon
                label={name}
                note={undefined}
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
      </div>
      <SceneLoader kind="port" isGone={isShown} />
    </div>
  )
}
