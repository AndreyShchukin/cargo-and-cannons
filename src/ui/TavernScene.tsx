import { useEffect, useState, type CSSProperties } from 'react'
import type { PortId } from '../data/ports.ts'
import { Ribbon } from './PortScene.tsx'
import { artPortOf } from './sceneStandIns.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from './useStageScale.ts'
import { CORNER_SPOTS, TAVERN_HEIGHT, TAVERN_WIDTH, type CornerId } from './tavernLooks.ts'

/** Later corners lie over earlier ones, as on the Claude Design boards. */
const SPOT_ORDER = ['tables', 'board', 'bar', 'hire'] as const satisfies readonly CornerId[]

const hallLoaders = import.meta.glob<string>('./tavernScenes/*.svg', {
  query: '?raw',
  import: 'default',
})
const loadedHalls = new Map<PortId, string>()

/** Each tavern's picture is a separate file, fetched the first time the player walks in there. */
const useTavernArt = (portId: PortId): string | undefined => {
  const [fetched, setFetched] = useState<{ portId: PortId; svg: string } | undefined>(undefined)
  useEffect(() => {
    if (loadedHalls.has(portId)) return
    const load = hallLoaders[`./tavernScenes/${artPortOf(portId)}.svg`]
    if (!load) return
    let isLive = true
    void load().then((svg) => {
      loadedHalls.set(portId, svg)
      if (isLive) setFetched({ portId, svg })
    })
    return () => {
      isLive = false
    }
  }, [portId])
  return loadedHalls.get(portId) ?? (fetched?.portId === portId ? fetched.svg : undefined)
}

type TavernSceneProps = {
  portId: PortId
  labels: Record<CornerId, string>
  onPick: (corner: CornerId) => void
  /** The corner under the pointer or keyboard focus, for the hint under the picture. */
  onPoint: (corner: CornerId | undefined) => void
}

/** The tavern hall as one painted view: the player walks up to a corner by clicking it. */
export const TavernScene = ({ portId, labels, onPick, onPoint }: TavernSceneProps) => {
  const art = useTavernArt(portId)
  const { frame, scale } = useStageScale(TAVERN_WIDTH)
  const ribbonZoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  const stageStyle: CSSProperties = {
    width: TAVERN_WIDTH,
    height: TAVERN_HEIGHT,
    transform: `scale(${scale})`,
  }
  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden bg-[#1a0e06]"
      style={{ aspectRatio: `${TAVERN_WIDTH} / ${TAVERN_HEIGHT}` }}
    >
      <div
        role="group"
        aria-label="Таверна: куди підійти"
        className="tavern-stage absolute top-0 left-0 origin-top-left select-none"
        style={stageStyle}
      >
        {art ? (
          // The picture is our own file from the repository, drawn without scripts or links.
          <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: art }} />
        ) : (
          <div className="absolute inset-0 animate-pulse bg-[#3a2614]" />
        )}
        {SPOT_ORDER.map((corner) => {
          const spot = CORNER_SPOTS[corner]
          return (
            <button
              key={corner}
              type="button"
              aria-label={labels[corner]}
              data-corner={corner}
              onClick={() => onPick(corner)}
              onPointerEnter={() => onPoint(corner)}
              onPointerLeave={() => onPoint(undefined)}
              onFocus={() => onPoint(corner)}
              onBlur={() => onPoint(undefined)}
              className={`tavern-spot tavern-spot-${corner} absolute outline-none`}
              style={{
                left: spot.x,
                top: spot.y,
                width: spot.w,
                height: spot.h,
              }}
            >
              {ribbonZoom !== undefined && (
                <Ribbon
                  label={labels[corner]}
                  note={undefined}
                  style={{
                    left: `${spot.tagX * 100}%`,
                    top: 0,
                    ['--tag-zoom' as string]: ribbonZoom,
                  }}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
