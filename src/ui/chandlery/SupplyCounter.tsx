import { useState, type MouseEvent } from 'react'
import {
  barrelCapacity,
  barrelPrice,
  CHARGE_PRICE,
  chargeCapacity,
  FOOD_WARNING_DAYS,
  LOW_CHARGES_VOLLEYS,
  MEDICINE_PRICE,
  medicineCapacity,
} from '../../data/supplies.ts'
import { barrelsAboard, barrelsToFill, chargesOf, chestsToFill, medicineOf } from '../../engine/supplies.ts'
import type { GameState } from '../../state/game.ts'
import { foodDaysOf } from '../foodDays.ts'
import { formatAmount, formatDays } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { Chandler } from '../people/Person.tsx'
import { FillButton, Gauge, type SuppliesProps } from '../SuppliesPanel.tsx'
import { SEAL_BUTTON } from '../theme.ts'
import {
  chandlerLine,
  CRATE_PLACES,
  CRATE_SIZE,
  layOut,
  standingAt,
  takeFrom,
  type Sale,
} from './counterRules.ts'
import { CrateArt, PieceArt } from './SupplyArt.tsx'

type Ware = {
  kind: Sale['kind']
  name: string
  /** One piece, and ten of them, in the accusative: "купити бочку". */
  piece: string
  ten: string
  price: number
  /** Pieces the store room still takes. */
  room: number
  /** How full this part of the store room is, 0 to 1. */
  share: number
  aboard: string
  isLow: boolean
  buy: (quantity: number) => void
}

const waresFor = ({ game, portId, supplies }: SuppliesProps): Ware[] => {
  const { stores, ship } = game
  const days = foodDaysOf(game)
  const medicine = medicineOf(stores)
  const charges = chargesOf(stores, ship.cannons)
  const mostChests = medicineCapacity(ship.type)
  const mostCharges = chargeCapacity(ship.type)
  return [
    {
      kind: 'provisions',
      name: 'Провізія',
      piece: 'бочку провізії',
      ten: '10 бочок провізії',
      price: barrelPrice(portId),
      room: barrelsToFill(stores, ship.type),
      share: barrelsAboard(stores) / Math.max(1, barrelCapacity(ship.type)),
      aboard: Number.isFinite(days) ? `на ${formatDays(days)}` : 'без ліку',
      isLow: days <= FOOD_WARNING_DAYS,
      buy: supplies.buyProvisions,
    },
    {
      kind: 'medicine',
      name: 'Ліки',
      piece: 'скриньку ліків',
      ten: '10 скриньок ліків',
      price: MEDICINE_PRICE,
      room: chestsToFill(stores, ship.type),
      share: medicine / Math.max(1, mostChests),
      aboard: `${formatAmount(medicine)} з ${formatAmount(mostChests)}`,
      isLow: medicine === 0,
      buy: supplies.buyMedicine,
    },
    {
      kind: 'charges',
      name: 'Заряди',
      piece: 'заряд',
      ten: '10 зарядів',
      price: CHARGE_PRICE,
      room: Math.max(0, mostCharges - charges),
      share: charges / Math.max(1, mostCharges),
      aboard: `${formatAmount(charges)} з ${formatAmount(mostCharges)}`,
      isLow: ship.cannons > 0 && charges < ship.cannons * LOW_CHARGES_VOLLEYS,
      buy: supplies.buyCharges,
    },
  ]
}

/** The chandler's counter in the yard: tap a crate for ten, or the open goods for one. */
export const SupplyCounter = (props: SuppliesProps) => {
  const { game } = props
  const [sale, setSale] = useState<Sale | undefined>(undefined)
  const wares = waresFor(props)
  const open = wares.filter(({ room }) => room > 0)
  const line = chandlerLine({
    sale,
    isStoreFull: open.length === 0,
    isBroke: open.every(({ price }) => price > game.player.gold),
    isHungry: foodDaysOf(game) <= FOOD_WARNING_DAYS,
  })
  return (
    <section className="chandlery" aria-label="Прилавок із припасами">
      <div className="chandlery-keeper">
        <Chandler className="chandlery-figure" />
        <p aria-live="polite" className="chandlery-speech">
          «{line}»
        </p>
      </div>
      <div className="chandlery-bays">
        {wares.map((ware) => (
          <Bay
            key={`${ware.kind}:${game.ship.type}`}
            ware={ware}
            gold={game.player.gold}
            onSold={setSale}
          />
        ))}
      </div>
      <footer className="chandlery-foot">
        <p>Усе йде в комору корабля, трюму не займає.</p>
        <FillButton {...props} className={`h-11 shrink-0 ${SEAL_BUTTON}`} />
      </footer>
    </section>
  )
}

/** Something just bought, on its way off the counter. */
type Leaving = { id: number; row: 'crate' | 'piece'; place: number }

type BayProps = { ware: Ware; gold: GameState['player']['gold']; onSold: (sale: Sale) => void }

