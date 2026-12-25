import type { Reward, Tier } from '../../data/achievements.ts'
import type { GoodId } from '../../data/goods.ts'
import { GOODS } from '../../data/goods.ts'
import type { ClaimBar } from '../../state/achievements.ts'
import { formatAmount, formatDucats } from '../format.ts'

export const TIER_NAME: Record<Tier, string> = {
  copper: 'Мідь',
  bronze: 'Бронза',
  silver: 'Срібло',
  gold: 'Золото',
  legend: 'Легенда',
}

/** «25 вина»: goods given as rewards, in the case a number asks for. */
const GOOD_AFTER_NUMBER: Partial<Record<GoodId, string>> = {
  wine: 'вина',
  fineSpices: 'тонких прянощів',
  cocoa: 'какао',
  grain: 'зерна',
  wood: 'дерева',
  silver: 'срібла',
}

/** «600 дукатів», «25 вина», «20 000 досвіду + очко навичок». */
export const rewardText = (reward: Reward): string => {
  switch (reward.kind) {
    case 'ducats':
      return formatDucats(reward.ducats)
    case 'xp':
      return `${formatAmount(reward.xp)} досвіду${reward.skillPoint ? ' + очко навичок' : ''}`
    case 'goods':
      return `${reward.units} ${GOOD_AFTER_NUMBER[reward.goodId] ?? GOODS[reward.goodId].name.toLowerCase()}`
    case 'provisions':
      return `${reward.barrels} діжок провізії`
    case 'cannons':
      return `${reward.cannons} гармати`
  }
}

/** The same for a button of one line, where the skill point leaves no room for more. */
export const shortRewardText = (reward: Reward): string =>
  reward.kind === 'xp' && reward.skillPoint
    ? `${formatAmount(reward.xp)} + очко`
    : rewardText(reward)

/** Why a reward still waits, short enough for one line on a phone. */
export const claimBarText = (bar: ClaimBar): string => {
  switch (bar.kind) {
    case 'at-sea':
      return 'Забереш у порту'
    case 'no-hold':
      return `У трюмі бракує місць: ${formatAmount(bar.short)}`
    case 'no-gun-ports':
      return `Бракує гарматних портів: ${bar.short}`
  }
}
