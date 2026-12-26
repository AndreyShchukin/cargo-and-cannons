import { CRATE_SIZE } from '../chandlery/counterRules.ts'
import { TRACKS, type Mood } from '../../audio/music.ts'
import {
  DEFEAT_CARGO_SHARE,
  DEFEAT_GOLD_SHARE,
  NEWCOMER_QUIET_DAYS,
  PIRATE_IDS,
  PIRATE_SIGHT,
  SUNK_LOOT_SHARE,
  TRIBUTE_CAP,
  TRIBUTE_SHARE,
  WANTED_DAYS,
} from '../../data/battle.ts'
import { ACTIVE_MOST, CAPTAIN_SHOT, DECK_COLS, DECK_ROWS } from '../../data/deckBattle.ts'
import {
  FAIR_WIND_CHANCE,
  FAIR_WIND_RUN,
  SCURVY_AFTER_DAYS,
  SICKNESS_AFTER_DAYS,
  SICKNESS_SHARE,
  STORM_CHANCE_NORTH,
  STORM_CHANCE_SOUTH,
  STORM_HULL_DAMAGE,
} from '../../data/events.ts'
import {
  BLACK_SHIP,
  INDIA_FLEET,
  MANILA_GALLEON,
  NPCS,
  TREASURE_FLEET,
  type ScheduledLeg,
} from '../../data/fleet.ts'
import { GOODS } from '../../data/goods.ts'
import {
  BUILDING_IDS,
  CITY_BUILDING_IDS,
  FREE_PORT_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  BUILDINGS,
  CAMP_GRAIN_ROOM,
  CAMP_PEOPLE,
  FIRST_WINTER_DAYS,
} from '../../data/island.ts'
import { ARMS, KRAKEN_LEVEL, KRAKEN_WORTH, LOST_PER_HEAD } from '../../data/kraken.ts'
import { DUTCHMAN_RELIC, KRAKEN_RELIC, RELIC_IDS, RELICS } from '../../data/relics.ts'
import { SIGHT_RANGE } from '../../data/player.ts'
import { PORTS, portTo } from '../../data/ports.ts'
import { ARREST_GOLD_SHARE, OLD_HOY_PRICE, PRISON_DAYS } from '../../data/prison.ts'
import { PRIZE_SALE_SHARE, TOW_LIMIT } from '../../data/prizes.ts'
import { CANNON_PRICE } from '../../data/ships.ts'
import {
  BARREL_PRICE,
  CHARGE_PRICE,
  CHEAP_BARREL_PRICE,
  HUNGER_LOSS_SHARE,
  MEDICINE_PRICE,
  PATIENTS_PER_CHEST,
  RATIONS_PER_BARREL,
} from '../../data/supplies.ts'
import { LAYERS, TREASURE_VALUE } from '../../data/treasure.ts'
import { DIVER, DIVES } from '../../data/galleon.ts'
import { LETTERS, LETTERS_TO_CAPTAIN, NIGHT } from '../../data/dutchman.ts'
import { DAYLIGHT } from '../../data/whale.ts'
import { PORT_IDS } from '../../data/ports.ts'
import { ambergrisPrice } from '../../engine/whale.ts'
import { WRECK_DAYS } from '../../data/wrecks.ts'
import { HOSTILE_BELOW } from '../../engine/reputation.ts'
import { formatAmount, formatDays } from '../format.ts'
import { FREE_CITY_LEVEL, SEALS_NEEDED } from '../../data/freeCity.ts'
import { FREE_PORT_LEVEL } from '../../data/freePort.ts'
import { TOWN_LEVEL } from '../../data/town.ts'
import { VILLAGE_LEVEL } from '../../data/village.ts'
import { BUILDING_TEXT, listGoods } from '../island/islandText.ts'
import { relicEffect } from '../treasure/treasureText.ts'
import { withDetails } from './details.ts'
import type { Article, Draft, ListItem } from './types.ts'
import { share, shareRange } from './words.ts'

const AMBERGRIS_PRICES = PORT_IDS.map(ambergrisPrice)

const pirateItem = (id: (typeof PIRATE_IDS)[number]): ListItem => {
  const spec = NPCS[id]
  const captain = 'captain' in spec ? `, капітан ${spec.captain.name}` : ''
  return { name: spec.name, text: `${spec.crew}${captain}` }
}

const sailings = (name: string, legs: readonly ScheduledLeg[]): ListItem => ({
  name,
  text: legs
    .map(
      ({ to, sailsOn, cargo }) =>
        `${sailsOn}-й день року ${portTo(to)}${cargo ? ` (${GOODS[cargo].name.toLowerCase()})` : ''}`,
    )
    .join(', '),
})

/** Where the tunes of each mood are heard. */
const WHERE_PLAYED = {
  port: 'У порту й на головному екрані.',
  sea: 'У морі.',
  tavern: 'У таверні.',
} as const satisfies Record<Mood, string>

