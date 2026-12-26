import { convoysOf } from '../engine/convoys.ts'
import type { ConvoyActions } from './fleet/fleetActions.ts'
import { HarbourFleet } from './fleet/HarbourFleet.tsx'
import type { PortId } from '../data/ports.ts'
import {
  SHIP_TYPES,
  SHIPYARD_TYPES,
  type ShipTypeId,
} from '../data/ships.ts'
import {
  buildDays,
  holdFor,
  orderDeposit,
  shipDeal,
} from '../engine/shipyard.ts'
import { cargoLoad } from '../engine/trade.ts'
import { commandBarHere, fleetLimitOf, type GameState } from '../state/game.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { titleFor } from '../engine/titles.ts'
import { formatAmount, formatDays } from './format.ts'
import { DryDock } from './dock/DryDock.tsx'
import { ForSale, OnStocks } from './dock/Slipways.tsx'
import { SupplyCounter } from './chandlery/SupplyCounter.tsx'
import type { SuppliesActions } from './SuppliesPanel.tsx'
import {
  ShipCatalog,
  type Action,
  type CatalogOffer,
} from './ShipCatalog.tsx'
import { useState } from 'react'

type ShipyardPanelProps = {
  game: GameState
  portId: PortId
  onBuyShip: (type: ShipTypeId) => void
  onBuyConvoyShip: (type: ShipTypeId) => void
  onOrderShip: (type: ShipTypeId) => void
  onCollectShip: () => void
  onCollectShipForFleet: () => void
  onBuyCannons: (quantity: number) => void
  onSellCannons: (quantity: number) => void
  onRepair: (points?: number) => void
  supplies: SuppliesActions
  convoyActions: ConvoyActions
}


/**
 * The yard: the chandler's counter, the player's ship in the dry dock, any ship on
 * order growing on the stocks, and the ships this yard sells and builds.
 */
export const ShipyardPanel = (props: ShipyardPanelProps) => {
  const { game, portId } = props
  // The yard's book of ships, open at one kind or at its first page.
  const [book, setBook] = useState<{ at?: ShipTypeId } | undefined>(undefined)
  // A race is sailed in the ship it began in: the yard only mends her.
  if (game.regatta)
    return (
      <section className="flex flex-col gap-4 font-sans">
        <SupplyCounter game={game} portId={portId} supplies={props.supplies} />
        <DryDock {...props} />
      </section>
    )
  return (
    <section className="flex flex-col gap-4 font-sans">
      <SupplyCounter game={game} portId={portId} supplies={props.supplies} />
      <DryDock {...props} />
      <div className={`grid grid-cols-1 items-start gap-4 ${game.order ? 'md:grid-cols-2' : ''}`}>
        {game.order && <OnStocks game={game} portId={portId} {...orderActions(props)} />}
        <ForSale game={game} portId={portId} onOpen={(at) => setBook(at ? { at } : {})} />
      </div>
      <HarbourFleet game={game} portId={portId} actions={props.convoyActions} />
      {book && (
        <ShipCatalog
          offers={catalogOffers(props)}
          portId={portId}
          game={game}
          {...(book.at && { startAt: book.at })}
          onClose={() => setBook(undefined)}
        />
      )}
    </section>
  )
}

/** One card in the catalogue for each kind of ship this yard has ready or builds. */
const catalogOffers = (props: ShipyardPanelProps): CatalogOffer[] => {
  const { game, portId } = props
  const stock = game.yards[portId].stock
  const built: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  const kinds = [...new Set([...stock, ...built])]
  return kinds.map((type) => {
    const ready = stock.filter((t) => t === type).length
    const actions: Action[] = []
    if (ready > 0) {
      actions.push(buyAction(game, type, () => props.onBuyShip(type)))
      actions.push(convoyAction(game, type, () => props.onBuyConvoyShip(type)))
    }
    if (built.includes(type)) actions.push(orderAction(game, type, () => props.onOrderShip(type)))
    // No money opens a yard to a captain of too low a rank, or without the crown's patent.
    const bar = commandText(game, portId, type)
    return {
      type,
      ready,
      isBuilt: built.includes(type),
      // The reason shows once, under the first button; the others are simply shut.
      actions: bar
        ? actions.map((action, i) => ({ ...action, blocked: i === 0 ? bar : '' }))
        : actions,
    }
  })
}

