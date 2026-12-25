import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { SUPPLY_PRICE_CAP } from '../data/convoys.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import { ISLAND_POSITION } from '../data/island.ts'
import { PORT_POSITIONS } from '../data/map.ts'
import { OPEN_PORT_IDS, PORTS, tradedGoods, type PortId } from '../data/ports.ts'
import { FLEET_LOSS } from '../data/secrecy.ts'
import { daysToIsland, type Convoy } from '../engine/convoys.ts'
import { suppliesWanted } from '../engine/islandSupplies.ts'
import { warehouseIn } from '../engine/production.ts'
import { distanceBetween } from '../engine/travel.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'
import { GoodIcon } from './GoodIcon.tsx'
import { Arms } from './RouteWizard.tsx'
import { seenPrices } from './seenPrices.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'
import { CloseButton, Overlay } from './treasure/Overlay.tsx'

/** How many of the ports nearest to the island are offered. */
const PORTS_SHOWN = 8

const milesToIsland = (portId: PortId): number =>
  distanceBetween(PORT_POSITIONS[portId], ISLAND_POSITION)

const NEAREST = [...OPEN_PORT_IDS].sort((a, b) => milesToIsland(a) - milesToIsland(b))

/** The nearest ports, with the one chosen already and the one she lies in, wherever they are. */
const portsFor = ({ port, supply }: Convoy): PortId[] => {
  const near = NEAREST.slice(0, PORTS_SHOWN)
  const own = [supply?.port, port].filter((id) => id !== undefined)
  return [...near, ...new Set(own.filter((id) => !near.includes(id)))]
}

type SupplyDialogProps = {
  game: GameState
  convoy: Convoy
  onSave: (port: PortId) => void
  /** Takes her off the run: she goes back to the port and waits. */
  onStop: () => void
  onClose: () => void
}

/** Sets a ship of the fleet to carrying bread and building goods to the island: only the port is chosen. */
export const SupplyDialog = ({ game, convoy, onSave, onStop, onClose }: SupplyDialogProps) => {
  const ports = portsFor(convoy)
  const [chosen, setChosen] = useState<PortId>(convoy.supply?.port ?? ports[0] ?? 'madeira')
  return createPortal(
    <div className="fixed inset-0 z-50">
      <Overlay titleId="supply-title" onClose={onClose} className="max-w-xl short:max-w-3xl">
        <div className="flex flex-col gap-3 font-sans short:gap-2">
          <header className="flex items-start justify-between gap-3">
            <h2
              id="supply-title"
              className="font-serif text-xl leading-tight font-bold text-stone-900 sm:text-2xl"
            >
              Припаси на острів
            </h2>
            <CloseButton onClose={onClose} />
          </header>
          <p className="text-sm text-stone-700">
            Капітан сам купує хліб і матеріали для будівель, везе їх на острів і повертається по
            нові. Гроші бере з твого гаманця. Якщо в порту є твій склад, спершу бере звідти.
          </p>
          <div className="flex flex-col gap-3 short:grid short:grid-cols-2 short:gap-4">
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold text-stone-900">Звідки возити</h3>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 short:grid-cols-2!">
                {ports.map((port) => (
                  <PortChoice
                    key={port}
                    port={port}
                    days={daysToIsland(convoy, port, game.estate.perks)}
                    isOn={port === chosen}
                    onClick={() => setChosen(port)}
                  />
                ))}
              </div>
            </section>
            <Needs game={game} convoy={convoy} port={chosen} />
          </div>
          <footer className="sticky -bottom-4 -mx-4 -mb-4 flex flex-wrap justify-end gap-2 border-t border-amber-900/30 bg-[#f4e9cc] px-4 py-2.5 sm:-mx-5 sm:px-5">
            {convoy.supply && (
              <button
                type="button"
                onClick={onStop}
                className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
              >
                Припинити рейси
              </button>
            )}
            <button
              type="button"
              onClick={() => onSave(chosen)}
              className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
            >
              Віддати наказ
            </button>
          </footer>
        </div>
      </Overlay>
    </div>,
    document.body,
  )
}

type PortChoiceProps = { port: PortId; days: number; isOn: boolean; onClick: () => void }

const PortChoice = ({ port, days, isOn, onClick }: PortChoiceProps) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className={`flex min-h-12 items-center gap-2 rounded border px-2 py-1 text-left text-sm ${isOn ? 'border-amber-950 bg-amber-100 ring-2 ring-amber-900/40' : 'border-amber-900/30 bg-[#fbf5e4] hover:bg-amber-50'}`}
  >
    <Arms port={port} className="h-6 w-6" />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold text-stone-900">{PORTS[port].name}</span>
      <span className="block text-xs text-stone-600">{formatDays(days)} шляху</span>
    </span>
  </button>
)

type Need = { goodId: GoodId; units: number }

/** The same good asked for twice, for bread now and for the store, is one line. */
const summed = (needs: readonly Need[]): Need[] => {
  const goods = [...new Set(needs.map(({ goodId }) => goodId))]
  return goods.map((goodId) => ({
    goodId,
    units: needs
      .filter((need) => need.goodId === goodId)
      .reduce((sum, { units }) => sum + units, 0),
  }))
}

type NeedsProps = { game: GameState; convoy: Convoy; port: PortId }

/** What the island lacks today, and which of it this port cannot give. */
const Needs = ({ game, convoy, port }: NeedsProps) => {
  const { island, estate } = game
  const needs = useMemo(
    () => (island ? summed(suppliesWanted(island, daysToIsland(convoy, port, estate.perks))) : []),
    [island, convoy, port, estate.perks],
  )
  const seen = seenPrices(game, port)
  const store = warehouseIn(estate, port)
  const problemOf = (goodId: GoodId): string | undefined => {
    if (store && store[goodId].quantity > 0) return undefined
    if (!tradedGoods(port).includes(goodId)) return 'тут не продають'
    if (seen && seen.price(goodId) > GOODS[goodId].basePrice * SUPPLY_PRICE_CAP)
      return 'тут задорого'
    return undefined
  }
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-semibold text-stone-900">Чого бракує на острові</h3>
      {needs.length === 0 ? (
        <p className="text-sm text-stone-600">Зараз усього вдосталь. Корабель чекатиме в порту.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3 short:grid-cols-2!">
          {needs.map(({ goodId, units }) => {
            const problem = problemOf(goodId)
            return (
              <li key={goodId} className="flex items-center gap-2 text-sm">
                <GoodIcon goodId={goodId} className="h-8 w-8 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-stone-900">
                    {GOODS[goodId].name} <span className="tabular-nums">{units}</span>
                  </span>
                  {problem && <span className={`block text-xs ${LOSS_TEXT}`}>{problem}</span>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-xs text-stone-600">
        Дорожче ніж удвічі від звичайної ціни капітан не купує.
        {island?.village?.town && ` Кожен приїзд зменшує таємницю на ${FLEET_LOSS}.`}
      </p>
    </section>
  )
}
