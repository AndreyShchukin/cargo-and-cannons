import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PortId } from '../data/ports.ts'
import { QuayPeople } from './QuayPeople.tsx'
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

/** Below this scale the ribbons are too small to read; phones in portrait use the list instead. */
const MIN_RIBBON_SCALE = 0.5
/** Ribbons are enlarged on small scenes so their text stays at least this share of full size. */
const RIBBON_FLOOR = 0.8
const RIBBON_MAX_ZOOM = 1.35

const sceneLoaders = import.meta.glob<string>('./portScenes/*.svg', {
  query: '?raw',
  import: 'default',
})
const loadedScenes = new Map<PortId, string>()

/** Each port's picture is a separate file, fetched the first time the player comes ashore there. */
const usePortArt = (portId: PortId): string | undefined => {
  const [fetched, setFetched] = useState<{ portId: PortId; svg: string } | undefined>(undefined)
  useEffect(() => {
    if (loadedScenes.has(portId)) return
    const load = sceneLoaders[`./portScenes/${portId}.svg`]
    if (!load) return
    let isLive = true
    void load().then((svg) => {
      loadedScenes.set(portId, svg)
      if (isLive) setFetched({ portId, svg })
    })
    return () => {
      isLive = false
    }
  }, [portId])
  return loadedScenes.get(portId) ?? (fetched?.portId === portId ? fetched.svg : undefined)
}

/** How far the fixed-size stage is shrunk or grown to fill the width it is given. */
const useStageScale = () => {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / SCENE_WIDTH)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { frame, scale }
}

/** The harbour as one painted view: the player chooses where to go by clicking a building. */
export const PortScene = ({ portId, places, onPick }: PortSceneProps) => {
  const art = usePortArt(portId)
  const { frame, scale } = useStageScale()
  const hasRibbons = scale >= MIN_RIBBON_SCALE
  const ribbonZoom = Math.min(RIBBON_MAX_ZOOM, Math.max(1, RIBBON_FLOOR / scale))
  const shut = SPOT_ORDER.filter((place) => !places[place].isOpen).map(
    (place) => `port-shut-${ART_NAME[place]}`,
  )
  const stageStyle: CSSProperties = {
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    transform: `scale(${scale})`,
  }

  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden bg-[#e8dcbc]"
      style={{ aspectRatio: `${SCENE_WIDTH} / ${SCENE_HEIGHT}` }}
    >
      <div
        role="group"
        aria-label="Порт: куди піти"
        className={`port-stage absolute top-0 left-0 origin-top-left select-none ${shut.join(' ')}`}
        style={stageStyle}
      >
        {art ? (
          // The picture is our own file from the repository, drawn without scripts or links.
          <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: art }} />
        ) : (
          <div className="absolute inset-0 animate-pulse bg-[#e3d4ae]" />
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
            spot={SCENE_SPOTS[portId][place]}
            info={places[place]}
            ribbonZoom={hasRibbons ? ribbonZoom : undefined}
            onPick={onPick}
          />
        ))}
      </div>
    </div>
  )
}

type SpotProps = {
  place: PlaceId
  spot: SceneSpot
  info: PlaceInfo
  /** Left out when the scene is too small for readable ribbons. */
  ribbonZoom: number | undefined
  onPick: (place: PlaceId) => void
}

const Spot = ({ place, spot, info, ribbonZoom, onPick }: SpotProps) => {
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
const Ribbon = ({ label, note, style }: RibbonProps) => (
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
      {note ? `${label} · ${note}` : label}
    </span>
    <svg viewBox="0 0 14 34" aria-hidden="true" className={`${FOLD} -ml-[2px]`}>
      <path d="M0 0H14L8 14L14 28H0Z" fill="#b89c6a" stroke="#5a3c20" strokeWidth="1" />
    </svg>
  </span>
)