const DRAFTS: readonly Draft[] = [
  {
    id: 'sailing',
    name: 'Плавання',
    note: 'курс, вітрила, огляд',
    group: 'У дорозі',
    picture: { kind: 'art', art: 'compass' },
    about: 'Обери порт або точку на карті, і корабель сам прокладе шлях водою.',
    stats: [
      { icon: 'dividers', label: 'Огляд, миль', value: String(SIGHT_RANGE) },
      { icon: 'coin', label: 'Гармата, дук.', value: String(CANNON_PRICE) },
    ],
    tips: [
      {
        icon: 'hourglass',
        title: 'Рахуй дні',
        text: 'Перед відплиттям картка рейсу покаже, скільки йти й чи вистачить їжі.',
      },
      {
        icon: 'warning',
        title: 'Берегова справа',
        text: 'Прибережні кораблі в океані терплять від штормів частіше.',
      },
      {
        icon: 'pennant',
        title: 'Дивись на вітрила',
        text: 'Чужі кораблі видно лише в межах огляду.',
      },
    ],
  },
  {
    id: 'provisions',
    name: 'Припаси',
    note: 'їжа, ліки, заряди',
    group: 'У дорозі',
    picture: { kind: 'art', art: 'food' },
    about:
      'Їжа, ліки й порох лежать у коморі корабля і не займають трюму. Купуй їх у порту перед виходом: на верфі вони лежать на прилавку.',
    stats: [
      { icon: 'bread', label: 'Бочка їжі, дук.', value: `${CHEAP_BARREL_PRICE}–${BARREL_PRICE}` },
      { icon: 'medicine', label: 'Скринька ліків, дук.', value: String(MEDICINE_PRICE) },
      { icon: 'cannon', label: 'Заряд, дук.', value: String(CHARGE_PRICE) },
    ],
    tips: [
      { icon: 'bread', title: 'Бочка', text: `Годує ${RATIONS_PER_BARREL} людей один день.` },
      {
        icon: 'warning',
        title: 'Голод',
        text: `Без їжі щодня втрачаєш ${share(HUNGER_LOSS_SHARE)} матросів.`,
      },
      {
        icon: 'medicine',
        title: 'Ліки',
        text: `Одна скринька лікує ${PATIENTS_PER_CHEST} хворих.`,
      },
      { icon: 'cannon', title: 'Заряди', text: 'Без них гармати мовчать.' },
      {
        icon: 'chest',
        title: 'Прилавок на верфі',
        text: `Торкнись ящика, і купиш одразу ${CRATE_SIZE} штук. Відкритий товар бери поштучно.`,
      },
    ],
  },
  {
    id: 'fair-wind',
    name: 'Попутний вітер',
    note: 'день швидкого ходу',
    group: 'У дорозі',
    picture: { kind: 'event', event: 'fair-wind' },
    about: 'Інколи вітер дме просто в корму, і наступного дня корабель пролітає значно більше.',
    stats: [
      { icon: 'sail', label: 'Хід за день', value: `+${share(FAIR_WIND_RUN - 1)}` },
      { icon: 'hourglass', label: 'Шанс на день', value: share(FAIR_WIND_CHANCE) },
    ],
    tips: [{ icon: 'star', title: 'Навичка', text: '«Ловець вітру» робить такі дні частішими.' }],
    history:
      'Капітани далеких рейсів жили за вітрами. Пасати несли їх до Америки, західні вітри додому, а мусон в Індійському океані двічі на рік міняв напрямок.',
  },
  {
    id: 'wreck',
    name: 'Уламки',
    note: 'безгосподарне добро',
    group: 'У дорозі',
    picture: { kind: 'event', event: 'wreck' },
    about:
      'Залишки чужого корабля на хвилях. Підійди ближче, і забереш товар, скриню дукатів або припаси.',
    stats: [
      { icon: 'hourglass', label: 'На плаву, днів', value: `${WRECK_DAYS.min}–${WRECK_DAYS.max}` },
    ],
    tips: [
      {
        icon: 'dividers',
        title: 'Зверни з курсу',
        text: 'Уламки видно на карті. Торкнися їх, щоб підійти.',
      },
      { icon: 'cask', title: 'Лишай місце', text: 'Візьмеш лише те, що влізе в трюм.' },
      { icon: 'scroll', title: 'Придивись', text: 'Зрідка серед уламків плаває мапа скарбів.' },
    ],
  },
  {
    id: 'storm',
    name: 'Шторм',
    note: 'шкода корпусу й вантажу',
    group: 'Небезпеки',
    picture: { kind: 'event', event: 'storm' },
    about: 'Стань до керма й проведи корабель крізь хвилі, і втрат не буде. Або довірся команді, а що забере море, вирішить випадок.',
    stats: [
      { icon: 'hull', label: 'Шкода корпусу', value: shareRange(STORM_HULL_DAMAGE) },
      { icon: 'warning', label: 'Шанс на півночі', value: `${share(STORM_CHANCE_NORTH)} на день` },
      { icon: 'sail', label: 'Шанс на півдні', value: `${share(STORM_CHANCE_SOUTH)} на день` },
    ],
    tips: [
      {
        icon: 'sail',
        title: 'Дивись на хвилю',
        text: 'Гребінь: у пролом. Бічна: носом до неї. Вал: прямо й «Тримайсь!».',
      },
      {
        icon: 'hull',
        title: 'Лагодь корабель',
        text: 'Зношений корпус і малий корабель страждають сильніше.',
      },
      {
        icon: 'cask',
        title: 'Не забивай трюм',
        text: 'З переповненого трюму вантаж змиває частіше.',
      },
      { icon: 'dividers', title: 'Візьми штурмана', text: 'Він удвічі зменшує шкоду корпусу.' },
    ],
  },
  {
    id: 'sickness',
    name: 'Хвороби й цинга',
    note: 'ціна довгого рейсу',
    group: 'Небезпеки',
    picture: { kind: 'event', event: 'sickness' },
    about: 'Що довше корабель не бачить берега, то ймовірніше команда зляже.',
    stats: [
      { icon: 'hourglass', label: 'Ризик від', value: `${SICKNESS_AFTER_DAYS} днів` },
      { icon: 'warning', label: 'Цинга від', value: `${SCURVY_AFTER_DAYS} днів` },
      { icon: 'sailor', label: 'Хворіє', value: `${shareRange(SICKNESS_SHARE)} команди` },
    ],
    tips: [
      {
        icon: 'medicine',
        title: 'Вези ліки',
        text: 'З ними хворі встають швидше й помирають рідше.',
      },
      { icon: 'anchor', title: 'Заходь у порти', text: 'Стоянка на землі скидає лік днів.' },
      { icon: 'sailor', title: 'Бери запас людей', text: 'Хворі не працюють, але їдять.' },
    ],
    history:
      'У далеких рейсах цинга вбивала більше моряків, ніж бої та шторми. 1601 року Джеймс Ланкастер давав своїй команді лимонний сік і зберіг її, але флоти перейняли це аж через півтора століття.',
  },
  {
    id: 'pirates',
    name: 'Пірати',
    note: 'хто на тебе полює',
    group: 'Небезпеки',
    picture: { kind: 'ship', type: 'xebec' },
    about:
      'Тримаються своїх вод і женуться за вітрилами, які помітять. Наздоженуть, і вибір за тобою.',
    stats: [
      { icon: 'star', label: 'Спокій новачкові', value: formatDays(NEWCOMER_QUIET_DAYS) },
      { icon: 'dividers', label: 'Бачать за, миль', value: String(PIRATE_SIGHT) },
      { icon: 'coin', label: 'Данина до, дук.', value: formatAmount(TRIBUTE_CAP) },
    ],
    tips: [
      { icon: 'sail', title: 'Тікай', text: 'Швидкий корабель і штурман підвищують шанси.' },
      {
        icon: 'coin',
        title: 'Відкупися',
        text: `Просять ${share(TRIBUTE_SHARE)} твоїх грошей і товару, але не більше межі.`,
      },
      { icon: 'cannon', title: 'Бийся', text: 'Переможеш, і вся їхня здобич твоя.' },
    ],
    list: { title: 'Кого можна зустріти', items: PIRATE_IDS.map(pirateItem) },
    history:
      'Капер мав дозвіл свого короля грабувати ворогів, пірат не мав нічого. Для жертви різниця була невелика. Барбарійські корсари брали не лише вантаж, а й людей для викупу.',
  },
  {
    id: 'navies',
    name: 'Військові ескадри',
    note: 'вартові своїх вод',
    group: 'Небезпеки',
    picture: { kind: 'ship', type: 'galleon' },
    about: 'Полюють на піратів і захищають торгівлю. Чесному купцеві боятися нічого.',
    stats: [
      { icon: 'pennant', label: 'Шукають після нападу', value: formatDays(WANTED_DAYS) },
      { icon: 'warning', label: 'Арешт нижче', value: `−${Math.abs(HOSTILE_BELOW)}` },
    ],
    links: [
      {
        label: 'Читай також',
        links: [{ name: 'Арешт і в’язниця', to: { chapter: 'sea', article: 'arrest' } }],
      },
    ],
    tips: [
      {
        icon: 'cannon',
        title: 'Не чіпай мирних',
        text: 'Нападеш на торговця, і флоти почнуть полювання.',
      },
      {
        icon: 'fleet',
        title: 'Ходять гуртом',
        text: 'З великим кораблем можуть бути один-два супровідники.',
      },
    ],
  },
  {
    id: 'arrest',
    name: 'Арешт і в’язниця',
    note: 'якщо репутація на дні',
    group: 'Небезпеки',
    picture: { kind: 'art', art: 'serpent' },
    about:
      'Країна, яка вважає тебе ворогом, надішле ескадру. Здасися або програєш, і чекає в’язниця.',
    stats: [
      { icon: 'hourglass', label: 'За ґратами', value: formatDays(PRISON_DAYS) },
      { icon: 'coin', label: 'Заберуть готівки', value: share(ARREST_GOLD_SHARE) },
      { icon: 'hull', label: 'Корабель', value: 'конфіскують' },
    ],
    tips: [
      { icon: 'chest', title: 'Банк недоторканний', text: 'Гроші на рахунку лишаються твоїми.' },
      {
        icon: 'hull',
        title: 'Старий хой',
        text: `Біля воріт в’язниці його продадуть за ${OLD_HOY_PRICE} дук., щоб почати знову.`,
      },
      {
        icon: 'coin',
        title: 'Залагодь раніше',
        text: 'Канцелярія в порту виправить репутацію за гроші.',
      },
    ],
  },
  {
    id: 'sounds',
    name: 'Музика й звуки',
    note: 'що грає і що чути довкола',
    group: 'У дорозі',
    picture: { kind: 'place', place: 'tavern' },
    about:
      'У кожного місця свій голос: на причалі кричать чайки, у таверні сміються й цокають кухлями, у банку рипить перо. Музиканти теж грають усюди інше.',
    stats: [{ icon: 'star', label: 'Мелодій', value: String(TRACKS.length) }],
    links: [
      {
        label: 'Де голосніше',
        links: [{ name: 'Морський бій', to: { chapter: 'sea', article: 'battle' } }],
      },
    ],
    tips: [
      {
        icon: 'anchor',
        title: 'Місце чути',
        text: 'Ринок, банк, верф, господарство, таверна, причал і море звучать по-різному.',
      },
      {
        icon: 'cannon',
        title: 'У бою тихіше',
        text: 'Музика стишується, щоб було чути гармати й шаблі.',
      },
      {
        icon: 'sailor',
        title: 'Хочеш тиші',
        text: 'Кнопка з гучномовцем на карті й угорі порту вимикає все разом. Гра це запам’ятає.',
      },
    ],
    list: {
      title: 'Що грають музиканти',
      items: TRACKS.map(({ title, mood }) => ({ name: title, text: WHERE_PLAYED[mood] })),
    },
    history:
      'Капітани справді возили з собою музикантів: Френсіс Дрейк у навколосвітній подорожі обідав під віоли й труби. А фолію, чакону й бергамаску близько 1600 року знали в кожному порту від Севільї до Венеції.',
  },
  {
    id: 'battle',
    name: 'Морський бій',
    note: 'вітер, кермо й залпи',
    group: 'Бій',
    picture: { kind: 'art', art: 'guns' },
    about:
      'Ти сам за штурвалом. Стань бортом до ворога, дай залп і відійди, поки гармати заряджають.',
    stats: [
      { icon: 'coin', label: 'Гармата, дук.', value: String(CANNON_PRICE) },
      { icon: 'warning', label: 'Вантажу при поразці', value: `−${share(DEFEAT_CARGO_SHARE)}` },
      { icon: 'chest', label: 'Золота при поразці', value: `−${share(DEFEAT_GOLD_SHARE)}` },
    ],
    tips: [
      {
        icon: 'sail',
        title: 'Лови вітер',
        text: 'Проти вітру корабель майже стоїть, а з вітром збоку летить.',
      },
      {
        icon: 'sailor',
        title: 'Люди біля гармат',
        text: 'Що більша команда, то швидша перезарядка.',
      },
      {
        icon: 'hull',
        title: 'Латай у бою',
        text: 'Теслі залатають корпус, але гармати тим часом мовчать.',
      },
      {
        icon: 'warning',
        title: 'Слухай залпи',
        text: 'Картеч шипить, ланцюг свистить і дзвенить. З якого борту чути, з того й стріляють.',
      },
    ],
    list: {
      title: 'Чим стріляти',
      items: [
        { name: 'Ядра', text: 'Б’ють найдалі й нищать корпус.' },
        { name: 'Ланцюги', text: 'Рвуть вітрила, і ворог сповільнюється.' },
        { name: 'Картеч', text: 'Косить команду зблизька. Добра перед абордажем.' },
      ],
    },
  },
  {
    id: 'boarding',
    name: 'Абордаж',
    note: 'бій на палубі',
    group: 'Бій',
    picture: { kind: 'art', art: 'crew' },
    about:
      'Підійди впритул, кинь гаки, і бій перейде на палубу. Уся команда стає загонами, по одному на клітинку, і загони ходять по черзі. Що більше людей у загоні, то сильніше він б’є.',
    stats: [
      { icon: 'scales', label: 'Поле', value: `${DECK_COLS} × ${DECK_ROWS}` },
      { icon: 'sailor', label: 'Загонів на бік', value: `до ${ACTIVE_MOST}` },
      { icon: 'star', label: 'Постріл капітана', value: `раз на ${CAPTAIN_SHOT.every} раунди` },
    ],
    tips: [
      { icon: 'cask', title: 'Ховайся', text: 'Бочки й мішки закривають від куль.' },
      {
        icon: 'warning',
        title: 'Бойовий дух',
        text: 'Коли гине загін, сусіди слабшають, а вороги сміливішають. Загін, що втратив третину людей за раз, теж хитається.',
      },
      { icon: 'pennant', title: 'Здача', text: 'Розбита й нечисленна команда спускає прапор.' },
      {
        icon: 'star',
        title: 'Бувалі й ветерани',
        text: 'Загін, що поклав удвічі більше ворогів, ніж має людей, росте в ранзі й б’є сильніше. Ранги лишаються в команді, а нові матроси приходять новачками.',
      },
    ],
    list: {
      title: 'Хто б’ється',
      items: [
        { name: 'Матрос', text: 'Шабля й один постріл із пістоля.' },
        { name: 'Абордажник', text: 'Швидший і б’є сильніше.' },
        { name: 'Мушкетер', text: 'Стріляє далеко, але слабкий у рукопашній.' },
        { name: 'Гармаш', text: 'Повільний здоровань, чий удар відкидає ворога.' },
      ],
    },
  },
  {
    id: 'prizes',
    name: 'Здобич і призи',
    note: 'що дістається переможцю',
    group: 'Бій',
    picture: { kind: 'art', art: 'chest' },
    about:
      'Захоплений корабель дає значно більше за потоплений. Будь-який, від пірата до військового, можна ще й узяти на буксир і продати.',
    stats: [
      { icon: 'coin', label: 'Приз продають за', value: `${share(PRIZE_SALE_SHARE)} ціни` },
      { icon: 'fleet', label: 'На буксирі', value: `до ${TOW_LIMIT}` },
      { icon: 'warning', label: 'Золота з потопленого', value: share(SUNK_LOOT_SHARE) },
    ],
    tips: [
      {
        icon: 'sailor',
        title: 'Захопи, а не топи',
        text: 'Виграй абордаж або вибий усю команду картеччю. Потоплений на буксир не візьмеш.',
      },
      {
        icon: 'sail',
        title: 'Буксир сповільнює',
        text: 'З призом корабель ледь повзе. Обирай найближчий порт.',
      },
      {
        icon: 'hull',
        title: 'Залатай корпус',
        text: 'Одразу після бою теслі візьмуть дошки з приза. Він лишиться твоїм, але подешевшає.',
      },
      { icon: 'cask', title: 'Лишай місце', text: 'Забереш лише те, що влізе.' },
    ],
  },
  {
    id: 'great-fleets',
    name: 'Великі флоти року',
    note: 'срібло, шовк і перець',
    group: 'Чужі кораблі',
    picture: { kind: 'ship', type: 'carrack' },
    about:
      'Раз на рік найбагатші кораблі світу виходять у море за розкладом. Їх можна зустріти на карті.',
    stats: [{ icon: 'fleet', label: 'Флотів', value: '4' }],
    tips: [
      {
        icon: 'warning',
        title: 'Не для слабких',
        text: 'Це великі озброєні кораблі, а напад на них зробить тебе злочинцем.',
      },
    ],
    list: {
      title: 'Коли виходять',
      items: [
        sailings('Срібний флот', TREASURE_FLEET),
        sailings('Індійська армада', INDIA_FLEET),
        sailings('Манільський галеон', MANILA_GALLEON),
        sailings('Чорний корабель', BLACK_SHIP),
      ],
    },
    history:
      'За два з половиною століття ворогам лише кілька разів вдалося захопити манільський галеон, а весь срібний флот цілком дістався голландцю Піту Гейну 1628 року.',
  },
  {
    id: 'free-port',
    name: 'Острів Святого Брендана',
    note: 'табір, село, порт і вільне місто, яких немає на картах',
    group: 'Вільний порт',
    picture: { kind: 'island' },
    about:
      'На острові, якого ніхто не може знайти двічі, живуть втікачі з усієї Європи. Вони врятувалися після шторму, зібрали з уламків хой і віддали тобі свою останню тисячу дукатів. Вони хочуть побудувати вільне місто, і без корабля їм не впоратися.',
    stats: [
      { icon: 'sailor', label: 'Людей у таборі', value: String(CAMP_PEOPLE) },
      { icon: 'bread', label: 'Місця для їжі', value: formatDays(CAMP_GRAIN_ROOM) },
      { icon: 'hourglass', label: 'Перша зима', value: formatDays(FIRST_WINTER_DAYS) },
    ],
    links: [
      {
        label: 'Що возити',
        links: [
          { name: GOODS.grain.name, to: { chapter: 'goods', article: 'grain' } },
          { name: GOODS.wood.name, to: { chapter: 'goods', article: 'wood' } },
        ],
      },
      {
        label: 'Найближчий порт',
        links: [{ name: PORTS.madeira.name, to: { chapter: 'ports', article: 'madeira' } }],
      },
    ],
    tips: [
      {
        icon: 'scroll',
        title: 'Стеж за завданням',
        text: 'На карті завжди видно, що зробити далі. Торкнись картки «Завдання»: там усі справи острова й порти, де купити потрібне.',
      },
      {
        icon: 'dividers',
        title: 'Лише ти знаєш дорогу',
        text: 'Острів позначено на твоїй карті. Торкнись його й прокладай курс, як до порту.',
      },
      {
        icon: 'bread',
        title: 'Привозь зерно',
        text: 'Без нього всі лишаються живі, але будівництво стоїть.',
      },
      {
        icon: 'hull',
        title: 'Привозь дерево',
        text: 'З нього ремонтують старі будинки. Матеріали можна передавати частинами.',
      },
      {
        icon: 'hourglass',
        title: 'Не поспішай',
        text: 'Табір не гине й не розбігається. Час там рушає лише після твого першого повернення.',
      },
      {
        icon: 'sailor',
        title: 'Заснуй село',
        text: `Коли збудовано все в таборі й мине зима, капітан ${VILLAGE_LEVEL}-го рівня може дати місту назву.`,
      },
      {
        icon: 'fleet',
        title: 'Доручи припаси флоту',
        text: 'Коли є село, корабель під капітаном може сам возити хліб і матеріали. Обери його у «Флоті» й дай наказ «Припаси на острів».',
      },
      {
        icon: 'sailor',
        title: 'Клич людей',
        text: 'У тавернах портів, на лаві біля дошки доручень, трапляються ті, кому нікуди йти. Вони попливуть із тобою.',
      },
      {
        icon: 'hull',
        title: 'Виростуй містечко',
        text: `Коли в селі є все, капітан ${TOWN_LEVEL}-го рівня проголошує його містечком. З’являться лікарня, верф і маяк.`,
      },
      {
        icon: 'warning',
        title: 'Бережи таємницю',
        text: 'Містечко видають маяк, чужі купці й переселенці. Фальшива чутка в таверні й дозорці на темному березі допомагають сховатися.',
      },
      {
        icon: 'warning',
        title: 'Готуйся до піратів',
        text: 'До містечка прийде Мартен Крук. Можна дати йому гавань, відкупитися або дати бій. Спершу зазирни в таверну до Кривого Пітера.',
      },
      {
        icon: 'hull',
        title: 'Відкрий порт',
        text: `Коли в містечку є все, капітан ${FREE_PORT_LEVEL}-го рівня проголошує його портом. Там стають двоє чужих купців, а збудувати можна школу, банк і форт.`,
      },
      {
        icon: 'warning',
        title: 'Пам’ятай про дона Енріке',
        text: 'Королівський картограф шукає порт і пише чемні листи. На острові відкрий його мапу: видно, що він знає, і куди його можна послати.',
      },
      {
        icon: 'scroll',
        title: 'Зайди в старий квартал',
        text: 'Над гаванню стоять доми першого міста. Привези дерева, щоб їх розчистити, і зайди з ліхтарем: там сторінки журналу й корисні речі.',
      },
      {
        icon: 'hull',
        title: 'Проголоси вільне місто',
        text: `Коли в порту є все, капітан ${FREE_CITY_LEVEL}-го рівня проголошує його вільним містом. Рада попросить ратушу, монетний двір і корабель Томе.`,
      },
      {
        icon: 'scroll',
        title: 'Напиши до корон',
        text: `У ратуші торкнися герба країни й напиши лист. У її порту дадуть печатку за добре ім’я й дарунок. Збери ${SEALS_NEEDED}.`,
      },
      {
        icon: 'warning',
        title: 'Переживи ніч дзвону',
        text: 'Коли місто повне, торкнися дзвону на вежі. Прийде королівська ескадра. Її зустрічають трьома печатками, фальшивими вогнями на березі або боєм у гавані.',
      },
      {
        icon: 'pennant',
        title: 'Обери прапор',
        text: 'Після ночі дзвону підніми на вежі прапор. Він вирішує, як місто житиме далі, а плавати можна й потім. Є ще четвертий кінець: перо над листом короля.',
      },
    ],
    list: {
      title: 'Що можна збудувати',
      items: [...BUILDING_IDS, ...VILLAGE_BUILDING_IDS, ...TOWN_BUILDING_IDS, ...FREE_PORT_BUILDING_IDS, ...CITY_BUILDING_IDS].map((id) => ({
        name: BUILDINGS[id].name,
        text: `${listGoods(BUILDINGS[id].needs)}, ${formatDays(BUILDINGS[id].days)} роботи. Дасть ${BUILDING_TEXT[id].gives}`,
      })),
    },
    history:
      'Острів Святого Брендана малювали на картах і глобусі Мартіна Бегайма 1492 року. 1566 року влада Канарів наказала розпитати про нього моряків на трьох островах, а 1721 року ще шукала його з кораблем. Нічого не знайшли.',
  },
  {
    id: 'treasure-map',
    name: 'Мапа скарбів',
    note: 'хрест на незнайомому березі',
    group: 'Дива',
    picture: { kind: 'treasure-map' },
    about:
      'Клапоть пергаменту зі справжнім берегом, але без жодної назви. Знайди таке місце на карті, підійди туди й копай.',
    stats: [
      { icon: 'coin', label: 'Вартість скарбу', value: `${formatAmount(TREASURE_VALUE[0].min)}–${formatAmount(TREASURE_VALUE[3].max)}` },
      { icon: 'hourglass', label: 'Днів копати', value: String(LAYERS.length) },
    ],
    links: [
      {
        label: 'Що ще в скрині',
        links: [{ name: 'Реліквії', to: { chapter: 'sea', article: 'relics' } }],
      },
    ],
    tips: [
      {
        icon: 'dividers',
        title: 'Впізнай берег',
        text: 'Порівняй обрис із морською картою. На звороті сказано, у який бік пливти.',
      },
      {
        icon: 'sailor',
        title: 'Розпитай лоцмана',
        text: 'Він сидить у таверні й за плату скаже, скільки миль до хреста.',
      },
      {
        icon: 'warning',
        title: 'Не жадібничай',
        text: 'Що глибше копаєш, то більший ризик засідки. Забрати знайдене можна будь-коли.',
      },
      {
        icon: 'cask',
        title: 'Лишай місце',
        text: 'Другий сховок буває з товаром. Що не влізе в трюм, перепаде золотом.',
      },
    ],
    history:
      'Пірати рідко закопували здобич: її ділили й проїдали за тижні. Але ще 1573 року Френсіс Дрейк, узявши караван срібла в Панамі, мусив закопати частину, бо не міг її понести.',
  },
  {
    id: 'kraken',
    name: 'Кракен',
    note: 'звір із темної води',
    group: 'Дива',
    picture: { kind: 'kraken' },
    about:
      'Чудовисько з глибин відкритого океану й Норвезького моря. Битва з ним іде за штурвалом, у тому самому морі, що й бої з кораблями.',
    stats: [
      { icon: 'star', label: 'Рівень капітана', value: `від ${KRAKEN_LEVEL}` },
      {
        icon: 'coin',
        label: 'Здобич',
        value: `${formatAmount(TREASURE_VALUE[1].min * KRAKEN_WORTH)}–${formatAmount(TREASURE_VALUE[3].max * KRAKEN_WORTH)}`,
      },
    ],
    links: [
      {
        label: 'Що ще здобудеш',
        links: [{ name: 'Реліквії', to: { chapter: 'sea', article: 'relics' } }],
      },
    ],
    tips: [
      {
        icon: 'warning',
        title: 'Вода темніє',
        text: 'Це знак за день до зустрічі. Можна обійти це місце, і нічого не втратиш.',
      },
      {
        icon: 'cannon',
        title: 'Рубай щупальця',
        text: `Їх ${ARMS}, книпелі ріжуть їх найкраще. Смуга на воді показує, куди впаде удар.`,
      },
      {
        icon: 'sailor',
        title: 'Схопив корабель',
        text: 'Тримай «Рубати», а коли щупальце замахнеться, відпусти, щоб команда залягла.',
      },
      {
        icon: 'star',
        title: 'Бий у голову',
        text: `Вона виринає після кожних ${LOST_PER_HEAD} відрубаних щупалець. Бий ядрами: лише так його можна вбити.`,
      },
    ],
    history:
      'Норвезькі рибалки розповідали про звіра, схожого на острів, який тягне кораблі на дно. 1752 року єпископ Берґена Ерік Понтоппідан описав його в книзі про природу Норвегії. Мабуть, за байками стоять справжні велетенські кальмари.',
  },
  {
    id: 'sunken-galleon',
    name: 'Затонулий галеон',
    note: 'срібло на дні й водолазний дзвін',
    group: 'Дива',
    picture: { kind: 'galleon' },
    about:
      'Корабель срібного флоту, що сів на мілину й затонув. Місце знає старий нирець, а дістати срібло можна з водолазного дзвона.',
    stats: [
      { icon: 'hourglass', label: 'Занурень', value: String(DIVES) },
      { icon: 'sailor', label: 'Подих нирця', value: `${DIVER.breath} с` },
    ],
    links: [],
    tips: [
      {
        icon: 'sailor',
        title: 'Купи місце',
        text: 'Старий нирець зрідка сидить у таверні. Після розмови галеон з’явиться на морській карті.',
      },
      {
        icon: 'warning',
        title: 'Стеж за ланцюгом',
        text: 'Він стирається весь час, а хвилі рвуть його дужче. Обірветься, і пропаде все, що в дзвоні.',
      },
      {
        icon: 'cannon',
        title: 'Гармати важкі',
        text: 'Бронза дорожча за скриню срібла, але з нею пливеш удвічі повільніше, і вона тягне ланцюг.',
      },
      {
        icon: 'chest',
        title: 'Піднімай частіше',
        text: 'Що вже на палубі, те не пропаде. Акула кидається прямо, тож відпливай убік ривком.',
      },
    ],
    history:
      'Іспанські галеони щороку везли срібло з Америки до Севільї, і чимало їх лишилося на мілинах. У 16 столітті дзвін уже знали: 1535 року італієць Ґульєльмо де Лорена спускався під ним до затонулих римських кораблів на озері Немі.',
  },
  {
    id: 'island-whale',
    name: 'Острів-кит',
    note: 'острів, якого немає на карті',
    group: 'Дива',
    picture: { kind: 'whale' },
    about:
      'Посеред океану трапляється низький острів із піском і кущами. Насправді це спина сплячого кита, а на ній лежить амбра.',
    stats: [
      { icon: 'hourglass', label: 'До темряви', value: `${DAYLIGHT} с` },
      {
        icon: 'coin',
        label: 'Ціна фунта амбри',
        value: `${Math.min(...AMBERGRIS_PRICES)}–${Math.max(...AMBERGRIS_PRICES)}`,
      },
    ],
    links: [],
    tips: [
      {
        icon: 'sailor',
        title: 'Носи до шлюпки',
        text: 'Твоє лише те, що вже в шлюпці. Малі брили бери руками, великі рубай, та кожен удар будить кита.',
      },
      {
        icon: 'hourglass',
        title: 'Завмри',
        text: 'Коли острів гуде й прислухається, стій як камінь. Тиша ще й присипляє його.',
      },
      {
        icon: 'warning',
        title: 'Тікай вчасно',
        text: 'Прокинувся, і за кілька секунд він піде під воду. Не відходь далеко, коли він уже тривожний.',
      },
      {
        icon: 'coin',
        title: 'Де продати',
        text: 'Амбру купує аптекар на ринку. У кожному порту ціна інша, і вона не змінюється.',
      },
    ],
    history:
      'Про святого Брендана розповідали, що він правив службу на острові, а той виявився велетенською рибою. Амбра справжня: вона утворюється в нутрощах кашалота, плаває в морі роками, а парфумери колись платили за неї дорожче, ніж за золото.',
  },
  {
    id: 'flying-dutchman',
    name: '«Летючий голландець»',
    note: 'корабель-привид і листи мертвих',
    group: 'Дива',
    picture: { kind: 'dutchman' },
    about:
      'Перед світанком із туману виходить корабель, якого давно немає. Його моряки просять передати листи додому, а в трюмі живуть холодні тіні.',
    stats: [
      { icon: 'hourglass', label: 'До світанку', value: `${NIGHT} с` },
      { icon: 'scroll', label: 'Листів на палубі', value: String(LETTERS) },
    ],
    links: [
      { label: 'Нагорода', links: [{ name: 'Реліквії', to: { chapter: 'sea', article: 'relics' } }] },
    ],
    tips: [
      {
        icon: 'sailor',
        title: 'Бери листи',
        text: 'Зупинись біля блідого моряка, і він віддасть листа. У темряві їх ледь видно, тож підходь ближче або присвіти.',
      },
      {
        icon: 'warning',
        title: 'Світи на тіні',
        text: 'Повернись до тіні й підніми ліхтар: вона стане, а потім розтане. Олива вигорає швидко, не марнуй її.',
      },
      {
        icon: 'hourglass',
        title: 'Слухай дзвін',
        text: 'Після нього вітер задуває ліхтар, а тіні пришвидшуються. Перечекай у колі палубної лампи.',
      },
      {
        icon: 'chest',
        title: 'Іди до керма',
        text: `Старий капітан віддасть свій лист і «${RELICS[DUTCHMAN_RELIC].name}», коли матимеш ${LETTERS_TO_CAPTAIN} листів. Але встигни до трапа.`,
      },
    ],
    history:
      'Моряки розповідали про привид голландського корабля біля мису Доброї Надії. У друкованих книгах легенда з’явилася наприкінці 18 століття, тож для нашого часу це вигадка наперед. У пізніших оповідях привид справді просить узяти листи до давно померлих людей.',
  },
  {
    id: 'relics',
    name: 'Реліквії',
    note: 'знахідки, що допомагають завжди',
    group: 'Дива',
    picture: { kind: 'relic', relic: 'compass' },
    about:
      'Рідкісні речі з дна закопаних скринь. Кожна діє сама, щойно потрапила до тебе, і лежить на столі каюти.',
    stats: [{ icon: 'star', label: 'Усього реліквій', value: String(RELIC_IDS.length) }],
    links: [
      {
        label: 'Де шукати',
        links: [
          { name: 'Мапа скарбів', to: { chapter: 'sea', article: 'treasure-map' } },
          { name: 'Кракен', to: { chapter: 'sea', article: 'kraken' } },
          {
            name: '«Летючий голландець»',
            to: { chapter: 'sea', article: 'flying-dutchman' },
          },
        ],
      },
    ],
    tips: [
      { icon: 'chest', title: 'Копай до дна', text: `Реліквія лежить лише в останньому сховку. А «${RELICS[KRAKEN_RELIC].name}» беруть тільки в бою з ним, а «${RELICS[DUTCHMAN_RELIC].name}» дає капітан корабля-привида.` },
      {
        icon: 'scroll',
        title: 'Подивись на свої',
        text: 'У вікні капітана видно, що вже зібрано, а чого ще бракує.',
      },
      {
        icon: 'coin',
        title: 'Зайву продай',
        text: 'Антиквар на ринку платить дорого, але в кожному порту по-різному.',
      },
    ],
    list: {
      title: 'Що робить кожна',
      items: RELIC_IDS.map((relic) => ({
        name: RELICS[relic].name,
        text: `${relicEffect(relic)}.`,
        relic,
      })),
    },
  },
]

export const SEA_ARTICLES: readonly Article[] = DRAFTS.map(withDetails)
