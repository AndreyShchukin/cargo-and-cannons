import { useState } from 'react'
import type { GoodId } from '../../data/goods.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { BARREL_PRICE, MEDICINE_PRICE } from '../../data/supplies.ts'
import { FREE_PORT_LEVEL } from '../../data/freePort.ts'
import { TOWN_LEVEL } from '../../data/town.ts'
import { SAILOR_HIRE_PRICE } from '../../data/crew.ts'
import {
  BOAT_CHOICES,
  BOAT_SILVER,
  MARKET_GOOD_IDS,
  REQUEST_PAUSE_DAYS,
  TOWN_NAME_LENGTH,
  TOWN_NAMES,
  VILLAGE_LEVEL,
  type BoatChoice,
  type MarketGoodId,
} from '../../data/village.ts'
import { medicineCapacity } from '../../data/supplies.ts'
import { medicineOf } from '../../engine/supplies.ts'
import { levelOf } from '../../engine/career.ts'
import type { Island } from '../../engine/island.ts'
import type { Berth } from '../../engine/secrecy.ts'
import {
  areGoalsMet,
  CATCH_PRICE,
  createTown,
  goalsOf,
  endingOf,
  hasCityFlag,
  homesOf,
  requestAt,
  stallRoom,
  tidyName,
  villagePrice,
  villageSailors,
  type TownGoal,
  type Village,
} from '../../engine/village.ts'
import { dealerLots, dealerPurse } from '../../state/endings.ts'
import type { GameState } from '../../state/game.ts'
import {
  barrelsToLoad,
  catchToBuy,
  chestsFromHospital,
  hullWork,
  requestHere,
  sailorsToSign,
  toSellInVillage,
  yardShare,
  yardWork,
} from '../../state/village.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import { Figure } from '../people/Person.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import stranger from './art/stranger.svg?url'
import { BELL_ART, BUILDING_ART } from './islandArt.ts'
import { RESIDENT_LOOKS } from './islandLooks.ts'
import { Panel, Quote, SupplyBar } from './IslandParts.tsx'
import { plunderOffer } from '../../state/raiders.ts'
import { PieterCorner } from './RaiderViews.tsx'
import { ForeignMerchant, OfferRow } from './SecrecyViews.tsx'
import {
  BOAT_OPTIONS,
  BOAT_TEXT,
  BUILDING_TEXT,
  goodAmount,
  goodName,
  requestText,
  RESIDENTS,
} from './islandText.ts'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

const RULED = 'border-t border-dashed border-[#cdb88e] pt-2.5 short:pt-1.5'

const WIDE_SEAL = `${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap`

const WIDE_INK = `${INK_BUTTON} min-h-11 w-full whitespace-nowrap`

/** What still keeps the finished camp from becoming a village. */
export const VillageAhead = ({ game, island }: { game: GameState; island: Island }) => {
  const level = levelOf(game.career)
  return (
    <p className="rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-2.5 font-sans text-[15px] leading-snug short:text-sm!">
      <b>Далі село.</b> {!island.winter && 'Спершу хай мине перша зима. '}
      {level < VILLAGE_LEVEL &&
        `Люди підуть за капітаном ${VILLAGE_LEVEL}-го рівня, зараз у тебе ${level}-й.`}
    </p>
  )
}

/** The camp gets its name, and with it becomes a village. */
export const NamingView = ({ onFound }: { onFound: (name: string) => void }) => {
  const [name, setName] = useState<string>(TOWN_NAMES[0])
  const kept = tidyName(name)
  return (
    <Panel
      isWide
      title="Як назвемо місто?"
      picture={<img src={BELL_ART} alt="" className="h-full w-full object-cover" />}
    >
      <form
        className="flex flex-1 flex-col gap-3 short:gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (kept) onFound(kept)
        }}
      >
        <p className={TEXT}>
          Усі зібралися біля дзвону. Назва лишиться з містом назавжди, тож вимовляй її вголос.
        </p>
        <label className="flex flex-col gap-1 text-sm text-stone-600">
          Назва
          <input
            value={name}
            maxLength={TOWN_NAME_LENGTH}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            className="min-h-11 rounded border border-amber-900/40 bg-white/60 px-3 font-serif text-xl font-semibold text-stone-900"
          />
        </label>
        <ul className="flex flex-wrap gap-2">
          {TOWN_NAMES.map((each) => (
            <li key={each}>
              <button
                type="button"
                aria-pressed={kept === each}
                onClick={() => setName(each)}
                className={`${INK_BUTTON} min-h-11 whitespace-nowrap ${kept === each ? 'border-[#5a3a20]! bg-[#e2cd9a]!' : ''}`}
              >
                {each}
              </button>
            </li>
          ))}
        </ul>
        <button type="submit" disabled={!kept} className={`${WIDE_SEAL} mt-auto`}>
          Заснувати село
        </button>
      </form>
    </Panel>
  )
}

