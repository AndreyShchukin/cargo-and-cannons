import { GOODS } from '../data/goods.ts'
import { PORT_FROM, PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import { RUMOUR_PRICE, sailorsIn, tradeTips, type TradeTip } from '../engine/rumours.ts'
import type { GameState } from '../state/game.ts'
import { formatDays, formatPercent, formatPrice } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { GAIN_TEXT, SEAL_BUTTON } from './theme.ts'

type TavernPanelProps = {
  game: GameState
  portId: PortId
  onHearRumour: (about: PortId) => void
}

/** Foreign sailors at their tables: buy them a round and hear what goods cost back home. */
export const TavernPanel = ({ game, portId, onHearRumour }: TavernPanelProps) => (
  <section className="flex flex-col gap-3 font-sans">
    <p className="font-serif text-stone-700 italic">
      У задимленій залі гамір, пахне вином і смолою. За столами сидять моряки з інших портів.
      Пригости їх, і вони розкажуть, почому там товари.
    </p>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {sailorsIn(portId, game.day).map((about) => (
        <SailorTable
          key={about}
          game={game}
          portId={portId}
          about={about}
          onHear={() => onHearRumour(about)}
        />
      ))}
    </div>
    <p className="text-xs text-stone-500">
      Щодня за столами інші моряки. Почуті ціни записуються і показуються на мапі, як після власного
      візиту.
    </p>
  </section>
)

type SailorTableProps = {
  game: GameState
  portId: PortId
  about: PortId
  onHear: () => void
}

const SailorTable = ({ game, portId, about, onHear }: SailorTableProps) => {
  const sighting = game.seenMarkets[about]
  const isFresh = sighting?.day === game.day
  const canAfford = game.player.gold >= RUMOUR_PRICE
  return (
    <article className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <header className="flex items-center gap-3">
        <svg viewBox="-14 -14 28 28" className="h-10 w-10 shrink-0" aria-hidden="true">
          <CoatOfArms stateId={PORT_STATE[about]} x={0} y={0} size={24} />
        </svg>
        <div className="min-w-0">
          <h3 className="truncate font-serif text-lg font-semibold text-stone-900">
            Моряки {PORT_FROM[about]}
          </h3>
          <p className="truncate text-xs text-stone-500">{knownSince(game.day, sighting?.day)}</p>
        </div>
      </header>
      {isFresh && sighting ? (
        <Tips
          about={about}
          toThere={tradeTips(game.market[portId], sighting.stocks)}
          fromThere={tradeTips(sighting.stocks, game.market[portId], 2)}
        />
      ) : (
        <button
          type="button"
          onClick={onHear}
          disabled={!canAfford}
          className={`inline-flex items-center justify-center gap-2 whitespace-nowrap ${SEAL_BUTTON}`}
        >
          Пригостити й розпитати
          <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
            <Coin className="h-4 w-4" />
            {RUMOUR_PRICE}
          </span>
        </button>
      )}
    </article>
  )
}

const knownSince = (today: number, day: number | undefined): string => {
  if (day === undefined) return 'Ціни там тобі ще невідомі'
  const daysAgo = today - day
  return daysAgo === 0
    ? 'Почув ціни сьогодні'
    : `Ціни відомі з дня ${day}, ${formatDays(daysAgo)} тому`
}

type TipsProps = { about: PortId; toThere: TradeTip[]; fromThere: TradeTip[] }

const Tips = ({ about, toThere, fromThere }: TipsProps) => (
  <div className="flex flex-col gap-2 text-sm">
    <TipList
      title={`Що везти туди (${PORTS[about].name})`}
      tips={toThere}
      empty="Звідси туди нічого везти з вигодою."
    />
    <TipList
      title="Що везти звідти сюди"
      tips={fromThere}
      empty="Звідти сюди нічого везти з вигодою."
    />
  </div>
)

type TipListProps = { title: string; tips: TradeTip[]; empty: string }

const TipList = ({ title, tips, empty }: TipListProps) => (
  <div>
    <h4 className="mb-1 text-xs tracking-wide text-stone-500 uppercase">{title}</h4>
    {tips.length === 0 ? (
      <p className="text-stone-500 italic">{empty}</p>
    ) : (
      <ul className="flex flex-col gap-1">
        {tips.map((tip) => (
          <li key={tip.goodId} className="flex items-center gap-2">
            <GoodIcon goodId={tip.goodId} className="h-6 w-6 shrink-0" />
            <span className="truncate font-semibold text-stone-900">{GOODS[tip.goodId].name}</span>
            <span className="ml-auto shrink-0 text-stone-600 tabular-nums">
              {formatPrice(tip.buyAt)} → {formatPrice(tip.sellAt)}
            </span>
            <span className={`w-14 shrink-0 text-right font-bold tabular-nums ${GAIN_TEXT}`}>
              {formatPercent(tip.margin)}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
)
