import { useEffect, useState } from 'react'
import { hasBank } from '../data/bank.ts'
import type { PortId } from '../data/ports.ts'
import { PortScene, type PlaceId, type Places } from './PortScene.tsx'
import { preloadTavern } from './tavernArt.ts'
import { LANE_FEET } from './quayCrowd.ts'
import { QuayPeople } from './QuayPeople.tsx'
import { quayArt } from './quayArt.ts'
import { useStageScale } from './useStageScale.ts'

type HarbourProps = {
  portId: PortId
  onPick: (place: PlaceId) => void
}

const placesIn = (isBankHere: boolean): Places => ({
  tavern: { label: 'Таверна', isOpen: true },
  market: { label: 'Ринок', isOpen: true },
  bank: isBankHere
    ? { label: 'Банк', isOpen: true }
    : { label: 'Банк', isOpen: false, note: 'немає в порту' },
  // Every port sells a warehouse and houses; some have workshops besides.
  workshops: { label: 'Господарство', isOpen: true },
  shipyard: { label: 'Верф', isOpen: true },
  harbour: { label: 'Вийти в море', isOpen: true },
})

const PLACES = ['tavern', 'market', 'bank', 'workshops', 'shipyard', 'harbour'] as const

/** Keep feet on the promenade even when it moves below a second row of buildings. */
const laneMiddle = (LANE_FEET.street + LANE_FEET.quay) / 2
const Promenade = ({ portId }: { portId: PortId }) => {
  const { frame, scale } = useStageScale(870)
  return (
    <div ref={frame} className="quay-promenade" aria-hidden="true">
      <div style={{ zoom: scale, position: 'relative', top: -laneMiddle }}>
        <QuayPeople portId={portId} />
      </div>
    </div>
  )
}

export const HarbourScene = ({ portId, onPick }: HarbourProps) => {
  useEffect(() => preloadTavern(portId), [portId])
  const places = placesIn(hasBank(portId))
  const { skyline, buildings, palms, boat, water } = quayArt(portId)
  const [failed, setFailed] = useState(false)
  const fallback = () => setFailed(true)
  if (failed || !skyline || !water || PLACES.some((place) => !buildings[place])) {
    // The original vector chart remains a working fallback if a painted layer fails.
    return (
      <div className="quay-fallback">
        <PortScene portId={portId} places={places} onPick={onPick} />
        <div className="flex flex-wrap justify-center gap-2 p-3">
          {PLACES.map((place) => (
            <button
              key={place}
              type="button"
              className="quay-action"
              disabled={!places[place].isOpen}
              onClick={() => onPick(place)}
            >
              {places[place].label} {places[place].note}
            </button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="quay-scene" role="group" aria-label="Порт: куди піти">
      <img className="quay-skyline" alt="" src={skyline} onError={fallback} />
      <div className="quay-haze" />
      <div className="quay-water">
        <img src={water} onError={fallback} alt="" />
        <img src={water} alt="" />
      </div>
      {palms && (
        <>
          <img src={palms} alt="" className="quay-palms" />
          <img src={palms} alt="" className="quay-palms quay-palms-east" />
        </>
      )}
      <div className="quay-gulls" aria-hidden="true">
        <svg viewBox="0 0 110 45" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8">
          <path d="M2 19 q7 -2 12 6 q4 -8 13 -7 M49 3 q5 1 7 6 q5 -6 12 -4 M78 31 q10 -4 16 6 q5 -10 14 -11" />
        </svg>
      </div>
      {PLACES.map((place) => {
        const { label, note, isOpen } = places[place]
        return (
          <button
            type="button"
            key={place}
            data-place={place}
            className="quay-place"
            disabled={!isOpen}
            onClick={() => onPick(place)}
            aria-label={isOpen ? label : `${label}, ${note}`}
          >
            <img src={buildings[place]} alt="" onError={fallback} draggable={false} />
            <span className="quay-caption">
              {label}
              {!isOpen && <small>{note}</small>}
            </span>
          </button>
        )
      })}
      <Promenade portId={portId} />
      <img className="quay-dinghy" src={boat} alt="" />
    </div>
  )
}