/** What still keeps the grown village from becoming a small town. */
export const TownAhead = ({ game }: { game: GameState }) => (
  <p className="rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-2.5 font-sans text-[15px] leading-snug short:text-sm!">
    <b>Далі містечко.</b> Сюди їхатимуть цілими вулицями, коли капітан матиме {TOWN_LEVEL}-й рівень.
    Зараз у тебе {levelOf(game.career)}-й.
  </p>
)

/** Whether the village is ready and only the captain's name is still too small. */
export const isTownAhead = (game: GameState): boolean => {
  const village = game.island?.village
  return (
    village !== undefined &&
    !village.town &&
    areGoalsMet(village) &&
    levelOf(game.career) < TOWN_LEVEL
  )
}

/** Likewise for a small town that could be a port. */
export const isPortAhead = (game: GameState): boolean => {
  const village = game.island?.village
  return (
    village?.town !== undefined &&
    !village.town.port &&
    areGoalsMet(village) &&
    levelOf(game.career) < FREE_PORT_LEVEL
  )
}

/** The village becomes a small town, said aloud under the bell. */
export const GrowingView = ({ village, onGrow }: { village: Village; onGrow: () => void }) => (
  <Panel
    isWide
    title={`«${village.name}» вже не село`}
    picture={<img src={BELL_ART} alt="" className="h-full w-full object-cover" />}
  >
    <Quote
      line={{ text: 'Я розмітив нові вулиці. Скажи слово, і почнемо.', who: RESIDENTS.tome }}
    />
    <ul className={`${TEXT} grid list-disc gap-1 pl-5`}>
      <li>Місця стане для {homesOf({ ...village, town: createTown(0) })} людей.</li>
      <li>У портах тебе чекатимуть більші гурти переселенців.</li>
      <li>Можна буде звести лікарню, верф і маяк.</li>
      <li>Поля виростуть, тож привозити треба менше хліба на кожного.</li>
    </ul>
    <button type="button" onClick={onGrow} className={`${WIDE_SEAL} mt-auto`}>
      Проголосити містечко
    </button>
  </Panel>
)

const GOAL_NAMES: Record<TownGoal['id'], string> = {
  buildings: 'Будівлі',
  people: 'Люди',
  requests: 'Прохання',
}

const Goals = ({ village }: { village: Village }) => (
  <div className={RULED}>
    <h3 className="mb-1.5 font-semibold text-stone-900 short:hidden">
      {village.town?.port?.city
        ? 'Три справи ради'
        : village.town?.port
          ? 'Щоб стати вільним містом'
          : village.town
            ? 'Щоб стати портом'
            : 'Щоб стати містечком'}
    </h3>
    <ul className="grid gap-1.5">
      {goalsOf(village).map(({ id, have, need }) => (
        <li key={id} className="flex items-center gap-3 text-sm sm:text-base short:text-sm!">
          <span className="w-24 shrink-0 whitespace-nowrap sm:w-28">{GOAL_NAMES[id]}</span>
          <span
            aria-hidden="true"
            className="h-2.5 flex-1 overflow-hidden rounded-full border border-[#b89a6a] bg-[#e4d3a8]"
          >
            <span
              className="block h-full bg-[#6f7a45]"
              style={{ width: `${Math.min(1, have / need) * 100}%` }}
            />
          </span>
          <span className="w-24 shrink-0 text-right whitespace-nowrap text-stone-600 tabular-nums">
            {formatAmount(have)} з {formatAmount(need)}
          </span>
        </li>
      ))}
    </ul>
  </div>
)

type CouncilViewProps = {
  game: GameState
  village: Village
  onMeet: () => void
}

