import { useRef, useState, type CSSProperties } from 'react'
import type { PortId } from '../../data/ports.ts'
import type { GameState } from '../../state/game.ts'
import { Ribbon } from '../PortScene.tsx'
import { useRibbonShifts } from '../ribbonLayout.ts'
import { useSceneArt } from '../sceneArt.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { useRevealed } from '../useRevealed.ts'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from '../useStageScale.ts'
import type { YardState } from './art/town.ts'
import { YardLayers } from './YardArt.tsx'
import { YARD_HEIGHT, YARD_WIDTH, yardSpots, type YardSpotId } from './yardLayout.ts'
import { yardLabel, yardNote } from './yardNotes.ts'

type YardHallProps = {
  game: GameState
  portId: PortId
  state: YardState
  isPaused: boolean
  onPick: (spot: YardSpotId) => void
}

/** All the player owns or may buy in this town as one painted view; on phones also as a list. */
export const YardHall = ({ game, portId, state, isPaused, onPick }: YardHallProps) => {
  const [pointed, setPointed] = useState<YardSpotId | undefined>(undefined)
  const spots = yardSpots(state.workshops.map(({ id }) => id))
  // The list goes by what is used most, not by where it stands in the picture.
  const listed = [...spots].sort((a, b) => rankOf(a.id) - rankOf(b.id))
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 short:flex-row short:items-start">
        <div className="mx-auto w-full max-w-[calc((100dvh-24rem)*2)] shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner short:mx-0 short:max-w-[calc((100dvh-13rem)*2)]">
          <YardScene
            portId={portId}
            state={state}
            isPaused={isPaused}
            onPick={onPick}
            onPoint={setPointed}
          />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1.5 font-sans sm:hidden short:flex! short:gap-1">
          {listed.map(({ id }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(id)}
                className="flex min-h-12 w-full items-center gap-3 rounded border border-amber-900/40 bg-[#efe1bd] px-3 py-1.5 text-left shadow-sm active:scale-[0.98] short:min-h-8 short:py-0.5"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-stone-900 short:text-sm">
                    {yardLabel(portId, id)}
                  </span>
                  <span className="block truncate text-xs text-stone-500 short:hidden">
                    {yardNote(game, portId, id)}
                  </span>
                </span>
                <span className="ml-auto shrink-0 text-xs text-stone-500 italic">›</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="hidden min-h-5 text-sm text-stone-700 italic sm:block short:hidden!">
        {pointed
          ? `${yardLabel(portId, pointed)}: ${yardNote(game, portId, pointed)}.`
          : 'Обери, куди підійти: клацни на будівлю, землю чи стіл управителя.'}
      </p>
    </section>
  )
}

const REST = ['warehouse', 'houses', 'land', 'steward'] as const

/** Workshops first, then the rest in their usual order. */
const rankOf = (spot: YardSpotId): number => REST.findIndex((each) => each === spot)

type SceneProps = {
  portId: PortId
  state: YardState
  isPaused: boolean
  onPick: (spot: YardSpotId) => void
  onPoint: (spot: YardSpotId | undefined) => void
}

const YardScene = ({ portId, state, isPaused, onPick, onPoint }: SceneProps) => {
  const art = useSceneArt('port', portId)
  const isShown = useRevealed(art)
  const { frame, scale } = useStageScale(YARD_WIDTH)
  const ribbonZoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  const stage = useRef<HTMLDivElement>(null)
  const shifts = useRibbonShifts(stage, scale, `${portId}|${art ? 'art' : ''}`)
  // The place pointed at stands out; the others step back a little.
  const [lit, setLit] = useState<YardSpotId | undefined>(undefined)
  const point = (spot: YardSpotId | undefined) => {
    setLit(spot)
    onPoint(spot)
  }
  const stageStyle: CSSProperties = {
    width: YARD_WIDTH,
    height: YARD_HEIGHT,
    transform: `scale(${scale})`,
  }
  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden bg-[#e8dcbc]"
      style={{ aspectRatio: `${YARD_WIDTH} / ${YARD_HEIGHT}` }}
    >
      <div
        ref={stage}
        role="group"
        aria-label="Господарство: куди підійти"
        aria-busy={!isShown}
        className={`yard-stage absolute top-0 left-0 origin-top-left select-none ${isPaused ? 'yard-paused' : ''}`}
        style={stageStyle}
      >
        {lit && <style>{`.yard-stage .yard-z-${lit}{filter:brightness(1.1) drop-shadow(0 0 5px rgb(255 224 160 / .95))}`}</style>}
        {art && <YardLayers art={art} state={state} />}
        {yardSpots(state.workshops.map(({ id }) => id)).map((spot) => (
          <button
            key={spot.id}
            type="button"
            data-place={spot.id}
            aria-label={yardLabel(portId, spot.id)}
            onClick={() => onPick(spot.id)}
            onPointerEnter={() => point(spot.id)}
            onPointerLeave={() => point(undefined)}
            onFocus={() => point(spot.id)}
            onBlur={() => point(undefined)}
            className="yard-spot absolute rounded outline-none focus-visible:ring-2 focus-visible:ring-[#e8c66e]"
            style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }}
          >
            {ribbonZoom !== undefined && (
              <Ribbon
                label={yardLabel(portId, spot.id)}
                note={undefined}
                style={{
                  left: '50%',
                  top: spot.tagY,
                  ['--tag-zoom' as string]: ribbonZoom,
                  ['--tag-shift' as string]: `${shifts[spot.id] ?? 0}px`,
                }}
              />
            )}
          </button>
        ))}
      </div>
      <SceneLoader kind="yard" isGone={isShown} />
    </div>
  )
}
