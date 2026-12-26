import { useState, type FormEvent, type MouseEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { playKnock } from '../../audio/tableSounds.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../../data/goods.ts'
import type { PortId } from '../../data/ports.ts'
import { WAREHOUSE_LEVELS, WAREHOUSE_UPKEEP_PER_LEVEL, warehouseLevel } from '../../data/workshops.ts'
import { freeWarehouseSpace } from '../../engine/production.ts'
import { freeHoldSpace, type Cargo, type Player } from '../../engine/trade.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { LotArt } from '../market/LotArt.tsx'
import { LotRow } from '../market/LotRow.tsx'
import { lotsFrom, type Lot } from '../market/marketRules.ts'
import { HoldRibs, StoreShelves } from '../market/OwnArt.tsx'
import { useLotDrag } from '../market/useLotDrag.ts'
import { Sailor } from '../people/Person.tsx'
import { INK_BUTTON, INK_INPUT, SEAL_BUTTON } from '../theme.ts'
import { Stack } from './Stack.tsx'
import '../market/market.css'
import './hold.css'

/** The two sides goods are carried between. */
const SIDES = ['store', 'hold'] as const

type Side = (typeof SIDES)[number]

type Picked = { side: Side; goodId: GoodId }

type Load = Lot & { from: Side; goodId: GoodId }

const OTHER = { store: 'hold', hold: 'store' } as const satisfies Record<Side, Side>

const WAY = { store: 'Зі складу в трюм', hold: 'Із трюму на склад' } as const satisfies Record<Side, string>

const FULL = { store: 'Склад повний', hold: 'Трюм повний' } as const satisfies Record<Side, string>

type StoreRoomProps = {
  portId: PortId
  capacity: number
  /** On the warehouse's own page: what the next level offers, if there is one. */
  upgrade?: { price: number; capacity: number; upkeep: number; onUpgrade: () => void } | undefined
  warehouse: Cargo
  player: Player
  /** At a workshop only its goods are shown, with an empty place for those that are missing. */
  goodIds?: readonly GoodId[]
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

/**
 * The storehouse and the ship's hold side by side. Point at a pile and the porters carry some of it
 * across: one, ten, a hundred or all, by a tap or by dragging. It costs nothing and can be undone.
 */
export const StoreRoom = (props: StoreRoomProps) => {
  const { portId, capacity, upgrade, warehouse, player, goodIds, onStore, onTake } = props
  const [wanted, setWanted] = useState<Picked | undefined>(undefined)
  const cargoOf = { store: warehouse, hold: player.cargo } as const
  const room = { store: freeWarehouseSpace(warehouse, capacity), hold: freeHoldSpace(player) } as const

  const quantityOf = ({ side, goodId }: Picked) => cargoOf[side][goodId].quantity
  const flipped = wanted && { ...wanted, side: OTHER[wanted.side] }
  // Once a pile has gone across whole, the porters stand by it on the other side.
  const picked = [wanted, flipped].find((each) => each && quantityOf(each) > 0)
  const limitOf = (from: Picked) => Math.max(0, Math.min(quantityOf(from), room[OTHER[from.side]]))
  const limit = picked ? limitOf(picked) : 0

  const carry = (from: Picked, size: number) => {
    const quantity = Math.min(size, limitOf(from))
    setWanted(from)
    if (quantity <= 0) return
    playKnock()
    const move = from.side === 'hold' ? onStore : onTake
    move(from.goodId, quantity)
  }
  const { held, over, grab, isDragEnd } = useLotDrag<Side, Load>(SIDES, (load, to) => {
    if (to !== load.from) carry({ side: load.from, goodId: load.goodId }, load.size)
  })

  const shown = (side: Side) =>
    goodIds
      ? goodIds.filter((goodId) => side === 'store' || cargoOf[side][goodId].quantity > 0)
      : GOOD_IDS.filter((goodId) => cargoOf[side][goodId].quantity > 0)

  const bay = (side: Side) => {
    const goods = shown(side)
    return (
      <div
        className={`storeroom-bay is-${side}`}
        data-zone={side}
        data-over={held && over === side && held.from !== side ? '' : undefined}
      >
        {side === 'store' ? <StoreShelves /> : <HoldRibs />}
        <div className="storeroom-head">
          <h3>{side === 'store' ? 'Склад' : 'Твій трюм'}</h3>
          <span>вільно {formatAmount(Math.max(0, room[side]))}</span>
        </div>
        {side === 'store' && upgrade && (
          <div className="storeroom-sign">
            <button
              type="button"
              onClick={upgrade.onUpgrade}
              disabled={player.gold < upgrade.price}
              className={`${INK_BUTTON} flex items-center gap-1.5 whitespace-nowrap`}
            >
              Розширити до {formatAmount(upgrade.capacity)}
              <Coin className="h-4 w-4" /> {formatAmount(upgrade.price)}
            </button>
            <span>утримання {formatAmount(upgrade.upkeep)} дук. на день</span>
          </div>
        )}
        <div className="storeroom-stacks">
          {goods.length === 0 && (
            <p className="haggle-empty">{side === 'store' ? 'Полиці порожні' : 'Тут порожньо'}</p>
          )}
          {goods.map((goodId) => {
            const { quantity, smuggled } = cargoOf[side][goodId]
            return (
              <Stack
                key={goodId}
                goodId={goodId}
                quantity={quantity}
                smuggled={smuggled}
                isPicked={picked?.side === side && picked.goodId === goodId}
                disabled={quantity === 0}
                onPointerDown={(event: PointerEvent) =>
                  grab(event, { from: side, goodId, kind: 'all', size: quantity })
                }
                onClick={(event: MouseEvent) => {
                  if (!isDragEnd(event.detail)) setWanted({ side, goodId })
                }}
              />
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <section className={`storeroom ${goodIds ? 'is-short' : ''}`} aria-label="Склад і трюм">
      {bay('store')}
      {bay('hold')}
      <div className={`storeroom-porters ${picked ? 'is-called' : ''}`}>
        <Sailor portId={portId} index={4} isSmall className="storeroom-porter" />
        {picked ? (
          <>
            <div className="storeroom-order">
              <p>
                {WAY[picked.side]}: <b>{GOODS[picked.goodId].name.toLowerCase()}</b>
              </p>
              <ExactLoad
                key={`${picked.side}/${picked.goodId}`}
                name={GOODS[picked.goodId].name}
                limit={limit}
                onCarry={(quantity) => carry(picked, quantity)}
              />
            </div>
            <LotRow
              lots={lotsFrom(limit)}
              goodId={picked.goodId}
              verb={WAY[picked.side]}
              empty={FULL[OTHER[picked.side]]}
              propsFor={(lot) => ({
                onPointerDown: (event) => grab(event, { ...lot, from: picked.side, goodId: picked.goodId }),
                onClick: (event) => {
                  if (!isDragEnd(event.detail)) carry(picked, lot.size)
                },
              })}
            />
          </>
        ) : (
          <p className="haggle-speech">
            «Покажи на товар, капітане, і ми його перенесемо. Або перетягни сам на інший бік.»
          </p>
        )}
      </div>
      {held &&
        createPortal(
          <div className="haggle-held" style={{ left: held.x, top: held.y }}>
            <LotArt kind={held.kind} goodId={held.goodId} className={`lot-${held.kind}`} />
          </div>,
          document.body,
        )}
    </section>
  )
}

/** For an amount that is neither one, ten nor a hundred. */
const ExactLoad = ({ name, limit, onCarry }: { name: string; limit: number; onCarry: (quantity: number) => void }) => {
  const [text, setText] = useState('')
  const quantity = Number(text)
  const isValid = text !== '' && Number.isInteger(quantity) && quantity > 0 && quantity <= limit
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!isValid) return
    onCarry(quantity)
    setText('')
  }
  return (
    <form className="storeroom-exact" onSubmit={submit}>
      <input
        type="number"
        min={1}
        max={limit}
        step={1}
        inputMode="numeric"
        placeholder="скільки"
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-label={`Скільки перенести: ${name}`}
        className={INK_INPUT}
      />
      <button type="submit" disabled={!isValid} className={INK_BUTTON}>
        Нести
      </button>
    </form>
  )
}

/** The storehouse while it still belongs to someone else: empty shelves and a board on the door. */
export const StoreForSale = ({ gold, onBuy }: { gold: number; onBuy: () => void }) => {
  const [{ capacity, price }] = WAREHOUSE_LEVELS
  return (
    <section className="storeroom is-for-sale" aria-label="Склад на продаж">
      <div className="storeroom-bay is-store">
        <StoreShelves />
        <div className="storeroom-board">
          <h3>Склад на продаж</h3>
          <p>
            {formatAmount(capacity)} місць для будь-якого товару, згодом до{' '}
            {formatAmount(warehouseLevel(WAREHOUSE_LEVELS.length).capacity)}. Утримання{' '}
            {formatAmount(WAREHOUSE_UPKEEP_PER_LEVEL)} дук. на день.
          </p>
          <button
            type="button"
            onClick={onBuy}
            disabled={gold < price}
            className={`${SEAL_BUTTON} inline-flex items-center gap-2 whitespace-nowrap`}
          >
            Купити за <Coin /> {formatAmount(price)}
          </button>
        </div>
      </div>
    </section>
  )
}
