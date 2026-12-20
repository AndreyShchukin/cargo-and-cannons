import { GOODS } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import {
  SHORTAGE_NAMES,
  eventEffect,
  isGlut,
  TOWN_CLASS_NAMES,
  supplyLevel,
  supplyRatio,
  townClass,
  townSize,
  townTrend,
  type SupplyLevel,
  type TownTrend,
} from '../engine/towns.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'
import { GoodIcon } from './GoodIcon.tsx'
import { GAIN_TEXT, LOSS_TEXT } from './theme.ts'

const LEVEL_TEXT = {
  plenty: 'вдосталь',
  enough: 'вистачає',
  short: 'бракує',
} as const satisfies Record<SupplyLevel, string>

const LEVEL_STYLE = {
  plenty: GAIN_TEXT,
  enough: 'text-stone-600',
  short: LOSS_TEXT,
} as const satisfies Record<SupplyLevel, string>

const TREND_MARK = { up: '↑', down: '↓', steady: '' } as const satisfies Record<TownTrend, string>

const TREND_TEXT = {
  up: 'росте',
  down: 'занепадає',
  steady: 'тримається',
} as const satisfies Record<TownTrend, string>

type TownProps = { game: GameState; portId: PortId }

/** «Велике місто ↑»: the town's class and which way it is going. */
export const TownBadge = ({ game, portId }: TownProps) => {
  const size = townSize(game.towns, portId)
  const trend = townTrend(game.market, game.towns, portId)
  return (
    <span className="whitespace-nowrap" title={`Місто ${TREND_TEXT[trend]}`}>
      {TOWN_CLASS_NAMES[townClass(size)]}
      {trend !== 'steady' && (
        <span className={`ml-0.5 font-bold ${trend === 'up' ? GAIN_TEXT : LOSS_TEXT}`}>
          {TREND_MARK[trend]}
        </span>
      )}
    </span>
  )
}

/** A shortage going on in the town, as one short line; nothing if none. */
export const ShortageNote = ({ game, portId }: TownProps) => {
  const shortage = game.towns?.[portId]?.shortage
  if (!shortage || game.day >= shortage.until) return null
  return (
    <p className={`text-xs ${isGlut(shortage) ? '' : LOSS_TEXT}`}>
      {capitalize(SHORTAGE_NAMES[shortage.cause])}:{' '}
      {eventEffect(shortage, GOODS[shortage.good].name)} ще {formatDays(shortage.until - game.day)}
    </p>
  )
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * What the town eats and how well it is supplied today. Bringing more than
 * it needs makes it grow; bigger towns pay more for what they eat.
 */
export const TownNeeds = ({ game, portId }: TownProps) => {
  const size = townSize(game.towns, portId)
  const trend = townTrend(game.market, game.towns, portId)
  return (
    <section className="rounded-md border border-amber-900/40 bg-[#efe1bd]/60 px-3 py-2.5 font-sans">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="font-serif text-lg font-bold text-stone-900">Потреби міста</h3>
        <p className="text-sm text-stone-700">
          <TownBadge game={game} portId={portId} /> · {TREND_TEXT[trend]}
        </p>
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
        {PORTS[portId].consumes.map((goodId) => {
          const level = supplyLevel(supplyRatio(game.market, portId, goodId, size))
          return (
            <li key={goodId} className="flex items-center gap-1.5 text-sm">
              <GoodIcon goodId={goodId} className="h-7 w-7 shrink-0" />
              <span className="whitespace-nowrap">
                {GOODS[goodId].name}:{' '}
                <span className={`font-semibold ${LEVEL_STYLE[level]}`}>{LEVEL_TEXT[level]}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <ShortageNote game={game} portId={portId} />
      <p className="mt-1 text-xs text-stone-500">
        Привозь більше, ніж треба, і місто ростиме: платитиме більше, а оренда домів зросте.
      </p>
    </section>
  )
}
