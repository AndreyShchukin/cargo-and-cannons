import { BANKS, DEPOSIT_TERMS, GRACE_DAYS, LOAN_SHARE, LOAN_TERMS } from '../../data/bank.ts'
import { LOT_PRICE, TIP_PRICE, WAGER_GAIN } from '../../data/bar.ts'
import { BASE_CONVOYS, MAX_ROUTE_STOPS, CONVOY_PROFIT_SHARE } from '../../data/convoys.ts'
import {
  LICENCE_BASE_PRICE,
  LICENCE_DAYS,
  SMUGGLER_CUT,
  SMUGGLING_STANDING_LOSS,
} from '../../data/licences.ts'
import { AMENDS_PRICE_PER_POINT, PARDON_PRICE } from '../../data/pardon.ts'
import { PORTS } from '../../data/ports.ts'
import { RACE_DAYS, RACE_TRIES } from '../../data/regatta.ts'
import { PORT_DUES } from '../../data/ships.ts'
import {
  CONTRACT_MIN_HOLD,
  CONTRACT_UNITS,
  ERRAND_CREDIT,
  ERRAND_FAILURE_PENALTY,
  MAX_ERRANDS,
} from '../../engine/errands.ts'
import { FARE_PER_MILES, GROUP_SIZE, LATE_CUT_PER_DAY } from '../../engine/passengers.ts'
import {
  ATTACK_PENALTY,
  FRIEND_DISCOUNT,
  FRIENDLY_FROM,
  HOSTILE_BELOW,
  REPUTATION_LIMIT,
} from '../../engine/reputation.ts'
import { RUMOUR_PRICE, SAILOR_TABLES } from '../../engine/rumours.ts'
import { GLUT_DAYS, SHORTAGE_DAYS } from '../../engine/towns.ts'
import { TRADE_SPREAD } from '../../engine/trade.ts'
import { formatAmount, formatDays } from '../format.ts'
import { withDetails } from './details.ts'
import type { Article, Draft } from './types.ts'
import { share } from './words.ts'

const rates = (kind: 'deposit' | 'loan'): string => {
  const all = Object.values(BANKS).map((bank) => bank[kind])
  return `${share(Math.min(...all)).replace('%', '')}–${share(Math.max(...all))}`
}

const terms = (list: readonly { days: number }[]): string => list.map(({ days }) => days).join(', ')

