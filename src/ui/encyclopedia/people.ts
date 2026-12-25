import { ACHIEVEMENT_IDS, achievement, isHidden, type Reward } from '../../data/achievements.ts'
import {
  COOK_SAVING,
  LIEUTENANT_HELM_BONUS,
  LIEUTENANT_RELOAD_CUT,
  LIEUTENANT_SPREAD_CUT,
  MERCHANT_BUY_DISCOUNT,
  MERCHANT_SPREAD,
  NAVIGATOR_SPEED_BONUS,
  OFFICER_ADVANCE_DAYS,
  OFFICERS,
  SAILOR_HIRE_PRICE,
  SAILOR_WAGE,
  SURGEON_DEATH_CUT,
  SURGEON_HEAL,
  TEAM_BONUS,
} from '../../data/crew.ts'
import {
  BENT_NAMES,
  CONVOY_PROFIT_SHARE,
  FLEET_CAPTAIN_MAX_LEVEL,
  FLEET_CAPTAIN_PAY,
} from '../../data/convoys.ts'
import { SHIP_TYPE_IDS, SHIP_TYPES } from '../../data/ships.ts'
import {
  BATTLE_XP,
  BRANCH_IDS,
  BRANCHES,
  DUCATS_PER_XP,
  MAX_LEVEL,
  NEW_PORT_XP,
  SKILL_IDS,
  SKILLS,
  WRECK_XP,
  type BranchId,
} from '../../data/skills.ts'
import { SHIP_LEVEL, TITLES } from '../../data/titles.ts'
import { TRADE_SPREAD } from '../../engine/trade.ts'
import { rewardText, TIER_NAME } from '../achievements/achievementText.ts'
import { formatAmount, formatDays } from '../format.ts'
import { withDetails } from './details.ts'
import type { Article, Draft, Tip } from './types.ts'
import { share } from './words.ts'

const BRANCH_ABOUT = {
  merchant:
    'Гілка для тих, хто заробляє на різниці цін: дешевші закупівлі, більші склади, вигідніші позики.',
  sailor:
    'Гілка для далеких рейсів: швидший хід, менше втрат від штормів і хвороб, дешевший корабель.',
  warrior: 'Гілка для бою: сильніші залпи, кращий абордаж, більша здобич і грізне ім’я.',
} as const satisfies Record<BranchId, string>

const branchArticle = (branch: BranchId): Draft => {
  const skills = SKILL_IDS.filter((id) => SKILLS[id].branch === branch)
  return {
    id: `branch-${branch}`,
    name: BRANCHES[branch].name,
    note: 'гілка навичок',
    group: 'Капітан',
    picture: { kind: 'branch', branch },
    about: BRANCH_ABOUT[branch],
    stats: [
      { icon: 'star', label: 'Навичок', value: String(skills.length) },
      {
        icon: 'scroll',
        label: 'Очок на все',
        value: String(skills.reduce((sum, id) => sum + SKILLS[id].ranks, 0)),
      },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Очко за рівень',
        text: 'Кожен новий рівень дає очко, яке можна вкласти в навичку.',
      },
      {
        icon: 'scroll',
        title: 'Гілка росте',
        text: 'Що більше очок у гілці, то сильніші навички в ній відкриваються.',
      },
    ],
    list: {
      title: 'Навички гілки',
      items: skills.map((id) => ({ name: SKILLS[id].name, text: SKILLS[id].effect, skill: id })),
    },
  }
}

const shipsAt = (level: number): string =>
  SHIP_TYPE_IDS.filter((id) => SHIP_LEVEL[id] === level)
    .map((id) => SHIP_TYPES[id].name.toLowerCase())
    .join(', ')

/** The most one achievement gives of a kind of reward. */
const most = (amount: (reward: Reward) => number): string =>
  formatAmount(Math.max(...ACHIEVEMENT_IDS.map((id) => amount(achievement(id).reward))))

const TEAM_TIP = {
  icon: 'star',
  title: 'Збери всіх п’ятьох',
  text: `Коли на борту всі помічники, користь від кожного зростає на ${TEAM_BONUS}%.`,
} as const satisfies Tip

