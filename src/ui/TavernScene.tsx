import type { CSSProperties } from 'react'
import type { PortId } from '../data/ports.ts'
import { Ribbon } from './PortScene.tsx'
import { useSceneArt } from './sceneArt.ts'
import { SceneLoader } from './SceneLoader.tsx'
import { useRevealed } from './useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from './useStageScale.ts'
import { EnriqueFigure } from './island/EnriqueFigure.tsx'
import { cornerSpot, TAVERN_HEIGHT, TAVERN_WIDTH, type CornerId } from './tavernLooks.ts'

/** Later corners lie over earlier ones, as on the Claude Design boards. */
const SPOT_ORDER = ['tables', 'board', 'bar', 'hire', 'game', 'enrique'] as const satisfies readonly CornerId[]

type TavernSceneProps = {
  portId: PortId
  /** The corners that are open today. */
  corners: readonly CornerId[]
  labels: Record<CornerId, string>
  onPick: (corner: CornerId) => void
  /** The corner under the pointer or keyboard focus, for the hint under the picture. */
  onPoint: (corner: CornerId | undefined) => void
}

/** The tavern hall as one painted view: the player walks up to a corner by clicking it. */
export const TavernScene = ({ portId, corners, labels, onPick, onPoint }: TavernSceneProps) => {
  const art = useSceneArt('tavern', portId)
  const isShown = useRevealed(art)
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
        aria-busy={!isShown}
        className="tavern-stage absolute top-0 left-0 origin-top-left select-none"
        style={stageStyle}
      >
        {art && (
          // The picture is our own file from the repository, drawn without scripts or links.
          <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: art }} />
        )}
        {SPOT_ORDER.filter((corner) => corners.includes(corner)).map((corner) => {
          const spot = cornerSpot(portId, corner)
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
              {corner === 'enrique' && <EnriqueFigure />}
              {ribbonZoom !== undefined && (
                <Ribbon
                  label={labels[corner]}
                  note={undefined}
                  isCalling={corner === 'enrique'}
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
      <SceneLoader kind="tavern" isGone={isShown} />
    </div>
  )
}
