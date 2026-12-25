import './market.css'
import { useState } from 'react'
import { GOOD_IDS, type GoodId } from '../../data/goods.ts'
import { tradedGoods, type PortId } from '../../data/ports.ts'
import type { RelicId } from '../../data/relics.ts'
import { warehouseIn } from '../../engine/production.ts'
import type { GameState } from '../../state/game.ts'
import { SmugglingDialog } from '../Licence.tsx'
import { needsSmugglingConfirmation, type MarketOrder, type TradeVia } from '../marketTrade.ts'
import type { Notice } from '../useGame.ts'
import { HaggleTable } from './HaggleTable.tsx'
import { AntiquaryStall, ApothecaryStall } from './RarityStall.tsx'
import { MarketSquare } from './MarketSquare.tsx'
import { isGoodSpot, type MarketSpotId } from './marketSpots.ts'

type Trade = (goodId: GoodId, quantity: number) => void

type MarketProps = {
  game: GameState
  portId: PortId
  notice: Notice | undefined
  smugglingConfirmed: boolean
  spot: MarketSpotId | undefined
  onSpot: (spot: MarketSpotId) => void
  onBuy: Trade
  onSell: Trade
  onBuyToStore: Trade
  onSellFromStore: Trade
  onBuyLicence: () => void
  onSellRelic: (relic: RelicId) => void
  onSellAmbergris: () => void
}

/** The port's own goods, and any the captain carries or keeps in the warehouse here. */
const shownGoods = (game: GameState, portId: PortId): GoodId[] => {
  const traded = tradedGoods(portId)
  const warehouse = warehouseIn(game.estate, portId)
  return GOOD_IDS.filter(
    (goodId) =>
      traded.includes(goodId) ||
      game.player.cargo[goodId].quantity > 0 ||
      (warehouse?.[goodId].quantity ?? 0) > 0,
  )
}

/** The market: the square with its stalls, and the stall the captain has walked up to. */
export const Market = (props: MarketProps) => {
  const { game, portId, notice, smugglingConfirmed, spot, onSpot } = props
  const [chosenVia, setVia] = useState<TradeVia>('hold')
  const [pending, setPending] = useState<MarketOrder>()
  const via = warehouseIn(game.estate, portId) ? chosenVia : 'hold'
  const submit = (order: MarketOrder) => {
    setPending(undefined)
    const buy = order.via === 'store' ? props.onBuyToStore : props.onBuy
    const sell = order.via === 'store' ? props.onSellFromStore : props.onSell
    const trade = order.side === 'buy' ? buy : sell
    trade(order.goodId, order.quantity)
  }
  const requestTrade = (order: MarketOrder) => {
    if (needsSmugglingConfirmation(game, smugglingConfirmed)) setPending(order)
    else submit(order)
  }
  if (spot === 'antiquary')
    return <AntiquaryStall game={game} portId={portId} onSell={props.onSellRelic} />
  if (spot === 'apothecary')
    return <ApothecaryStall game={game} portId={portId} onSell={props.onSellAmbergris} />
  const goods = shownGoods(game, portId)
  return (
    <>
      {pending && (
        <SmugglingDialog
          game={game}
          portId={portId}
          order={pending}
          onCancel={() => setPending(undefined)}
          onConfirm={() => submit(pending)}
          onBuyLicence={props.onBuyLicence}
        />
      )}
      {spot && isGoodSpot(spot) ? (
        <HaggleTable
          key={`${spot}/${via}`}
          game={game}
          portId={portId}
          goodId={spot}
          via={via}
          notice={notice}
          onVia={setVia}
          onTrade={requestTrade}
        />
      ) : (
        <MarketSquare game={game} portId={portId} goods={goods} via={via} onPick={onSpot} />
      )}
    </>
  )
}