const DRAFTS: readonly Draft[] = [
  {
    id: 'captain',
    name: 'Досвід і звання',
    note: 'як росте твій капітан',
    group: 'Капітан',
    picture: { kind: 'banner', banner: 'captain' },
    about:
      'Капітан учиться на всьому, що робить. Рівні дають очки навичок, а кожен десятий ще й нове звання.',
    stats: [
      { icon: 'star', label: 'Рівнів', value: String(MAX_LEVEL) },
      { icon: 'cannon', label: 'За перемогу', value: `${BATTLE_XP} досвіду` },
      { icon: 'anchor', label: 'За новий порт', value: `${NEW_PORT_XP} досвіду` },
    ],
    tips: [
      {
        icon: 'coin',
        title: 'Торгуй з прибутком',
        text: `Кожні ${DUCATS_PER_XP} дукатів прибутку дають 1 досвід.`,
      },
      { icon: 'dividers', title: 'Відкривай порти', text: 'Рахується перший захід у кожен.' },
      {
        icon: 'chest',
        title: 'Підбирай уламки',
        text: `Кожна знахідка в морі дає ${WRECK_XP} досвіду.`,
      },
    ],
    list: {
      title: 'Звання й кораблі, які вони відкривають',
      items: TITLES.map(({ level, name }) => ({
        name: `${name} · рівень ${level}`,
        text: shipsAt(level) || 'додаткове очко навичок',
      })),
    },
  },
  {
    id: 'achievements',
    name: 'Досягнення',
    note: 'справи, за які дають нагороду',
    group: 'Капітан',
    picture: { kind: 'achievement', achievement: 'everyHarbour' },
    about:
      'Печатки за те, чого капітан домігся: у торгівлі, в морі, в бою, у тавернах і на острові. Що важча справа, то дорожча печатка й більша нагорода.',
    stats: [
      { icon: 'star', label: 'Усього досягнень', value: String(ACHIEVEMENT_IDS.length) },
      {
        icon: 'coin',
        label: 'Дукатів, до',
        value: most((reward) => (reward.kind === 'ducats' ? reward.ducats : 0)),
      },
      {
        icon: 'scroll',
        label: 'Досвіду, до',
        value: most((reward) => (reward.kind === 'xp' ? reward.xp : 0)),
      },
    ],
    links: [
      {
        label: 'Читай також',
        links: [{ name: 'Досвід і звання', to: { chapter: 'people', article: 'captain' } }],
      },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Забери нагороду сам',
        text: 'Торкнись картки, що з’явилася, або відкрий «Досягнення» у вікні капітана.',
      },
      {
        icon: 'anchor',
        title: 'Вантаж дають у порту',
        text: 'Дукати й досвід можна взяти будь-де, а товари, провізію та гармати лише в порту.',
      },
      {
        icon: 'hourglass',
        title: 'Нічого не згорить',
        text: 'Нагорода чекає скільки завгодно, і жодне досягнення не можна проґавити назавжди.',
      },
    ],
    list: {
      title: 'Усі досягнення, крім прихованих',
      items: ACHIEVEMENT_IDS.filter((id) => !isHidden(id)).map((id) => {
        const { name, tier, how, reward } = achievement(id)
        return {
          name: `${name} · ${TIER_NAME[tier].toLowerCase()}`,
          text: `${how}. Нагорода: ${rewardText(reward)}.`,
          achievement: id,
        }
      }),
    },
  },
  ...BRANCH_IDS.map(branchArticle),
  {
    id: 'sailors',
    name: 'Матроси',
    note: 'без них корабель не йде',
    group: 'Команда',
    picture: { kind: 'art', art: 'crew' },
    about:
      'Вони ставлять вітрила, стоять біля гармат і йдуть на абордаж. Кожному кораблю потрібен свій мінімум.',
    stats: [
      { icon: 'coin', label: 'Найняти, дук.', value: String(SAILOR_HIRE_PRICE) },
      { icon: 'hourglass', label: 'На день, дук.', value: String(SAILOR_WAGE) },
    ],
    tips: [
      { icon: 'sailor', title: 'Наймай у таверні', text: 'У великому порту охочих більше.' },
      {
        icon: 'warning',
        title: 'Не йди впритул',
        text: 'Якщо людей менше за мінімум, корабель лише дрейфує до берега.',
      },
      {
        icon: 'cannon',
        title: 'Для бою бери більше',
        text: 'Повна команда швидше заряджає гармати й сильніша на палубі.',
      },
      {
        icon: 'coin',
        title: 'Плати щодня',
        text: 'Без платні в порту частина матросів розбіжиться.',
      },
    ],
    history:
      'Матрос ішов у море за платню, харчі й невеликий власний вантаж. Їв сухарі, солонину та горох, спав на палубі, а гамаки, підглянуті в Карибах, лише входили в ужиток.',
  },
  {
    id: 'navigator',
    name: OFFICERS.navigator.title,
    note: `+${share(NAVIGATOR_SPEED_BONUS)} швидкості`,
    group: 'Команда',
    picture: { kind: 'art', art: 'compass' },
    about: 'Знає зорі, течії та мілини. З ним корабель приходить раніше й легше переживає негоду.',
    stats: [
      { icon: 'sail', label: 'Швидкість', value: `+${share(NAVIGATOR_SPEED_BONUS)}` },
      { icon: 'coin', label: 'На день, дук.', value: String(OFFICERS.navigator.wage) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(OFFICER_ADVANCE_DAYS) },
    ],
    tips: [
      { icon: 'warning', title: 'У шторм', text: 'Удвічі зменшує шкоду корпусу.' },
      { icon: 'pennant', title: 'У погоні', text: 'З ним легше втекти від піратів.' },
      { icon: 'sailor', title: 'Де шукати', text: 'Сидить у тавернах, але не щодня.' },
      TEAM_TIP,
    ],
    history:
      'Широту близько 1600 року міряли астролябією або поперечним жезлом. Довготу рахували на око: за швидкістю, курсом і пісочним годинником.',
  },
  {
    id: 'merchant',
    name: OFFICERS.merchant.title,
    note: 'кращі ціни на ринку',
    group: 'Команда',
    picture: { kind: 'place', place: 'market' },
    about: 'Торгується за тебе в кожному порту. Що більші в тебе партії, то швидше він окупається.',
    stats: [
      { icon: 'scales', label: 'Купівля', value: `−${share(MERCHANT_BUY_DISCOUNT)}` },
      { icon: 'coin', label: 'На день, дук.', value: String(OFFICERS.merchant.wage) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(OFFICER_ADVANCE_DAYS) },
    ],
    tips: [
      {
        icon: 'scales',
        title: 'Продаж без втрат',
        text: `Ринок лишає собі ${share(MERCHANT_SPREAD)} замість ${share(TRADE_SPREAD)}.`,
      },
      {
        icon: 'cask',
        title: 'Для повного трюму',
        text: 'На малих партіях його платня з’їсть увесь виграш.',
      },
      TEAM_TIP,
    ],
  },
  {
    id: 'cook',
    name: OFFICERS.cook.title,
    note: `−${share(COOK_SAVING)} провізії`,
    group: 'Команда',
    picture: { kind: 'art', art: 'food' },
    about: 'Варить так, щоб нічого не пропало. З ним та сама комора годує команду довше.',
    stats: [
      { icon: 'cask', label: 'Витрата їжі', value: `−${share(COOK_SAVING)}` },
      { icon: 'coin', label: 'На день, дук.', value: String(OFFICERS.cook.wage) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(OFFICER_ADVANCE_DAYS) },
    ],
    tips: [
      {
        icon: 'hourglass',
        title: 'Для довгих рейсів',
        text: 'Що більша команда й далі порт, то більше він береже.',
      },
      {
        icon: 'sailor',
        title: 'На малому кораблі',
        text: 'Їжа для кількох людей коштує менше за його платню, але запасу стане на довше.',
      },
      TEAM_TIP,
    ],
    history:
      'Коком часто ставали старі або скалічені моряки. Готували на цегляному вогнищі в трюмі або на баку, а в шторм вогонь гасили, і команда їла сухарі.',
  },
  {
    id: 'surgeon',
    name: OFFICERS.surgeon.title,
    note: 'береже людей у морі й у бою',
    group: 'Команда',
    picture: { kind: 'art', art: 'medicine' },
    about: 'Доглядає хворих у рейсі й перев’язує поранених просто під час абордажу.',
    stats: [
      { icon: 'medicine', label: 'Смертей від хвороб', value: `−${share(SURGEON_DEATH_CUT)}` },
      { icon: 'coin', label: 'На день, дук.', value: String(OFFICERS.surgeon.wage) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(OFFICER_ADVANCE_DAYS) },
    ],
    links: [
      {
        label: 'Читай також',
        links: [
          { name: 'Хвороби й цинга', to: { chapter: 'sea', article: 'sickness' } },
          { name: 'Абордаж', to: { chapter: 'sea', article: 'boarding' } },
        ],
      },
    ],
    tips: [
      { icon: 'hourglass', title: 'Хворі встають раніше', text: 'І з ліками, і без них.' },
      {
        icon: 'warning',
        title: 'Ліки все одно потрібні',
        text: 'Без скринь помирає більше людей, навіть із лікарем.',
      },
      {
        icon: 'sailor',
        title: 'На абордажі',
        text: `Щораунду ставить у стрій до ${Math.round(SURGEON_HEAL * 100)}% команди в найбільш побитому загоні.`,
      },
      TEAM_TIP,
    ],
    history:
      'Корабельний лікар був хірургом-ремісником: пускав кров, рвав зуби, ампутував. 1617 року Джон Вудалл видав для них підручник «Помічник хірурга».',
  },
  {
    id: 'lieutenant',
    name: OFFICERS.lieutenant.title,
    note: 'гармати й кермо в бою',
    group: 'Команда',
    picture: { kind: 'art', art: 'guns' },
    about: 'Муштрує гармашів і стернових. З ним корабель у бою стріляє частіше й точніше.',
    stats: [
      { icon: 'cannon', label: 'Перезарядка', value: `−${share(LIEUTENANT_RELOAD_CUT)}` },
      { icon: 'coin', label: 'На день, дук.', value: String(OFFICERS.lieutenant.wage) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(OFFICER_ADVANCE_DAYS) },
    ],
    links: [
      {
        label: 'Читай також',
        links: [{ name: 'Морський бій', to: { chapter: 'sea', article: 'battle' } }],
      },
    ],
    tips: [
      {
        icon: 'cannon',
        title: 'Влучніше',
        text: `Розкид пострілів менший на ${share(LIEUTENANT_SPREAD_CUT)}.`,
      },
      {
        icon: 'dividers',
        title: 'Моторніше',
        text: `Корабель повертає на ${share(LIEUTENANT_HELM_BONUS)} швидше.`,
      },
      TEAM_TIP,
    ],
  },
  {
    id: 'fleet-captain',
    name: 'Найманий капітан',
    note: 'веде твій другий корабель',
    group: 'Команда',
    picture: { kind: 'art', art: 'hoy' },
    about: 'Бере під команду ще один твій корабель і возить товари маршрутом, який ти задав.',
    stats: [
      { icon: 'coin', label: 'На день від, дук.', value: formatAmount(FLEET_CAPTAIN_PAY.base) },
      { icon: 'scales', label: 'Частка прибутку', value: share(CONVOY_PROFIT_SHARE) },
      { icon: 'star', label: 'Найвищий рівень', value: String(FLEET_CAPTAIN_MAX_LEVEL) },
    ],
    links: [
      {
        label: 'Читай також',
        links: [{ name: 'Свій флот', to: { chapter: 'trade', article: 'convoys' } }],
      },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Росте з досвідом',
        text: 'Дедалі швидше ходить і менше краде, але й платні просить більше.',
      },
      {
        icon: 'dividers',
        title: 'Має свою вдачу',
        text: `Буває ${Object.values(BENT_NAMES).join(', ')}. Від цього залежать його навички.`,
      },
    ],
  },
]

export const PEOPLE_ARTICLES: readonly Article[] = DRAFTS.map(withDetails)
