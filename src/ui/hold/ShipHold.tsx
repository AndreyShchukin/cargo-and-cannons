import { useState, type CSSProperties, type ReactNode } from 'react'
import { GOOD_IDS, GOODS, type GoodId } from '../../data/goods.ts'
import { PERISHABLES } from '../../data/perishables.ts'
import { PORTS, portTo } from '../../data/ports.ts'
import { SETTLER_KINDS } from '../../data/village.ts'
import type { Consignment, Errand } from '../../engine/errands.ts'
import { cargoLoad, type Player } from '../../engine/trade.ts'
import { formatAmount, formatDays, formatDucats, formatPrice } from '../format.ts'
import { ContrabandMark } from '../Licence.tsx'
import { HoldRibs } from '../market/OwnArt.tsx'
import { Sailor } from '../people/Person.tsx'
import { PARCHMENT_CARD } from '../theme.ts'
import { Stack } from './Stack.tsx'
import './hold.css'

type ShipHoldProps = {
  player: Player
  /** Days since the ship last stood in a port: perishable goods go by them. */
  daysAtSea?: number
  onClose: () => void
}

const isConsignment = (errand: Errand): errand is Consignment => errand.kind === 'cargo'

/** At most this many of one group stand on deck; the plate tells how many there are. */
const MOST_ON_DECK = 3

/** The ship cut open: goods in the hold, travellers on deck. The fuller she is, the deeper she sits. */
export const ShipHold = ({ player, daysAtSea = 0, onClose }: ShipHoldProps) => {
  const [picked, setPicked] = useState<string | undefined>(undefined)
  const lots = GOOD_IDS.filter((id) => player.cargo[id].quantity > 0)
  const passengers = player.passengers ?? []
  const settlers = player.settlers ?? []
  const crown = (player.errands ?? []).filter(isConsignment)
  const load = cargoLoad(player)
  const toggle = (key: string) => setPicked((now) => (now === key ? undefined : key))

  const told: ReactNode = (() => {
    const good = lots.find((id) => id === picked)
    if (good) return <GoodTold goodId={good} player={player} daysAtSea={daysAtSea} />
    const passage = passengers.find(({ id }) => id === picked)
    if (passage) {
      return (
        <>
          <b>Пасажири {portTo(passage.to)}</b>, {passage.count} ос. Заплатять{' '}
          {formatDucats(passage.fare)}, якщо прибудуть до дня {passage.dueDay}.
        </>
      )
    }
    const family = settlers.find(({ id }) => id === picked)
    if (family) {
      return (
        <>
          <b>{SETTLER_KINDS[family.kind] ?? 'Переселенці'}</b>, {family.count} ос. Пливуть на острів,
          щоб там оселитися.
        </>
      )
    }
    const errand = crown.find(({ id }) => id === picked)
    if (errand) {
      return (
        <>
          <b>Казенний вантаж</b>: {GOODS[errand.goodId].name.toLowerCase()},{' '}
          {formatAmount(errand.quantity)} од. Здати в порту {PORTS[errand.to].name} до дня{' '}
          {errand.dueDay}. Продати не можна.
        </>
      )
    }
    return load === 0 ? 'Трюм порожній. Закупи товар на ринку.' : 'Торкни товар або людей, щоб дізнатися більше.'
  })()

  const share = Math.min(1, load / player.holdCapacity)
  return (
    <div className={`${PARCHMENT_CARD} shiphold`}>
      <div className="shiphold-head">
        <h3 className="font-serif font-semibold">Трюм</h3>
        <span className="tabular-nums">
          {formatAmount(load)} / {formatAmount(player.holdCapacity)} місць
        </span>
        <button type="button" onClick={onClose} aria-label="Закрити">
          ×
        </button>
      </div>
      <div className="shiphold-view">
        <div className="shiphold-scene" style={{ '--load': share } as CSSProperties}>
          <div className="shiphold-deck">
            <DeckArt />
            {passengers.map((passage) => (
              <DeckGroup
                key={passage.id}
                label={`Пасажири ${portTo(passage.to)}`}
                plate={PORTS[passage.to].name}
                count={passage.count}
                seed={passage.dueDay}
                isPicked={picked === passage.id}
                onPick={() => toggle(passage.id)}
              />
            ))}
            {settlers.map((family) => (
              <DeckGroup
                key={family.id}
                label="Переселенці на острів"
                plate="На острів"
                count={family.count}
                seed={family.kind + 3}
                isPicked={picked === family.id}
                onPick={() => toggle(family.id)}
              />
            ))}
          </div>
          <div className="shiphold-hull">
            <HoldRibs />
            <div className="shiphold-stacks">
              {lots.map((id) => (
                <Stack
                  key={id}
                  goodId={id}
                  quantity={player.cargo[id].quantity}
                  smuggled={player.cargo[id].smuggled}
                  isPicked={picked === id}
                  onClick={() => toggle(id)}
                />
              ))}
              {crown.map(({ id, quantity }) => (
                <CrownChest key={id} quantity={quantity} isPicked={picked === id} onPick={() => toggle(id)} />
              ))}
            </div>
          </div>
          <svg className="shiphold-waves" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 10Q25 0 50 10T100 10T150 10T200 10T250 10T300 10T350 10T400 10V20H0Z" fill="#3f5a66" />
          </svg>
        </div>
      </div>
      <p className="shiphold-told" aria-live="polite">
        {told}
      </p>
    </div>
  )
}