/** The people under the bell: what they ask for, and how far the village has come. */
export const CouncilView = ({ game, village, onMeet }: CouncilViewProps) => {
  const request = requestHere(game)
  const next = requestAt(village, village.requests.length)
  const who = (request ?? next)?.who ?? 'ilse'
  const aboard = request ? game.player.cargo[request.goodId].quantity : 0
  const lastMet = village.requests.at(-1)
  return (
    <Panel
      isWide
      title={hasCityFlag(village) ? 'Рада в ратуші' : 'Рада біля дзвону'}
      picture={
        <div
          className="relative h-full w-full overflow-hidden bg-cover bg-center"
          style={{ backgroundImage: `url("${BELL_ART}")` }}
        >
          <Figure
            look={RESIDENT_LOOKS[who]}
            className="absolute top-1 left-[30%] w-32 -translate-x-1/2 sm:w-56 lg:top-auto lg:-bottom-8 lg:w-80 short:top-auto! short:-bottom-6! short:w-52!"
          />
        </div>
      }
    >
      {request ? (
        <>
          <Quote
            line={{
              text: requestText(village.requests.length),
              who: RESIDENTS[who],
            }}
          />
          <SupplyBar goodId={request.goodId} have={0} total={request.units} aboard={aboard} />
        </>
      ) : (
        <p className={TEXT}>
          {next && lastMet !== undefined
            ? `Зараз люди нічого не просять. Приходь за ${formatDays(Math.max(1, lastMet + REQUEST_PAUSE_DAYS - game.day))}.`
            : endingOf(village)?.kind === 'governor'
              ? 'Ради більше немає. За столом сидить писар із Севільї й записує, хто скільки винен.'
              : 'Люди мають усе, що просили. Решту вони зроблять самі.'}
        </p>
      )}
      {!endingOf(village) && <Goals village={village} />}
      {request && (
        <button
          type="button"
          onClick={onMeet}
          disabled={aboard < request.units}
          className={`${WIDE_SEAL} mt-auto`}
        >
          {aboard < request.units
            ? `Привези ${goodAmount(request.goodId, request.units)}`
            : `Передати ${goodAmount(request.goodId, request.units)}`}
        </button>
      )}
    </Panel>
  )
}

type DealerProps = { game: GameState; onDeal: (goodId: GoodId) => void }