/** One supply's part of the counter: closed crates on the shelf, loose pieces before them. */
const Bay = ({ ware, gold, onSold }: BayProps) => {
  const [boughtCrates, setBoughtCrates] = useState<readonly number[]>([])
  const [boughtPieces, setBoughtPieces] = useState<readonly number[]>([])
  const [leaving, setLeaving] = useState<readonly Leaving[]>([])
  const [nextId, setNextId] = useState(0)
  const { crates, pieces } = layOut(ware.room)
  const cratesAt = standingAt(crates, CRATE_PLACES, boughtCrates)
  const piecesAt = standingAt(pieces, CRATE_SIZE, boughtPieces)
  const cratePrice = ware.price * CRATE_SIZE
  const canBuyPiece = pieces > 0 && gold >= ware.price

  const sell = (quantity: number, row: Leaving['row'], place: number) => {
    ware.buy(quantity)
    onSold({ kind: ware.kind, quantity })
    setLeaving((now) => [...now, { id: nextId, row, place }])
    setNextId((id) => id + 1)
  }
  const buyCrate = (event: MouseEvent<HTMLButtonElement>, place: number) => {
    keepKeyboardFocus(event)
    setBoughtCrates(takeFrom(place, crates, CRATE_PLACES, boughtCrates))
    sell(CRATE_SIZE, 'crate', place)
  }
  const buyPiece = (event: MouseEvent<HTMLButtonElement>) => {
    const place = nearestPiece(event) ?? piecesAt.at(-1)
    if (place === undefined) return
    setBoughtPieces(takeFrom(place, pieces, CRATE_SIZE, boughtPieces))
    sell(1, 'piece', place)
  }
  const leavingFrom = (row: Leaving['row']) =>
    leaving
      .filter((gone) => gone.row === row)
      .map(({ id, place }) => (
        <span
          key={`gone-${id}`}
          aria-hidden="true"
          className={`chandlery-${row} chandlery-gone`}
          style={placeStyle(row, place)}
          onAnimationEnd={() => setLeaving((now) => now.filter((gone) => gone.id !== id))}
        >
          {row === 'crate' ? <CrateArt kind={ware.kind} /> : <PieceArt kind={ware.kind} />}
        </span>
      ))

  return (
    <article className="chandlery-bay">
      <header className="chandlery-head">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-serif text-lg leading-tight font-semibold text-amber-50">
            {ware.name}
          </h3>
          <span
            className={`text-sm whitespace-nowrap tabular-nums ${ware.isLow ? 'font-semibold text-[#f0a988]' : 'text-amber-100/85'}`}
          >
            {ware.aboard}
          </span>
        </div>
        <Gauge share={ware.share} isLow={ware.isLow} />
      </header>
      <div className="chandlery-goods" data-goods>
        <div className="chandlery-row">
          <div className="chandlery-crates">
            {cratesAt.map((place) => (
              <button
                key={place}
                type="button"
                className="chandlery-crate"
                style={placeStyle('crate', place)}
                disabled={gold < cratePrice}
                aria-label={`Купити ящик: ${ware.ten} за ${formatAmount(cratePrice)} дукатів`}
                title={gold < cratePrice ? 'Не вистачає грошей на ящик' : `Ящик: ${ware.ten}`}
                onClick={(event) => buyCrate(event, place)}
              >
                <CrateArt kind={ware.kind} />
              </button>
            ))}
            {leavingFrom('crate')}
            {crates === 0 && (
              <p className="chandlery-empty">
                {ware.room === 0 ? 'Комора повна' : 'Цілий ящик не влізе'}
              </p>
            )}
          </div>
          <PriceTag label="ящик" price={cratePrice} />
        </div>
        <div className="chandlery-row">
          <button
            type="button"
            className="chandlery-pieces"
            disabled={!canBuyPiece}
            aria-label={`Купити ${ware.piece} за ${formatAmount(ware.price)} дукатів`}
            title={
              pieces > 0 && !canBuyPiece ? 'Не вистачає грошей' : `Купити ${ware.piece}`
            }
            onClick={buyPiece}
          >
            {piecesAt.map((place) => (
              <span
                key={place}
                data-place={place}
                className="chandlery-piece"
                style={placeStyle('piece', place)}
              >
                <PieceArt kind={ware.kind} />
              </span>
            ))}
            {leavingFrom('piece')}
          </button>
          <PriceTag label="штука" price={ware.price} />
        </div>
      </div>
    </article>
  )
}

/** The paper tag on the board's edge. */
const PriceTag = ({ label, price }: { label: string; price: number }) => (
  <p className="chandlery-tag">
    {label} <Coin className="h-3.5 w-3.5" />
    <b className="tabular-nums">{formatAmount(price)}</b>
  </p>
)

/** Pieces in one line across; the first line stands at the board's edge, the second behind it. */
const PIECES_ACROSS = CRATE_SIZE / 2

const placeStyle = (row: Leaving['row'], place: number) =>
  row === 'crate'
    ? { gridColumn: place + 1, gridRow: 1 }
    : { gridColumn: (place % PIECES_ACROSS) + 1, gridRow: place < PIECES_ACROSS ? 2 : 1 }

/** The piece under the finger, or the closest one to it; none for a press of a key. */
const nearestPiece = (event: MouseEvent<HTMLButtonElement>): number | undefined => {
  if (event.detail === 0) return undefined
  const distances = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-place]')].map(
    (piece) => {
      const box = piece.getBoundingClientRect()
      return {
        place: Number(piece.dataset.place),
        far: Math.hypot(
          event.clientX - (box.left + box.width / 2),
          event.clientY - (box.top + box.height / 2),
        ),
      }
    },
  )
  return distances.toSorted((a, b) => a.far - b.far)[0]?.place
}

/** The bought crate's button is gone: a player on the keyboard goes on from the next one. */
const keepKeyboardFocus = (event: MouseEvent<HTMLButtonElement>) => {
  if (event.detail !== 0) return
  const goods = event.currentTarget.closest('[data-goods]')
  requestAnimationFrame(() =>
    goods?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(),
  )
}