/** Why the yard will not deal with this captain for this ship, in words; none when it will. */
const commandText = (game: GameState, portId: PortId, type: ShipTypeId): string | undefined => {
  const bar = commandBarHere(game, portId, type)
  if (bar === 'rank-too-low') {
    const title = titleFor(type)
    return `Потрібне звання «${title.name}» (рівень ${title.level})`
  }
  if (bar === 'no-patent')
    return `Потрібен патент корони: стань другом держави ${STATES[PORT_STATE[portId]].name}`
  return undefined
}

const buyAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const deal = shipDeal(game.ship, type)
  const blocked =
    cargoLoad(game.player) > holdFor(game.career, type)
      ? 'Твій вантаж не влізе в її трюм'
      : game.player.gold < deal.due
        ? 'Не вистачає грошей'
        : undefined
  return {
    label: 'Купити',
    ducats: Math.max(0, deal.due),
    ...(blocked && { blocked }),
    note: dealNote(deal.tradeIn, deal.cannonsSold, deal.cannonRefund),
    onClick,
  }
}

const convoyAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const price = SHIP_TYPES[type].price
  const blocked =
    convoysOf(game.convoys).length >= fleetLimitOf(game)
      ? `Більше ${fleetLimitOf(game)} конвоїв не втримати: ще один із наступним званням`
      : game.player.gold < price
        ? 'Не вистачає грошей'
        : undefined
  return {
    label: 'Для конвою',
    ducats: price,
    ...(blocked && { blocked }),
    note: 'Другий корабель: найми в таверні капітана, і він возитиме товари сам.',
    onClick,
  }
}

const orderAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const deposit = orderDeposit(type)
  const blocked = game.order
    ? 'Уже є замовлення: одне за раз'
    : game.player.gold < deposit
      ? 'Не вистачає на завдаток'
      : undefined
  return {
    label: 'Замовити',
    ducats: deposit,
    ...(blocked && { blocked }),
    note: `Завдаток 30%, будують ${formatDays(buildDays(type))}. Решту платиш, коли забираєш.`,
    onClick,
  }
}

const dealNote = (tradeIn: number, cannonsSold: number, refund: number): string =>
  `Старий корабель у залік: ${formatAmount(tradeIn)}.` +
  (cannonsSold > 0
    ? ` ${formatAmount(cannonsSold)} гармат не влізуть, верф викупить їх за ${formatAmount(refund)}.`
    : '')

/** What can be done with the ordered ship once she is ready. */
const orderActions = ({ game, onCollectShip, onCollectShipForFleet }: ShipyardPanelProps) => {
  const type = game.order?.type ?? game.ship.type
  const deal = shipDeal(game.ship, type, game.order?.paid)
  const blocked =
    cargoLoad(game.player) > holdFor(game.career, type)
      ? 'Твій вантаж не влізе в її трюм'
      : game.player.gold < deal.due
        ? 'Не вистачає грошей на решту'
        : undefined
  const collect: Action = {
    label: 'Забрати',
    ducats: Math.max(0, deal.due),
    ...(blocked && { blocked }),
    note: dealNote(deal.tradeIn, deal.cannonsSold, deal.cannonRefund),
    onClick: onCollectShip,
  }
  return { collect, toFleet: fleetAction(game, onCollectShipForFleet) }
}

/** Sending the ordered ship to the fleet: the rest of her price, no trade-in, a captain hired later. */
const fleetAction = (game: GameState, onClick: () => void): Action => {
  const { order } = game
  const due = order ? Math.max(0, SHIP_TYPES[order.type].price - order.paid) : 0
  const blocked =
    convoysOf(game.convoys).length >= fleetLimitOf(game)
      ? `У флоті вже ${fleetLimitOf(game)}, більше не втримати: ще один із наступним званням`
      : game.player.gold < due
        ? 'Не вистачає грошей на решту'
        : undefined
  return {
    label: 'У флот',
    ducats: due,
    ...(blocked && { blocked }),
    note: 'Свій корабель лишаєш. Нова чекатиме в гавані: найми їй капітана в таверні.',
    onClick,
  }
}
