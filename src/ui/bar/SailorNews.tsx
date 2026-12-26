import { GOODS } from '../../data/goods.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { tradeTips, type TradeTip } from '../../engine/rumours.ts'
import { daysTo, loadToHeard, type Load } from '../../state/bar.ts'
import { termsIn, type GameState } from '../../state/game.ts'
import { shownDay } from '../../state/regatta.ts'
import { tavernVoyage } from '../../state/tavern.ts'
import {
  formatAmount,
  formatDays,
  formatDucats,
  formatPercent,
  formatPrice,
  formatSignedDucats,
} from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import { pirateGossip } from '../map/captainText.ts'
import { GAIN_TEXT, LOSS_TEXT } from '../theme.ts'
import { LoadLines } from './LoadLines.tsx'

type SailorNewsProps = { game: GameState; portId: PortId; about: PortId }

/** What a foreign sailor's talk is worth: the way there, and after a round, prices and dangers. */
export const SailorNews = ({ game, portId, about }: SailorNewsProps) => {
  const sighting = game.seenMarkets[about]
  const isFresh = sighting?.day === game.day
  const voyage = tavernVoyage(game, about)
  const days = daysTo(game, portId, about)
  const gossip = pirateGossip(game.fleet, PORT_POSITIONS[about])
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-stone-600">
        {knownSince(game, sighting?.day)}
        {!voyage && days !== undefined && ` · ${formatDays(days)} ходу звідси`}
      </p>
      {voyage && <OpeningPassage voyage={voyage} heard={isFresh} />}
      {isFresh && !voyage?.first && <LoadCard load={loadToHeard(game, about)} days={days} />}
      {isFresh && sighting && (
        <Tips
          about={about}
          first={!!voyage?.first}
          toThere={tradeTips(
            { portId, stocks: game.market[portId], terms: termsIn(game, portId) },
            { portId: about, stocks: sighting.stocks, terms: termsIn(game, about) },
          )}
          fromThere={tradeTips(
            { portId: about, stocks: sighting.stocks, terms: termsIn(game, about) },
            { portId, stocks: game.market[portId], terms: termsIn(game, portId) },
            2,
          )}
        />
      )}
      {isFresh && gossip && <p className="text-sm text-stone-700 italic">{gossip}</p>}
    </div>
  )
}

/** The best full load to his home at today's prices there. */
const LoadCard = ({ load, days }: { load: Load | undefined; days: number | undefined }) => (
  <div className="rounded border border-amber-900/25 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
    <p className="font-semibold text-stone-900">Найкращий вантаж туди</p>
    {load ? (
      <LoadLines load={load} />
    ) : (
      <p>
        {days === undefined
          ? 'Морем туди звідси не дістатися.'
          : 'Жоден товар звідси не окупить дороги. Подивись, що варто привезти звідти.'}
      </p>
    )}
  </div>
)

type PassageProps = { voyage: NonNullable<ReturnType<typeof tavernVoyage>>; heard: boolean }

const OpeningPassage = ({ voyage, heard }: PassageProps) => {
  const { first, days, food, expenses, reserve, spareHands, tip } = voyage
  return (
    <div className="rounded border border-amber-900/25 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
      <p className="font-semibold text-stone-900">
        {first ? 'Перший рейс' : 'У дорозі'} · {formatDays(days)}
      </p>
      {Number.isFinite(food) && (
        <p className={food < days ? LOSS_TEXT : ''}>
          Провіанту на {formatDays(food)}
          {food < days && ' · не вистачить'}
        </p>
      )}
      <p className={spareHands < 0 ? LOSS_TEXT : ''}>
        {spareHands < 0
          ? `Бракує матросів: ${-spareHands}`
          : `Матросів понад мінімум: ${spareHands}`}
      </p>
      <p>Витрати в дорозі · {formatDucats(expenses)}</p>
      {first && heard && (
        <div className="mt-2 border-t border-amber-900/25 pt-2">
          {tip ? (
            <>
              <p className="flex items-center gap-2 font-semibold text-stone-900">
                <GoodIcon goodId={tip.goodId} className="h-6 w-6" />
                {GOODS[tip.goodId].name} × {formatAmount(tip.quantity)}
              </p>
              <p>
                Купівля {formatAmount(tip.cost)} → продаж {formatDucats(tip.revenue)}
              </p>
              <p className={`font-bold ${GAIN_TEXT}`}>
                Прогноз після витрат · {formatSignedDucats(tip.net)}
              </p>
              <p className="mt-1 text-xs">
                За сьогоднішніми цінами, з урахуванням частування. Залиш у запасі ще{' '}
                {formatDucats(reserve)}.
              </p>
            </>
          ) : (
            <p>За цих умов немає поради для прибуткового рейсу. Перевір трюм, запаси й команду.</p>
          )}
        </div>
      )}
    </div>
  )
}

const knownSince = (game: GameState, day: number | undefined): string => {
  if (day === undefined) return 'Ціни там тобі ще невідомі'
  const daysAgo = game.day - day
  return daysAgo === 0
    ? 'Почув ціни сьогодні'
    : `Ціни відомі з дня ${shownDay(game, day)}, ${formatDays(daysAgo)} тому`
}

type TipsProps = { about: PortId; first: boolean; toThere: TradeTip[]; fromThere: TradeTip[] }

const Tips = ({ about, first, toThere, fromThere }: TipsProps) => (
  <div className="flex flex-col gap-2 text-sm">
    {first ? (
      <details>
        <summary className="cursor-pointer">Порівняти ціни за одиницю</summary>
        <TipList title={PORTS[about].name} tips={toThere} empty="Вигідних цін немає." />
      </details>
    ) : (
      <TipList
        title={`Що везти туди (${PORTS[about].name})`}
        tips={toThere}
        empty="Звідси туди нічого везти з вигодою."
      />
    )}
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
            <span className={`min-w-14 shrink-0 text-right font-bold tabular-nums ${GAIN_TEXT}`}>
              {formatPercent(tip.margin)}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
)

