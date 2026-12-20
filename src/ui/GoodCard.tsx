import { PERISHABLES } from "../data/perishables.ts";
import { useState } from "react";
import { ContrabandMark } from "./Licence.tsx";
import { standingChange, type MarketOrder } from "./marketTrade.ts";
import { GOODS, type GoodId } from "../data/goods.ts";
import { buyCost, pricingAt, sellRevenue } from "../engine/market.ts";
import {
  maxBuyable,
  maxSellable,
  quoteBuy,
  quoteSell,
} from "../engine/trade.ts";
import { MARKET_SCALE, type PortId } from "../data/ports.ts";
import { termsIn, type GameState } from "../state/game.ts";
import {
  maxBuyableToDepot,
  PORTERAGE_SHARE,
  quoteBuyToDepot,
  quoteSellFromDepot,
} from "../engine/depot.ts";
import { warehouseCapacityIn, warehouseIn } from "../engine/production.ts";
import { formatAmount, formatPercent, formatPrice } from "./format.ts";
import { Barrel, Coin, Crates, GoodIcon } from "./GoodIcon.tsx";
import {
  BUY_BUTTON,
  GAIN_TEXT,
  INK_INPUT,
  LOSS_TEXT,
  SELL_BUTTON,
} from "./theme.ts";

type GoodCardProps = {
  game: GameState;
  portId: PortId;
  goodId: GoodId;
  /** Where bought goods go and sold ones come from: the ship's hold or the warehouse here. */
  via: TradeVia;
  onTrade: (order: MarketOrder) => void;
};

export type TradeVia = MarketOrder["via"];

