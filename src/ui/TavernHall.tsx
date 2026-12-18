import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { PortId } from '../data/ports.ts'
import { RUMOUR_PRICE } from '../engine/rumours.ts'
import { chartArt } from './map/chartArt.ts'
import { TALL_HALL, tavernArt } from './tavernArt.ts'
import { cornerLabels, type CornerId } from './tavernLooks.ts'
import { TavernScene } from './TavernScene.tsx'
import './tavern.css'

type TavernHallProps = {
  portId: PortId
  corner: CornerId | undefined
  sailorPrice: number
  onPick: (corner: CornerId) => void
  onBack: () => void
  receipt: ReactNode
  children?: ReactNode
}

const spots = ['board', 'bar', 'tables', 'hire'] as const satisfies readonly CornerId[]
const description = {
  board: 'Вантажі й пасажири',
  bar: 'Чутки й ціни',
  tables: 'Найняти матроса',
  hire: 'Офіцери, капітани, управителі',
} satisfies Record<CornerId, string>

/** The whole scene and its four actions stay aligned when the device rotates. */
export const TavernHall = ({
  portId, corner, sailorPrice, onPick, onBack, receipt, children,
}: TavernHallProps) => {
  const { region, icons, wide, tall } = tavernArt(portId)
  const labels = cornerLabels(portId)
  const [failed, setFailed] = useState(false)
  const room = useRef<HTMLElement>(null)
  const previous = useRef<CornerId | undefined>(undefined)
  const id = useId()
  useEffect(() => {
    const last = previous.current
    const target = corner ? '.inn-dismiss' : last && `[data-corner="${last}"]`
    if (target) room.current?.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
    previous.current = corner
  }, [corner])

  return (
    <section ref={room} className="inn-hall" data-region={region}>
      {!failed && (
        <picture className="inn-art">
          <source media={TALL_HALL} srcSet={tall} />
          <img src={wide} alt="" draggable={false} onError={() => setFailed(true)} />
        </picture>
      )}
      {corner ? (
        <div className="inn-shade">
          <section className="inn-paper" data-desk={corner} aria-labelledby={id}>
            <header>
              <img src={icons[corner]} alt="" />
              <h2 id={id}>{labels[corner]}</h2>
              <button type="button" className="inn-dismiss" onClick={onBack} aria-label="Повернутися до зали">×</button>
            </header>
            <div className="inn-sheet font-sans">
              {receipt}
              {children}
            </div>
          </section>
        </div>
      ) : (
        <>
          {failed ? (
            <div className="inn-fallback">
              <TavernScene portId={portId} labels={labels} onPick={onPick} />
              {spots.map((spot) => (
                <button type="button" key={spot} data-corner={spot} className="quay-action" onClick={() => onPick(spot)}>
                  {labels[spot]}
                </button>
              ))}
            </div>
          ) : (
            <div className="inn-room" role="group" aria-label="Таверна: куди підійти">
              <div className="inn-glimmer" aria-hidden="true" />
              {spots.map((spot) => {
                const cost = spot === 'tables' ? sailorPrice : spot === 'bar' ? RUMOUR_PRICE : undefined
                const hintId = `${id}-${spot}`
                return (
                  <button
                    key={spot}
                    type="button"
                    className="inn-spot"
                    data-corner={spot}
                    aria-label={labels[spot]}
                    aria-describedby={hintId}
                    onClick={() => onPick(spot)}
                  >
                    <span className="inn-plaque">
                      <img src={icons[spot]} alt="" className="inn-icon" />
                      <span>
                        <strong>{labels[spot]}</strong>
                        <span className="inn-hint" id={hintId}>
                          {description[spot]}
                          {cost !== undefined && (
                            <span className="inn-price"><img src={chartArt.coin} alt="" />{cost}<span className="sr-only"> дукатів</span></span>
                          )}
                        </span>
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          {receipt && <div className="quay-notice inn-notice">{receipt}</div>}
        </>
      )}
    </section>
  )
}
