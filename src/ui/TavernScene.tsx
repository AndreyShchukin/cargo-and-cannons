import type { CSSProperties } from 'react'
import type { PortId } from '../data/ports.ts'
import { Ribbon } from './PortScene.tsx'
import { useSceneArt } from './sceneArt.ts'
import { SceneLoader } from './SceneLoader.tsx'
import { useRevealed } from './useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor } from './useStageScale.ts'
import { SceneBox } from './ScenePanorama.tsx'
import { useSceneScale } from './useSceneScale.ts'
import { CORNER_SPOTS, TAVERN_HEIGHT, TAVERN_WIDTH, type CornerId } from './tavernLooks.ts'

/** Later corners lie over earlier ones, as on the Claude Design boards. */
const SPOT_ORDER = ['tables', 'board', 'bar', 'hire'] as const satisfies readonly CornerId[]

type TavernSceneProps = {
  portId: PortId
  labels: Record<CornerId, string>
  onPick: (corner: CornerId) => void
  /** The corner under the pointer or keyboard focus, for the hint under the picture. */
  onPoint: (corner: CornerId | undefined) => void
  /** Fill the height given and pan sideways through the hall (phones held upright). */
  isPanorama?: boolean
}

/** The tavern hall as one painted view: the player walks up to a corner by clicking it. */
export const TavernScene = ({
  portId,
  labels,
  onPick,
  onPoint,
  isPanorama = false,
}: TavernSceneProps) => {
  const art = useSceneArt('tavern', portId)
  const isShown = useRevealed(art)
  const { frame, scale } = useSceneScale(TAVERN_WIDTH, TAVERN_HEIGHT, isPanorama)
  const ribbonZoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  const stageStyle: CSSProperties = {
    width: TAVERN_WIDTH,
    height: TAVERN_HEIGHT,
    transform: `scale(${scale})`,
  }
  return (
    <SceneBox
      frame={frame}
      width={TAVERN_WIDTH}
      height={TAVERN_HEIGHT}
      scale={scale}
      isPanorama={isPanorama}
      className="bg-[#1a0e06]"
      focusX={0.32}
      overlay={<SceneLoader kind="tavern" isGone={isShown} />}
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
    </SceneBox>
  )
}