const parseQuantity = (text: string): number => {
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

type StockLevel = 0 | 1 | 2 | 3;

const STOCK_WORDS = ["немає", "мало", "є", "багато"] as const satisfies Record<
  StockLevel,
  string
>;

/** How much the port holds next to what is normal for the good. */
const stockLevel = (goodId: GoodId, stock: number): StockLevel => {
  const share = stock / (GOODS[goodId].referenceStock * MARKET_SCALE);
  if (stock < 1) return 0;
  if (share < 0.5) return 1;
  if (share < 1.3) return 2;
  return 3;
};

/** Buying below this share of the usual price is a bargain; above the next, dear. */
const CHEAP_SHARE = 0.8;
const DEAR_SHARE = 1.3;

const STAMP =
  "rotate-[-6deg] rounded border-2 px-1.5 text-[0.65rem] font-bold tracking-widest uppercase";

const PriceStamp = ({ goodId, price }: { goodId: GoodId; price: number }) => {
  const share = price / GOODS[goodId].basePrice;
  if (share <= CHEAP_SHARE)
    return (
      <span className={`${STAMP} border-[#4f6b2a] ${GAIN_TEXT}`}>дешево</span>
    );
  if (share >= DEAR_SHARE)
    return (
      <span className={`${STAMP} border-[#8a3a1e] ${LOSS_TEXT}`}>дорого</span>
    );
  return null;
};

const PriceTag = ({ label, price }: { label: string; price: number }) => (
  <div className="flex flex-col items-center rounded border border-amber-900/25 bg-[#f4e9cc] px-2 py-1">
    <span className="text-[0.65rem] tracking-wide text-stone-500 uppercase">
      {label}
    </span>
    <span className="flex items-center gap-1 text-lg font-bold text-stone-900 tabular-nums">
      <Coin />
      {formatPrice(price)}
    </span>
  </div>
);

const STEP_BUTTON =
  "h-8 w-8 shrink-0 rounded border border-amber-900/40 bg-[#efe1bd] text-lg leading-none text-stone-800 hover:bg-[#f7ecd0] disabled:opacity-40";

const MAX_BUTTON =
  "inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded border border-amber-900/30 bg-[#f4e9cc] px-2 text-xs font-semibold whitespace-nowrap text-stone-700 tabular-nums hover:bg-[#f7ecd0] disabled:opacity-40";

/** One good on the market, as a merchant's card: picture, prices, stock, hold and the deal. */
export const GoodCard = ({
  game,
  portId,
  goodId,
  via,
  onTrade,
}: GoodCardProps) => {
  const [quantityText, setQuantityText] = useState("10");
  const { market, player } = game;
  const stock = market[portId][goodId];
  const warehouse = warehouseIn(game.estate, portId);
  const isStore = via === "store" && warehouse !== undefined;
  const lot = isStore ? warehouse[goodId] : player.cargo[goodId];
  const good = GOODS[goodId];

  const terms = termsIn(game, portId);
  const pricing = pricingAt(portId, goodId);
  const unitBuyPrice =
    buyCost(goodId, stock, 1, pricing) * (1 - terms.buyDiscount);
  const unitSellPrice =
    sellRevenue(goodId, stock, 1, pricing) * (1 - terms.spread);
  const quantity = parseQuantity(quantityText);
  const buyLimit = isStore
    ? maxBuyableToDepot({
        market,
        player,
        warehouse,
        capacity: warehouseCapacityIn(game.estate, portId),
        portId,
        goodId,
        terms,
      })
    : maxBuyable(market, player, portId, goodId, terms);
  const sellLimit = isStore ? lot.quantity : maxSellable(player, goodId);
  const buyQuote = isStore ? quoteBuyToDepot : quoteBuy;
  const sellQuote = isStore ? quoteSellFromDepot : quoteSell;
  const place = isStore ? "на складі" : "у трюмі";
  const canBuy = quantity > 0 && quantity <= buyLimit;
  const canSell = quantity > 0 && quantity <= sellLimit;
  const buyTotal = canBuy ? buyQuote(market, portId, goodId, quantity, terms) : 0;
  const sellTotal = canSell ? sellQuote(market, portId, goodId, quantity, terms) : 0;
  const warning = terms.smuggling
    ? `Контрабанда · репутація з Іспанією ${standingChange(game.reputation).delta}`
    : "";
  const margin =
    lot.quantity > 0 ? unitSellPrice / lot.averageCost - 1 : undefined;
  const level = stockLevel(goodId, stock);
  const perish = PERISHABLES[goodId];

  const step = (by: number) =>
    setQuantityText(String(Math.max(1, quantity + by)));

  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <GoodIcon goodId={goodId} className="h-14 w-14 shrink-0" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-lg font-bold text-stone-900">
              {good.name}
            </h3>
            <PriceStamp goodId={goodId} price={unitBuyPrice} />
          </div>
          <p
            className="flex items-center gap-1 text-xs text-stone-500"
            title={`Запас: ${formatAmount(Math.floor(stock))}`}
          >
            <Crates level={level} /> у порту {STOCK_WORDS[level]}
          </p>
          {perish && (
            <p
              className="text-xs text-stone-500 italic"
              title={`Після ${perish.freshDays} днів у морі щодня псується частина вантажу`}
            >
              Псується після {perish.freshDays} дн. у морі
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <PriceTag label="купити" price={unitBuyPrice} />
        <PriceTag label="продати" price={unitSellPrice} />
      </div>

      <p className="flex min-h-5 flex-wrap items-center gap-x-2 text-xs text-stone-600">
        {margin === undefined ? (
          <span className="text-stone-400 italic">
            {isStore ? "На складі немає" : "У трюмі немає"}
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1 font-semibold text-stone-800">
              {isStore ? <StoreIcon /> : <Barrel />}{" "}
              {formatAmount(lot.quantity)} {place}
            </span>
            <span>
              по {formatPrice(lot.averageCost)},{" "}
              <span
                className={`font-bold ${margin >= 0 ? GAIN_TEXT : LOSS_TEXT}`}
              >
                {margin >= 0 ? "▲" : "▼"} {formatPercent(margin)}
              </span>
            </span>
            <ContrabandMark quantity={lot.smuggled ?? 0} />
          </>
        )}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={quantity <= 1}
          className={STEP_BUTTON}
          aria-label="Менше"
        >
          −
        </button>
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={quantityText}
          onChange={(event) => setQuantityText(event.target.value)}
          aria-label={`Кількість: ${good.name}`}
          className={`h-8 w-full min-w-0 text-center! ${INK_INPUT}`}
        />
        <button
          type="button"
          onClick={() => step(1)}
          className={STEP_BUTTON}
          aria-label="Більше"
        >
          +
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setQuantityText(String(buyLimit))}
          disabled={buyLimit === 0}
          className={MAX_BUTTON}
          aria-label={`Купити найбільше: ${buyLimit} од.`}
          title={
            isStore
              ? "Найбільше, що влізе на склад і на що вистачить грошей"
              : "Найбільше, що влізе в трюм і на що вистачить грошей"
          }
        >
          <MaxArrow direction="in" />
          макс {formatAmount(buyLimit)}
        </button>
        <button
          type="button"
          onClick={() => setQuantityText(String(sellLimit))}
          disabled={sellLimit === 0}
          className={MAX_BUTTON}
          aria-label={`Продати все: ${sellLimit} од.`}
          title={isStore ? "Увесь товар зі складу" : "Увесь товар з трюму"}
        >
          <MaxArrow direction="out" />
          усе {formatAmount(sellLimit)}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onTrade({ side: "buy", via, goodId, quantity, total: buyTotal })}
          disabled={!canBuy}
          aria-label={`Купити ${quantity} од. ${isStore ? "на склад" : "в трюм"}${warning && ", " + warning}`}
          title={
            isStore
              ? `Купити на склад (носіям ${Math.round(PORTERAGE_SHARE * 100)}%)`
              : "Купити"
          }
          className={`py-1.5! ${BUY_BUTTON}`}
        >
          <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <HoldArrow direction="in" isStore={isStore} />
            {canBuy && (
              <span className="inline-flex items-center gap-1 text-sm opacity-90 tabular-nums">
                <Coin className="h-3.5 w-3.5" />
                {formatPrice(buyTotal)}
              </span>
            )}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onTrade({ side: "sell", via, goodId, quantity, total: sellTotal })}
          disabled={!canSell}
          aria-label={`Продати ${quantity} од. ${isStore ? "зі складу" : "з трюму"}${warning && ", " + warning}`}
          title={
            isStore
              ? `Продати зі складу (носіям ${Math.round(PORTERAGE_SHARE * 100)}%)`
              : "Продати"
          }
          className={`py-1.5! ${SELL_BUTTON}`}
        >
          <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <HoldArrow direction="out" isStore={isStore} />
            {canSell && (
              <span className="inline-flex items-center gap-1 text-sm opacity-90 tabular-nums">
                <Coin className="h-3.5 w-3.5" />
                {formatPrice(sellTotal)}
              </span>
            )}
          </span>
        </button>
      </div>
    </article>
  );
};