/** In the pirates' harbour: a man who buys whatever is in the hold and asks nothing. */
const Dealer = ({ game, onDeal }: DealerProps) => {
  const purse = dealerPurse(game)
  if (purse === undefined) return null
  const lots = dealerLots(game)
  return (
    <section
      aria-label="Скупник"
      className="rounded border border-[#8a6440] bg-[#ecdcb6] px-2.5 py-2"
    >
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <b className="font-serif text-lg text-stone-900">Скупник</b>
        <span className="text-sm text-stone-700 tabular-nums">
          має ще {formatAmount(purse)} на цей місяць
        </span>
      </p>
      <p className="mb-1.5 text-sm text-stone-700">
        {lots.length > 0
          ? 'Бере все, на чверть дешевше, і не питає, звідки.'
          : 'Бере все й не питає, звідки. Зараз у трюмі порожньо.'}
      </p>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {lots.map(({ goodId, aboard, price, units }) => (
          <li key={goodId} className="flex items-center gap-2.5">
            <GoodIcon goodId={goodId} className="h-9 w-9 shrink-0" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-semibold text-stone-900">
                {goodName(goodId)}
              </span>
              <span className="block text-xs whitespace-nowrap text-stone-700 tabular-nums">
                {aboard} у трюмі, по {price}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onDeal(goodId)}
              disabled={units <= 0}
              aria-label={`Продати скупникові ${goodAmount(goodId, units)}`}
              className={`${INK_BUTTON} min-h-11 whitespace-nowrap tabular-nums`}
            >
              {units > 0 ? `+${formatAmount(units * price)}` : 'Без грошей'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

type MarketViewProps = {
  game: GameState
  village: Village
  onSell: (goodId: MarketGoodId) => void
  onBuyCatch: () => void
  onBuyRare: (berth: Berth) => void
  onBuyPlunder: () => void
  onDeal: (goodId: GoodId) => void
}

export const MarketView = ({
  game,
  village,
  onSell,
  onBuyCatch,
  onBuyRare,
  onBuyPlunder,
  onDeal,
}: MarketViewProps) => {
  const plunder = plunderOffer(game)
  const fish = catchToBuy(game)
  return (
    <Panel
      isWide
      title="Ринок"
      picture={<img src={BUILDING_ART.market} alt="" className="h-full w-full object-cover" />}
    >
      <p className={`${TEXT} short:hidden`}>
        Тут купують потроху й за звичайною ціною. За місяць попит повертається.
      </p>
      {/* In a port the strangers have berths of their own. */}
      {!village.town?.port && <ForeignMerchant game={game} onBuy={onBuyRare} />}
      <Dealer game={game} onDeal={onDeal} />
      {plunder && <OfferRow name="Здобич Крука" offer={plunder} onBuy={onBuyPlunder} />}
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {MARKET_GOOD_IDS.map((goodId) => {
          const units = toSellInVillage(game, goodId)
          const room = stallRoom(village, goodId)
          return (
            <li
              key={goodId}
              className="flex items-center gap-2.5 rounded border border-amber-900/20 bg-[#f4e9cc]/60 px-2 py-1"
            >
              <GoodIcon goodId={goodId} className="h-9 w-9 shrink-0" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-semibold text-stone-900">
                  {goodName(goodId)}
                </span>
                <span className="block text-xs whitespace-nowrap text-stone-600 tabular-nums">
                  {room > 0 ? `візьмуть ${room}, по ${villagePrice(goodId)}` : 'поки досить'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onSell(goodId)}
                disabled={units <= 0}
                aria-label={`Продати ${goodAmount(goodId, Math.max(0, units))}`}
                className={`${INK_BUTTON} min-h-11 whitespace-nowrap tabular-nums`}
              >
                {units > 0 ? `+${formatAmount(units * villagePrice(goodId))}` : 'Немає'}
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={onBuyCatch}
        disabled={fish === 0}
        className={`${WIDE_SEAL} mt-auto`}
      >
        {fish > 0
          ? `Купити ${goodAmount('fish', fish)} за ${formatAmount(fish * CATCH_PRICE)}`
          : village.catch < 1
            ? 'В’яленої риби ще немає'
            : 'Для риби бракує місця чи грошей'}
      </button>
    </Panel>
  )
}

type TavernViewProps = {
  game: GameState
  village: Village
  onSign: () => void
  onLoad: () => void
  onPayPieter: () => void
}

export const TavernView = ({ game, village, onSign, onLoad, onPayPieter }: TavernViewProps) => {
  const count = sailorsToSign(game)
  const barrels = barrelsToLoad(game)
  const willing = villageSailors(village, game.day)
  return (
    <Panel
      isWide
      title="Таверна"
      picture={<img src={BUILDING_ART.tavern} alt="" className="h-full w-full object-cover" />}
    >
      <Quote line={BUILDING_TEXT.tavern.line} />
      <p className={TEXT}>
        {willing > 0
          ? `Піти в море готові ${willing}. У команді зараз ${game.crew.sailors} з ${SHIP_TYPES[game.ship.type].crew.max}.`
          : 'Усі охочі вже пішли з тобою. Нові наважаться за кілька днів.'}
      </p>
      <PieterCorner game={game} onPay={onPayPieter} />
      <div className="mt-auto grid gap-2 sm:grid-cols-2 short:grid-cols-1">
        <button type="button" onClick={onLoad} disabled={barrels <= 0} className={WIDE_INK}>
          {barrels > 0
            ? `Їжа в дорогу за ${formatAmount(barrels * BARREL_PRICE)}`
            : 'Їжі на борту досить'}
        </button>
        <button type="button" onClick={onSign} disabled={count === 0} className={WIDE_SEAL}>
          {count > 0
            ? `Найняти ${count} за ${formatAmount(count * SAILOR_HIRE_PRICE)}`
            : 'Наймати нікого'}
        </button>
      </div>
    </Panel>
  )
}

export const WorkshopView = ({ game, onMend }: { game: GameState; onMend: () => void }) => {
  const { points, wood } = hullWork(game)
  const full = SHIP_TYPES[game.ship.type].hull
  const share = Math.round((game.ship.hull / full) * 100)
  const isSound = game.ship.hull >= full
  return (
    <Panel
      isWide
      title="Майстерня"
      picture={<img src={BUILDING_ART.workshop} alt="" className="h-full w-full object-cover" />}
    >
      <Quote
        line={{
          text: isSound
            ? 'Дно ціле, шви сухі. Іди вже, не дражни.'
            : 'Дошки є? Тоді залатаємо. Грошей не візьму.',
          who: RESIDENTS.tome,
        }}
      />
      <p className={TEXT}>
        Корпус цілий на {share}%. Дерева в трюмі: {game.player.cargo.wood.quantity}.
      </p>
      <button
        type="button"
        onClick={onMend}
        disabled={points <= 0}
        className={`${WIDE_SEAL} mt-auto`}
      >
        {points > 0
          ? `Залатати за ${goodAmount('wood', wood)}`
          : isSound
            ? 'Корпус цілий'
            : 'Привези дерева'}
      </button>
    </Panel>
  )
}

type HospitalViewProps = { game: GameState; onBuy: () => void }

export const HospitalView = ({ game, onBuy }: HospitalViewProps) => {
  const chests = chestsFromHospital(game)
  const aboard = medicineOf(game.stores)
  const room = medicineCapacity(game.ship.type)
  return (
    <Panel
      isWide
      title="Лікарня"
      picture={<img src={BUILDING_ART.hospital} alt="" className="h-full w-full object-cover" />}
    >
      <Quote
        line={{
          text:
            aboard >= room
              ? 'Ліки в тебе є. Лишилося не хворіти.'
              : 'Візьми скриню. Краще хай припадає пилом, ніж знадобиться порожня.',
          who: RESIDENTS.ilse,
        }}
      />
      <p className={TEXT}>
        Скринь із ліками на борту: {aboard} з {room}. Хворі матроси одужують на острові самі, біля
        криниці.
      </p>
      <button
        type="button"
        onClick={onBuy}
        disabled={chests === 0}
        className={`${WIDE_SEAL} mt-auto`}
      >
        {chests > 0
          ? `Купити ліки за ${formatAmount(chests * MEDICINE_PRICE)}`
          : aboard >= room
            ? 'Ліків на борту досить'
            : 'Бракує грошей'}
      </button>
    </Panel>
  )
}

export const ShipyardView = ({ game, onRepair }: { game: GameState; onRepair: () => void }) => {
  const { points, cost } = yardWork(game)
  const full = SHIP_TYPES[game.ship.type].hull
  const isSound = game.ship.hull >= full
  return (
    <Panel
      isWide
      title="Верф"
      picture={<img src={BUILDING_ART.shipyard} alt="" className="h-full w-full object-cover" />}
    >
      <Quote
        line={{
          text: isSound
            ? 'Стукаю по дошках, а вони дзвенять. Нічого тут лагодити.'
            : 'Витягнемо на берег і зробимо як слід. Беру мало, бо свої.',
          who: RESIDENTS.tome,
        }}
      />
      <p className={TEXT}>
        Корпус цілий на {Math.round((game.ship.hull / full) * 100)}%. Дерево на верфі своє, платиш
        лише {Math.round(yardShare(game) * 100)}% звичайної ціни.
      </p>
      <button
        type="button"
        onClick={onRepair}
        disabled={points <= 0}
        className={`${WIDE_SEAL} mt-auto`}
      >
        {points > 0
          ? `Відремонтувати за ${formatAmount(cost)}`
          : isSound
            ? 'Корпус цілий'
            : 'Бракує грошей'}
      </button>
    </Panel>
  )
}

/** Fishermen who found the island by mistake: the captain decides what becomes of them. */
export const BoatCard = ({
  game,
  onDecide,
}: {
  game: GameState
  onDecide: (choice: BoatChoice) => void
}) => (
  <Overlay titleId="boat-title" className="max-w-lg gap-3 short:max-w-3xl! short:py-3!">
    <div className="flex flex-col gap-3 short:flex-row short:gap-4">
      <img
        src={stranger}
        alt=""
        className="h-40 w-full shrink-0 rounded border border-amber-900/30 object-cover sm:h-52 short:h-auto! short:w-[36%]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 short:gap-1.5">
        <h2 id="boat-title" className="text-2xl font-bold text-stone-900 short:text-xl">
          {BOAT_TEXT.title}
        </h2>
        {BOAT_TEXT.lines.map((line) => (
          <p key={line} className="text-lg leading-snug short:text-base!">
            {line}
          </p>
        ))}
        <ul className="grid grid-cols-1 gap-2 font-sans short:gap-1.5">
          {BOAT_CHOICES.map((choice) => (
            <li key={choice}>
              <button
                type="button"
                onClick={() => onDecide(choice)}
                disabled={choice === 'silver' && game.player.gold < BOAT_SILVER}
                className={`${INK_BUTTON} flex min-h-12 w-full flex-col items-start justify-between text-left sm:flex-row sm:items-center sm:gap-3 short:min-h-11`}
              >
                <span className="text-base font-semibold whitespace-nowrap">
                  {BOAT_OPTIONS[choice].label}
                </span>
                <span className="text-sm font-normal whitespace-nowrap text-stone-600">
                  {choice === 'silver' ? formatDucats(BOAT_SILVER) : BOAT_OPTIONS[choice].note}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="font-sans text-sm text-stone-600">{BOAT_TEXT.note}</p>
      </div>
    </div>
  </Overlay>
)
