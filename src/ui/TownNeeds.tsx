import { GOODS } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  SHORTAGE_NAMES,
  eventEffect,
  isGlut,
  TOWN_CLASS_NAMES,
  townClass,
  townSize,
  townTrend,
  type TownTrend,
} from '../engine/towns.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'
import { GAIN_TEXT, LOSS_TEXT } from './theme.ts'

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