/**
 * A crate (the hold) or a gabled store with an arrow going in (buying into it)
 * or coming out (selling from it).
 */
const HoldArrow = ({
  direction,
  isStore,
}: {
  direction: "in" | "out";
  isStore: boolean;
}) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {isStore ? (
        <path d="M4 13 V21 H20 V13 M3 14 L7 10 M21 14 L17 10" />
      ) : (
        <>
          <path d="M4 12 V20 H20 V12" />
          <path d="M4 12 H9 M15 12 H20" />
        </>
      )}
      {direction === "in" ? (
        <path d="M12 2 V15 M8 11 L12 15 L16 11" />
      ) : (
        <path d="M12 16 V3 M8 7 L12 3 L16 7" />
      )}
    </g>
  </svg>
);

/** A small gabled store house, for goods kept in the warehouse ashore. */
export const StoreIcon = ({
  className = "h-4 w-4",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 24 24"
    className={`${className} shrink-0`}
    aria-hidden="true"
  >
    <path
      d="M3 11 L12 4 L21 11 V20 H3 Z"
      fill="#c9a46a"
      stroke="#5b3a1a"
      strokeWidth="1.5"
    />
    <path
      d="M9 20 V14 H15 V20"
      fill="#7a4a22"
      stroke="#5b3a1a"
      strokeWidth="1.5"
    />
    <path d="M9 14 L15 20 M15 14 L9 20" stroke="#e8d3a8" strokeWidth="1" />
  </svg>
);

/** A small arrow down to the bottom bar (take all you can) or up from it (let all go). */
const MaxArrow = ({ direction }: { direction: "in" | "out" }) => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {direction === "in" ? (
        <path d="M8 2 V10 M4.5 6.5 L8 10 L11.5 6.5 M3 14 H13" />
      ) : (
        <path d="M8 11 V3 M4.5 6.5 L8 3 L11.5 6.5 M3 14 H13" />
      )}
    </g>
  </svg>
);