const DRAFTS: readonly Draft[] = [
  {
    id: 'prices',
    name: 'Ринок і ціни',
    note: 'купи дешево, продай дорого',
    group: 'Ринок',
    picture: { kind: 'place', place: 'market' },
    about:
      'Ціна залежить від того, скільки товару лежить у порту. Багато товару: дешево. Мало: дорого.',
    stats: [
      { icon: 'scales', label: 'Ринок лишає собі', value: share(TRADE_SPREAD) },
      { icon: 'anchor', label: 'Портів', value: String(Object.keys(PORTS).length) },
    ],
    tips: [
      {
        icon: 'scales',
        title: 'Торг біля ятки',
        text: 'Підійди до ятки й клади товар на стіл: з прилавка, щоб купити, зі свого трюму, щоб продати. Гроші йдуть аж тоді, коли вдарите по руках.',
      },
      {
        icon: 'coin',
        title: 'Шукай різницю',
        text: 'Бери там, де товар роблять, і вези туди, де його бракує.',
      },
      {
        icon: 'cask',
        title: 'Не вали все одразу',
        text: 'Кожна куплена одиниця піднімає ціну, кожна продана збиває.',
      },
      {
        icon: 'hourglass',
        title: 'Ринок відновлюється',
        text: 'За кілька тижнів ціни повертаються до звичайних.',
      },
      {
        icon: 'sail',
        title: 'Далеке дорожче',
        text: 'Товар з іншого кінця світу коштує в кілька разів більше.',
      },
    ],
  },
  {
    id: 'towns',
    name: 'Міста, дефіцит і надлишок',
    note: 'коли ціни стрибають',
    group: 'Ринок',
    picture: { kind: 'art', art: 'city' },
    about:
      'Місто живе своїм життям: росте, коли його добре постачають, і занепадає без потрібних товарів.',
    stats: [
      { icon: 'warning', label: 'Дефіцит триває', value: formatDays(SHORTAGE_DAYS) },
      { icon: 'cask', label: 'Надлишок триває', value: formatDays(GLUT_DAYS) },
    ],
    tips: [
      {
        icon: 'warning',
        title: 'Дефіцит',
        text: 'Неврожай, війна чи блокада: одного товару бракує, і за нього добре платять.',
      },
      {
        icon: 'cask',
        title: 'Надлишок',
        text: 'Щедрий урожай чи ярмарок: місцевий товар віддають дешево.',
      },
      {
        icon: 'star',
        title: 'Годуй місто',
        text: 'Вози те, що воно споживає. Велике місто більше виробляє й більше купує.',
      },
    ],
  },
  {
    id: 'rumours',
    name: 'Шинквас і чутки',
    note: 'новини, ціни, історії',
    group: 'Ринок',
    picture: { kind: 'place', place: 'tavern' },
    about:
      'Біля шинквасу щодня хтось є. Господар безплатно порадить, що й куди везти. Моряки за частування назвуть ціни вдома, і хтось із них завжди з близького порту. А ще сюди заходять люди з угодами.',
    stats: [
      { icon: 'coin', label: 'Пригостити, дук.', value: String(RUMOUR_PRICE) },
      { icon: 'sailor', label: 'Моряків на день', value: String(SAILOR_TABLES) },
    ],
    tips: [
      {
        icon: 'sailor',
        title: 'Порада господаря',
        text: 'Порахує під твій трюм і гаманець: що купити, куди везти і скільки лишиться після витрат.',
      },
      {
        icon: 'hourglass',
        title: 'Наводка',
        text: `Писар за ${TIP_PRICE} дукатів скаже, де нестача лише почнеться. Встигнеш приїхати раніше за інших.`,
      },
      {
        icon: 'coin',
        title: 'Заклад на рейс',
        text: `Дістанься порту вчасно й забери в тамтешнього господаря свою заставу і ще ${share(WAGER_GAIN)}. Не встигнеш, застава пропала.`,
      },
      {
        icon: 'warning',
        title: 'Товар із рук',
        text: `Дешевше за ринок на ${share(1 - LOT_PRICE)}. Спершу попроси глянути: буває підмоклий.`,
      },
      {
        icon: 'star',
        title: 'Рідкісні гості',
        text: 'Коли море довго тихе, сюди заходить лоцман із мапою скарбу або нирець, що знає місце галеона.',
      },
      {
        icon: 'scroll',
        title: 'Поради',
        text: 'Разом із цінами отримаєш найкращий вантаж і прибуток після витрат.',
      },
      {
        icon: 'hourglass',
        title: 'Новини старіють',
        text: 'Ціна в записах з кожним днем менш певна.',
      },
    ],
  },
  {
    id: 'reputation',
    name: 'Репутація',
    note: 'друг ти чи ворог',
    group: 'Влада',
    picture: { kind: 'art', art: 'errands' },
    about:
      'Кожна країна має про тебе власну думку. Від неї залежать ціни, збори, доручення і навіть твоя свобода.',
    stats: [
      { icon: 'scales', label: 'Шкала', value: `±${REPUTATION_LIMIT}` },
      { icon: 'star', label: 'Друг від', value: `+${FRIENDLY_FROM}` },
      { icon: 'warning', label: 'Ворог нижче', value: `−${Math.abs(HOSTILE_BELOW)}` },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Другові дешевше',
        text: `Товари на ${share(FRIEND_DISCOUNT)} дешевші, доручення щедріші, відкрита земля.`,
      },
      {
        icon: 'scroll',
        title: 'Як підняти',
        text: 'Виконуй доручення й вчасно привозь пасажирів.',
      },
      {
        icon: 'cannon',
        title: 'Як зіпсувати',
        text: `Напад на торговця коштує ${ATTACK_PENALTY} очок, зірване доручення ${ERRAND_FAILURE_PENALTY}.`,
      },
      {
        icon: 'coin',
        title: 'Як виправити',
        text: `Канцелярія в порту бере ${AMENDS_PRICE_PER_POINT} дук. за очко. Королівське помилування коштує ${formatAmount(PARDON_PRICE)}.`,
      },
    ],
  },
  {
    id: 'licence',
    name: 'Ліцензія на колонії',
    note: 'дозвіл іспанської корони',
    group: 'Влада',
    picture: { kind: 'banner', banner: 'licence' },
    about:
      'Іспанія не пускає чужинців на ринки своїх колоній в Америці та Азії. Потрібен папір з печаткою.',
    stats: [
      { icon: 'coin', label: 'Ціна близько, дук.', value: formatAmount(LICENCE_BASE_PRICE) },
      { icon: 'hourglass', label: 'Діє', value: formatDays(LICENCE_DAYS) },
    ],
    links: [
      {
        label: 'Читай також',
        links: [
          { name: 'Контрабанда', to: { chapter: 'trade', article: 'smuggling' } },
          { name: 'Іспанія', to: { chapter: 'states', article: 'spain' } },
        ],
      },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Друзям не треба',
        text: `З репутацією від +${FRIENDLY_FROM} торгуєш вільно.`,
      },
      {
        icon: 'scales',
        title: 'Ціна рухома',
        text: 'Що краще до тебе ставиться Іспанія, то дешевше.',
      },
      { icon: 'anchor', title: 'Де купити', text: 'У будь-якому колоніальному порту корони.' },
    ],
    history:
      'Торгувати з Америкою мали право лише піддані через Севілью. Чужинці обходили заборону через підставних купців, хабарі та нічні висадки.',
  },
  {
    id: 'smuggling',
    name: 'Контрабанда',
    note: 'торгівля без дозволу',
    group: 'Влада',
    picture: { kind: 'banner', banner: 'smugglers' },
    about:
      'Немає ліцензії? Контрабандисти на тихому березі куплять і продадуть що завгодно, але за свою частку.',
    stats: [
      { icon: 'coin', label: 'Їхня частка', value: share(SMUGGLER_CUT) },
      { icon: 'warning', label: 'Репутація', value: `−${SMUGGLING_STANDING_LOSS} за угоду` },
    ],
    tips: [
      {
        icon: 'pennant',
        title: 'Огляд у морі',
        text: 'Сторожові кораблі Іспанії можуть спинити тебе й забрати незаконний товар.',
      },
      {
        icon: 'cannon',
        title: 'Не стріляй',
        text: 'Хто відкриє вогонь по королівському кораблю, того шукатиме флот.',
      },
    ],
  },
  {
    id: 'dues',
    name: 'Портовий збір',
    note: 'плата за стоянку',
    group: 'Влада',
    picture: { kind: 'place', place: 'harbour' },
    about: 'Кожен захід у порт коштує грошей. Що дорожчий корабель, то більший збір.',
    stats: [
      { icon: 'coin', label: 'Кожному, дук.', value: String(PORT_DUES.base) },
      { icon: 'hull', label: 'Від ціни корабля', value: share(PORT_DUES.priceShare) },
    ],
    tips: [
      { icon: 'star', title: 'Друг платить менше', text: `Лише ${share(PORT_DUES.friend)} збору.` },
      {
        icon: 'warning',
        title: 'Ворог платить більше',
        text: `Аж ${share(PORT_DUES.enemy)} збору.`,
      },
    ],
  },
  {
    id: 'errands',
    name: 'Доручення магістрату',
    note: 'гроші й репутація',
    group: 'Заробіток',
    picture: { kind: 'art', art: 'errands' },
    about:
      'Влада порту просить щось відвезти, привезти або когось провчити. Плата добра, ще й росте репутація.',
    stats: [
      { icon: 'scroll', label: 'Одночасно', value: `до ${MAX_ERRANDS}` },
      { icon: 'warning', label: 'За провал', value: `−${ERRAND_FAILURE_PENALTY}` },
    ],
    tips: [
      { icon: 'sailor', title: 'Де взяти', text: 'На дошці в таверні. Ворогам країни не дають нічого.' },
      { icon: 'hourglass', title: 'Пильнуй строк', text: 'Прострочиш, і втратиш довіру.' },
    ],
    list: {
      title: 'Що можуть попросити',
      items: [
        { name: `Лист · +${ERRAND_CREDIT.dispatch}`, text: 'Відвезти депешу. Місця не займає.' },
        {
          name: `Казенний вантаж · +${ERRAND_CREDIT.cargo}`,
          text: 'Доправити в інший порт. Загублене доведеться оплатити.',
        },
        {
          name: `Постачання · +${ERRAND_CREDIT.supply}`,
          text: 'Привезти місту товар, якого бракує.',
        },
        {
          name: `Великий контракт · +${ERRAND_CREDIT.contract}`,
          text: 'Цілий корабель одного товару.',
        },
        { name: `Полювання · +${ERRAND_CREDIT.hunt}`, text: 'Перемогти названого пірата.' },
      ],
    },
  },
  {
    id: 'contracts',
    name: 'Великі контракти',
    note: 'робота для великих трюмів',
    group: 'Заробіток',
    picture: { kind: 'art', art: 'hold' },
    about:
      'Велике місто замовляє цілий корабель одного товару за твердою ціною. Вона не падає, скільки не привезеш.',
    stats: [
      { icon: 'cask', label: 'Трюм від', value: formatAmount(CONTRACT_MIN_HOLD) },
      {
        icon: 'scroll',
        label: 'Замовлення, од.',
        value: `${CONTRACT_UNITS.min}–${CONTRACT_UNITS.max}`,
      },
    ],
    tips: [
      {
        icon: 'hull',
        title: 'Потрібен великий корабель',
        text: 'Хольк, нава, галеон або каракка.',
      },
      { icon: 'cask', title: 'Усе за один раз', text: 'Партію здають цілою, частинами не беруть.' },
      { icon: 'scales', title: 'Лише великі ринки', text: 'Нове замовлення з’являється щотижня.' },
    ],
  },
  {
    id: 'passengers',
    name: 'Пасажири',
    note: 'плата за дорогу',
    group: 'Заробіток',
    picture: { kind: 'art', art: 'crew' },
    about: 'У таверні біля дошки чекають подорожні: підійди й поговори. Якщо тобі з ними по дорозі, це майже дармові гроші.',
    stats: [
      { icon: 'sailor', label: 'Осіб у групі', value: `${GROUP_SIZE.min}–${GROUP_SIZE.max}` },
      { icon: 'coin', label: 'З особи', value: `1 дук. за ${FARE_PER_MILES} миль` },
    ],
    tips: [
      { icon: 'cask', title: 'Займають трюм', text: 'Кожна людина бере одне місце.' },
      {
        icon: 'hourglass',
        title: 'Не запізнюйся',
        text: `Кожен день спізнення знімає ${share(LATE_CUT_PER_DAY)} плати.`,
      },
      {
        icon: 'star',
        title: 'Добра слава',
        text: 'Привіз вчасно, і репутація в країні трохи зросла.',
      },
    ],
  },
  {
    id: 'bank',
    name: 'Банк',
    note: 'вклади й позики',
    group: 'Заробіток',
    picture: { kind: 'place', place: 'bank' },
    about:
      'Зберігає гроші, платить за вклади й позичає на новий корабель. Банки є лише в найбагатших містах.',
    stats: [
      { icon: 'chest', label: 'Вклад на рік', value: `≈ ${rates('deposit')}` },
      { icon: 'coin', label: 'Позика на рік', value: `≈ ${rates('loan')}` },
      { icon: 'scales', label: 'Позичать до', value: `${share(LOAN_SHARE)} майна` },
    ],
    links: [
      {
        label: 'Де є банк',
        links: Object.keys(BANKS).map((id) => ({
          name: PORTS[id as keyof typeof BANKS].name,
          to: { chapter: 'ports' as const, article: id },
        })),
      },
    ],
    tips: [
      {
        icon: 'chest',
        title: 'Вклад',
        text: `Строк на вибір: ${terms(DEPOSIT_TERMS)} днів. Довший дає більше.`,
      },
      { icon: 'coin', title: 'Позика', text: `Строк на вибір: ${terms(LOAN_TERMS)} днів.` },
      {
        icon: 'warning',
        title: 'Не прострочуй',
        text: `Через ${formatDays(GRACE_DAYS)} після строку банк забере гроші, товар, майстерні, а врешті й корабель.`,
      },
      {
        icon: 'hourglass',
        title: 'Ставки живі',
        text: 'Міняються щосезону. Інколи банк на сезон припиняє виплати.',
      },
    ],
    history:
      'Перевідний вексель дозволяв віддати гроші в Антверпені й отримати їх у Генуї без скрині золота на возі. На кредиті трималися і купці, і королі, а банкрутство Іспанії валило цілі банкірські доми.',
  },
  {
    id: 'convoys',
    name: 'Свій флот',
    note: 'кораблі, що торгують самі',
    group: 'Заробіток',
    picture: { kind: 'ship', type: 'fluyt' },
    about:
      'Купи ще один корабель, найми капітана і дай маршрут. Він возитиме товари, поки ти займаєшся своїм.',
    stats: [
      { icon: 'fleet', label: 'Кораблів на початку', value: `до ${BASE_CONVOYS}` },
      { icon: 'anchor', label: 'Портів у маршруті', value: `до ${MAX_ROUTE_STOPS}` },
      { icon: 'coin', label: 'Капітанові', value: `${share(CONVOY_PROFIT_SHARE)} прибутку` },
    ],
    links: [
      {
        label: 'Читай також',
        links: [{ name: 'Найманий капітан', to: { chapter: 'people', article: 'fleet-captain' } }],
      },
    ],
    tips: [
      { icon: 'hull', title: '1. Корабель', text: 'Купи його на верфі для флоту.' },
      { icon: 'sailor', title: '2. Капітан', text: 'Найми в таверні того ж порту.' },
      { icon: 'dividers', title: '3. Маршрут', text: 'Познач порти й товари, які він купуватиме.' },
      {
        icon: 'star',
        title: 'Звання розширює флот',
        text: 'З кожним новим званням можна тримати ще один корабель.',
      },
      {
        icon: 'bread',
        title: 'Годуй острів',
        text: 'Коли на острові є село, корабель може сам возити туди хліб і матеріали.',
      },
      { icon: 'cannon', title: 'Озброй його', text: 'Пірати нападають і на твої кораблі.' },
    ],
  },
  {
    id: 'regatta',
    name: 'Регата тижня',
    note: `заїзд на ${formatDays(RACE_DAYS)}`,
    group: 'Змагання',
    picture: { kind: 'art', art: 'hoy' },
    about:
      'Щотижня новий порт, корабель і гаманець, однакові для кожного заїзду. Хто наторгує більше, той і виграв. Твоє плавання тим часом чекає.',
    stats: [
      { icon: 'hourglass', label: 'Заїзд', value: formatDays(RACE_DAYS) },
      { icon: 'pennant', label: 'Спроб на тиждень', value: String(RACE_TRIES) },
      { icon: 'coin', label: 'Рахунок', value: 'гроші й товар' },
    ],
    links: [
      {
        label: 'Читай також',
        links: [
          { name: 'Ринок і ціни', to: { chapter: 'trade', article: 'prices' } },
          { name: 'Шинквас і чутки', to: { chapter: 'trade', article: 'rumours' } },
        ],
      },
    ],
    tips: [
      {
        icon: 'sail',
        title: 'Вхід через вікно каюти',
        text: 'На головному екрані торкни вітрила за вікном.',
      },
      {
        icon: 'scales',
        title: 'Удача ні до чого',
        text: 'Ціни й погода того самого дня однакові в кожній спробі. Запам’ятай, де було дорого.',
      },
      {
        icon: 'scroll',
        title: 'Новина тижня',
        text: 'Одному порту бракує товару, і перші тижні він платить більше.',
      },
      {
        icon: 'chest',
        title: 'Товар теж рахується',
        text: 'Вантаж у трюмі входить у статки за ціною, яку ти за нього дав. Прибуток буде, лише якщо встигнеш продати.',
      },
      {
        icon: 'star',
        title: 'Рахується найкраща спроба',
        text: 'Невдалий заїзд нічого не псує.',
      },
    ],
  },
]

export const TRADE_ARTICLES: readonly Article[] = DRAFTS.map(withDetails)