const GoodTold = ({ goodId, player, daysAtSea }: { goodId: GoodId; player: Player; daysAtSea: number }) => {
  const lot = player.cargo[goodId]
  const perish = PERISHABLES[goodId]
  const freshLeft = perish && perish.freshDays - daysAtSea
  return (
    <>
      <b>{GOODS[goodId].name}</b>, {formatAmount(lot.quantity)} од. У середньому по{' '}
      {formatPrice(lot.averageCost)} дук.
      {freshLeft !== undefined &&
        (freshLeft > 0
          ? ` Без порту псуватиметься через ${formatDays(freshLeft)}.`
          : ' Уже псується: зайди в порт.')}
      <ContrabandMark quantity={lot.smuggled ?? 0} />
    </>
  )
}

type DeckGroupProps = {
  label: string
  plate: string
  count: number
  /** Picks the faces, so that groups differ and one group stays the same. */
  seed: number
  isPicked: boolean
  onPick: () => void
}

const DeckGroup = ({ label, plate, count, seed, isPicked, onPick }: DeckGroupProps) => (
  <button
    type="button"
    className="deck-group"
    aria-pressed={isPicked}
    aria-label={`${label}, ${count} ос.`}
    onClick={onPick}
  >
    <span className="deck-people">
      {Array.from({ length: Math.min(count, MOST_ON_DECK) }, (_, index) => (
        <Sailor key={index} portId="lisbon" index={seed * 3 + index} isSmall className="deck-person" />
      ))}
    </span>
    <span className="stack-plate">
      <b>{count}</b>
      <span>{plate}</span>
    </span>
  </button>
)

const CrownChest = ({ quantity, isPicked, onPick }: { quantity: number; isPicked: boolean; onPick: () => void }) => (
  <button
    type="button"
    className="stack"
    aria-pressed={isPicked}
    aria-label={`Казенний вантаж, ${quantity} од.`}
    onClick={onPick}
  >
    <span className="stack-heap">
      <svg viewBox="0 0 80 62" className="stack-art" style={{ width: '74px' }} aria-hidden="true">
        <g stroke="#1d0f06" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M6 26Q8 6 24 6H56Q72 6 74 26Z" fill="#8a5a30" />
          <path d="M6 26H74V58H6Z" fill="#7a4a22" />
          <path d="M16 7Q14 14 14 26V58H22V26Q22 14 24 6ZM64 7Q66 14 66 26V58H58V26Q58 14 56 6Z" fill="#c99a3b" />
          <path d="M33 22H47V38Q40 44 33 38Z" fill="#8a3a1e" />
          <path d="M35 32L34 26L37.5 28.5L40 25L42.5 28.5L46 26L45 32Z" fill="#e8c66e" strokeWidth="1" />
        </g>
      </svg>
    </span>
    <span className="stack-plate">
      <b>{formatAmount(quantity)}</b>
      <span>Казенне</span>
    </span>
  </button>
)

/** The deck seen from the bow: the mast's foot, its shrouds and the rails. */
const DeckArt = () => (
  <svg viewBox="0 0 400 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="shiphold-rig">
    <g fill="none" stroke="#5b3a1a" strokeWidth="1.8">
      <path d="M26 98L176 0M46 98L184 0M66 98L190 0M374 98L224 0M354 98L216 0M334 98L210 0" />
      <path d="M52 81H84M80 63H110M108 45H134M348 81H316M320 63H290M292 45H266" />
    </g>
    <path d="M191 0H209L212 104H188Z" fill="#8a5a30" stroke="#1d0f06" strokeWidth="2.2" />
    <path d="M189 70H211M190 40H210" stroke="#d8c08a" strokeWidth="5" />
    <path d="M4 78H20V108H4ZM380 78H396V108H380Z" fill="#7a4a22" stroke="#1d0f06" strokeWidth="2.2" />
  </svg>
)
