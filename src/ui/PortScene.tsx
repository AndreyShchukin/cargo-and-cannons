import { useRef, type CSSProperties } from 'react'
import type { PortId } from '../data/ports.ts'
import { QuayPeople } from './QuayPeople.tsx'
import { MIN_RIBBON_SCALE, ribbonZoomFor } from './useStageScale.ts'
import { SceneBox } from './ScenePanorama.tsx'
import { useSceneScale } from './useSceneScale.ts'
import { artPortOf } from './sceneStandIns.ts'
import { useSceneArt } from './sceneArt.ts'
import { SceneLoader } from './SceneLoader.tsx'
import { useRevealed } from './useRevealed.ts'
import { useRibbonShifts } from './ribbonLayout.ts'
import { SCENE_HEIGHT, SCENE_SPOTS, SCENE_WIDTH, shipOf, type SceneSpot } from './portSceneSpots.ts'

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
  /** Fill the height given and pan sideways along the quay (phones held upright). */
  isPanorama?: boolean
}

/** The class each place's building carries inside the drawn picture (see index.css). */
const ART_NAME = {
  tavern: 'tavern',
  market: 'market',
  bank: 'bank',
  workshops: 'work',
  shipyard: 'yard',
  harbour: 'harbour',
} as const satisfies Record<PlaceId, string>

/** Later spots lie over earlier ones: the ship in front of the quay, the yard over the town. */
const SPOT_ORDER = [
  'tavern',
  'market',
  'bank',
  'workshops',
  'shipyard',
  'harbour',
] as const satisfies readonly PlaceId[]

/** Changes whenever any ribbon's text may have, so the ribbons are measured again. */
const ribbonsKey = (places: Places): string =>
  SPOT_ORDER.map((place) => {
    const { label, isOpen, note } = places[place]
    return isOpen ? label : `${label}·${note ?? ''}`
  }).join('|')

/** The harbour as one painted view: the player chooses where to go by clicking a building. */
export const PortScene = ({ portId, places, onPick, isPanorama = false }: PortSceneProps) => {
  const art = useSceneArt('port', portId)
  const isShown = useRevealed(art)
  const { frame, scale } = useSceneScale(SCENE_WIDTH, SCENE_HEIGHT, isPanorama)
  const hasRibbons = scale >= MIN_RIBBON_SCALE
  const ribbonZoom = ribbonZoomFor(scale)
  const stage = useRef<HTMLDivElement>(null)
  const ribbonLayout = `${portId}|${art ? 'art' : ''}|${ribbonsKey(places)}`
  const shifts = useRibbonShifts(stage, scale, ribbonLayout)
  const shut = SPOT_ORDER.filter((place) => !places[place].isOpen).map(
    (place) => `port-shut-${ART_NAME[place]}`,
  )
  const stageStyle: CSSProperties = {
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    transform: `scale(${scale})`,
  }

  return (
    <SceneBox
      frame={frame}
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      scale={scale}
      isPanorama={isPanorama}
      className="bg-[#e8dcbc]"
      focusX={harbourFocus(portId)}
      overlay={<SceneLoader kind="port" isGone={isShown} />}
    >
      <div
        ref={stage}
        role="group"
        aria-label="Порт: куди піти"
        aria-busy={!isShown}
        className={`port-stage absolute top-0 left-0 origin-top-left select-none ${shut.join(' ')}`}
        style={stageStyle}
      >
        {art && (
          // The picture is our own file from the repository, drawn without scripts or links.
          <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: art }} />
        )}
        {art && <QuayPeople portId={portId} />}
        {art && (
          <svg
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            dangerouslySetInnerHTML={{ __html: shipOf(art) }}
          />
        )}
        {SPOT_ORDER.map((place) => (
          <Spot
            key={place}
            place={place}
            spot={SCENE_SPOTS[artPortOf(portId)][place]}
            info={places[place]}
            ribbonZoom={hasRibbons ? ribbonZoom : undefined}
            ribbonShift={shifts[place] ?? 0}
            onPick={onPick}
          />
        ))}
      </div>
    </SceneBox>
  )
}

/** A panorama opens between the tavern and the market, the two places most visited. */
const harbourFocus = (portId: PortId): number => {
  const spots = SCENE_SPOTS[artPortOf(portId)]
  const middle = (spot: SceneSpot) => spot.x + spot.w / 2
  return (middle(spots.tavern) + middle(spots.market)) / 2 / SCENE_WIDTH
}

type SpotProps = {
  place: PlaceId
  spot: SceneSpot
  info: PlaceInfo
  /** Left out when the scene is too small for readable ribbons. */
  ribbonZoom: number | undefined
  /** How far the ribbon drops, in stage pixels, so that it doesn't cover a neighbour's. */
  ribbonShift: number
  onPick: (place: PlaceId) => void
}

const Spot = ({ place, spot, info, ribbonZoom, ribbonShift, onPick }: SpotProps) => {
  const note = info.isOpen ? undefined : (info.note ?? 'скоро')
  return (
    <button
      type="button"
      disabled={!info.isOpen}
      aria-label={note ? `${info.label}, ${note}` : info.label}
      data-place={place}
      onClick={() => onPick(place)}
      className={`port-spot port-spot-${ART_NAME[place]} absolute outline-none`}
      style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }}
    >
      {ribbonZoom !== undefined && (
        <Ribbon
          label={info.label}
          note={note}
          style={{
            left: `${(spot.tag?.x ?? 0.5) * 100}%`,
            top: spot.tag?.y ?? 0,
            ['--tag-zoom' as string]: ribbonZoom,
            ['--tag-shift' as string]: `${ribbonShift}px`,
          }}
        />
      )}
    </button>
  )
}

type RibbonProps = {
  label: string
  note: string | undefined
  style: CSSProperties
}

const FOLD = 'block h-[34px] w-[14px] mt-[6px]'

/** A parchment banner with the place's name, its ends folded back like a cartouche. */
export const Ribbon = ({ label, note, style }: RibbonProps) => (
  <span
    className="port-tag pointer-events-none absolute flex items-stretch whitespace-nowrap"
    style={style}
  >
    <svg viewBox="0 0 14 34" aria-hidden="true" className={`${FOLD} -mr-[2px]`}>
      <path d="M14 0H0L6 14L0 28H14Z" fill="#b89c6a" stroke="#5a3c20" strokeWidth="1" />
    </svg>
    <span
      className={`border border-[#5a3c20] bg-linear-to-b from-[#f7ecd0] to-[#e8d6a8] px-4 py-1 font-serif text-[19px] leading-6 font-bold shadow-[0_3px_6px_rgba(0,0,0,.35)] ${note ? 'text-[#6b5a44] italic' : 'text-[#2f1e0f]'}`}
    >
      {label}
      {note && <span className="text-[15px] font-normal"> · {note}</span>}
    </span>
    <svg viewBox="0 0 14 34" aria-hidden="true" className={`${FOLD} -ml-[2px]`}>
      <path d="M0 0H14L8 14L14 28H0Z" fill="#b89c6a" stroke="#5a3c20" strokeWidth="1" />
    </svg>
  </span>
)
