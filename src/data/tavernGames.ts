import { SHOTS_EACH } from './aimGames.ts'
import {
  FLYING_MEN,
  MILL_MEN,
  MILL_QUIET,
  TABLUT_QUIET,
  TRICTRAC_DOUBLINGS,
  TRICTRAC_MEN,
} from './boardGames.ts'
import { BONES, SWEEP_POINTS, TOSSES_EACH } from './bikkelen.ts'
import {
  MORRA_GOAL,
  SEVENS_COUNTERS,
  SEVENS_THROWS,
  SEVENS_TURNS,
  ZARA_RETHROWS,
  ZARA_TURNS,
} from './chanceGames.ts'
import type { PortId } from './ports.ts'
import { MPALE_GOAL, PACHISI_GOAL, PACHISI_MEN, SOWING_BOARDS } from './raceAndSowing.ts'

/** Games played with sailors at the tavern table; each country has its own. */
export const TAVERN_GAME_IDS = [
  'alquerque',
  'shoveGroat',
  'trouMadame',
  'bikkelen',
  'morra',
  'zara',
  'sevens',
  'mill',
  'tablut',
  'trictrac',
  'mangala',
  'oware',
  'sungka',
  'mpale',
  'pachisi',
] as const

export type TavernGameId = (typeof TAVERN_GAME_IDS)[number]

export type TavernGame = {
  name: string
  /** Whose game it is, for the card before a match. */
  origin: string
  /** The rules in a few short lines. */
  rules: readonly string[]
}

/** Moves in a row without a capture after which the pieces are counted (both players' together). */
export const QUIET_MOVES = 20

export const TAVERN_GAMES = {
  alquerque: {
    name: 'Алькерке',
    origin:
      'Предок шашок. Правила записано в книзі ігор кастильського короля Альфонсо X у XIII столітті.',
    rules: [
      'Перший хід по черзі: одну партію починає суперник, наступну ти.',
      'Ходи вздовж ліній на сусідню вільну точку: вперед або вбік, але не назад.',
      'Б’єш стрибком через чужу фішку на вільну точку за нею, у будь-який бік.',
      'Бити обов’язково. Якщо після стрибка можна бити далі, та сама фішка стрибає знову.',
      'Виграє той, хто забрав усі чужі фішки або не лишив супернику жодного ходу.',
      `Якщо ${QUIET_MOVES} ходів поспіль ніхто не бив, перемагає той, у кого більше фішок.`,
    ],
  },
  shoveGroat: {
    name: 'Шовгрот',
    origin:
      'Срібні гроти штовхали по столу в англійських тавернах уже за Генріха VIII. Короткої дошки зі смугами тоді, певно, ще не було: її взято з пізнішої гри.',
    rules: [
      `У кожного по ${SHOTS_EACH} монет, пускаєте по черзі, кожен зі свого краю.`,
      'Потягни монету назад, як тятиву, або вперед і відпусти: що далі, то сильніше.',
      'Середня смуга дає 3 очки, сусідні по 2, крайні по 1.',
      'Монета на лінії нічого не дає, але її можна підбити далі.',
      'Чужу монету можна виштовхати. Рахують, коли зіграно всі монети.',
    ],
  },
  trouMadame: {
    name: 'Тру-мадам',
    origin:
      'Кулі котили в одинадцять воріт. Назва французька, найдавніша згадка англійська, 1572 року.',
    rules: [
      `У кожного по ${SHOTS_EACH} куль, котите по черзі.`,
      'Потягни кулю назад, як тятиву, або вперед і відпусти: що далі, то сильніше.',
      'Число над воротами показує очки. Що вужчі ворота, то вони дорожчі.',
      'Куля лишається у воротах і закриває їх для обох.',
      'Кулі, що стали на дорозі, заважають. Заб’єш чужу у ворота, і очки візьме суперник.',
      'Що сильніший кидок, то він менш точний.',
    ],
  },
  bikkelen: {
    name: 'Бікелен',
    origin:
      'Баранячі кісточки й м’ячик. Гра є на картині Брейгеля 1560 року, щоправда, там у неї грають діти.',
    rules: [
      `Підкинь м’ячик. Поки він летить, хапай кісточки, а тоді злови м’ячик. У кожного ${TOSSES_EACH} кидків.`,
      'Кожна кісточка дає очко, але лише якщо м’ячик спіймано.',
      'У першому кидку треба взяти щонайменше одну кісточку, у другому дві, і так до п’яти.',
      `Хто згріб усі ${BONES}, отримує ще ${SWEEP_POINTS} очки.`,
      'Не встиг зловити м’ячик, і весь кидок пропав.',
    ],
  },
  morra: {
    name: 'Мора',
    origin:
      'Гра на пальцях, відома ще з давнього Риму. Італійці грають у неї й досі, а що саме генуезькі моряки, це припущення.',
    rules: [
      'Обидва водночас викидають від одного до п’яти пальців і вигукують суму.',
      'Очко тому, хто вгадав суму. Якщо вгадали обидва або ніхто, очка немає.',
      'Перед кидком моряк зиркає ліворуч, праворуч або вгору. У кожного свої звички: той самий погляд часто означає ті самі пальці.',
      'Добрі гравці часто дурять поглядом і помічають, що ти показуєш найчастіше.',
      `Перемагає той, хто першим набрав ${MORRA_GOAL} очки.`,
    ],
  },
  zara: {
    name: 'Зара',
    origin:
      'Три кості й число, назване до кидка. Про того, хто програв у зару, писав Данте. Перекидання костей додано, щоб було над чим думати.',
    rules: [
      'Назви суму трьох костей і кидай. Що рідкісніша сума, то вона дорожча.',
      `Не вийшло? До ${ZARA_RETHROWS} разів можна перекинути будь-які кості, а решту лишити.`,
      'Влучив: забери очки або назви нове число й ризикни ними.',
      'Не влучив: усі очки цього ходу пропали.',
      `У кожного по ${ZARA_TURNS} ходи. Якщо порівну, граєте ще.`,
    ],
  },
  sevens: {
    name: 'Сімка',
    origin:
      'Німецька гра з кімнатами від 2 до 12. Схожа дошка збереглася приблизно з 1475-1525 років, а правила відомі з пізніших книжок.',
    rules: [
      `У кожного ${SEVENS_COUNTERS} фішок. Кинь дві кості: сума показує кімнату.`,
      'Порожня кімната бере фішку, зайнята віддає. Четвірка нічого не робить.',
      'Сімка лише бере. Дванадцятка віддає все з дошки, двійка все, крім сімки.',
      'За одну фішку в сімку можна перекинути одну з костей.',
      `За хід кидаєш від одного до ${SEVENS_THROWS} разів, спинитися можна після кожного.`,
      `Після ${SEVENS_TURNS} ходів перемагає той, у кого більше фішок. Лишився без фішок, і програв.`,
    ],
  },
  mill: {
    name: 'Млинок',
    origin:
      'Дошку для млинка знайшли в польському замку Цмелюв, вирізану в камені, мабуть, у XVI столітті. Ходив він по всій Європі.',
    rules: [
      `Спершу по черзі викладаєте по ${MILL_MEN} фішок, потім пересуваєте їх уздовж ліній на сусідню точку.`,
      'Три твої фішки в ряд на лінії: це млинок. Зніми одну чужу фішку, але не з млинка, якщо є інші.',
      'Млинок можна розімкнути й замкнути знову: щоразу знімаєш ще одну.',
      `Лишилося ${FLYING_MEN} фішки? Вони літають на будь-яку вільну точку.`,
      'Програє той, у кого лишилося дві фішки або немає ходів.',
      `Після ${MILL_QUIET} ходів без знятих фішок перемагає той, у кого їх більше.`,
    ],
  },
  tablut: {
    name: 'Таблут',
    origin:
      'Північна гра про облогу короля. Правила записав Карл Лінней у саамів 1732 року. Чи грали в неї в Бергені близько 1600-го, невідомо.',
    rules: [
      'Король із 8 охоронцями проривається до краю дошки, 16 нападників його ловлять. Сторону обираєш перед партією.',
      'Усі ходять прямо на будь-яку відстань, через фішки не стрибають.',
      'Фішку знімають, затиснувши її з двох боків. Стати між двома чужими самому можна.',
      'Короля теж беруть із двох боків, на троні з чотирьох, а біля трону з трьох.',
      'На порожній трон ніхто не стає й через нього не ходить. Королю й охоронцям закриті також табори нападників.',
      'Один вільний шлях до краю: король каже «райхі». Два шляхи: «туйху», і його вже не спинити.',
      `Після ${TABLUT_QUIET} ходів без знятих фішок нічия.`,
    ],
  },
  trictrac: {
    name: 'Триктрак',
    origin:
      'Гру на дошці з клинами й кістьми часто малювали в голландських корчмах XVII століття. Тут коротка партія: сім шашок і прості правила.',
    rules: [
      `У кожного ${TRICTRAC_MEN} шашок. Твої біжать до правого ближнього кута й сходять з дошки.`,
      'Кожна кость пересуває одну шашку. Однакові кості граються чотири рази.',
      'Де стоять дві чужі шашки, туди не можна. Самотню шашку збиваєш, і вона починає шлях спочатку.',
      'Сходити з дошки можна, коли всі твої шашки в останній чверті.',
      `Перед кидком можна подвоїти ставку. Суперник приймає або здається. Далі подвоїти може лише той, хто прийняв. За партію до ${TRICTRAC_DOUBLINGS} подвоєнь.`,
      'Перемагає той, хто першим зняв усі шашки.',
    ],
  },
  mangala: {
    name: 'Мангала',
    origin:
      'Камінці сіють по ямках. Гра є на османських мініатюрах, а найдавніші докладні записи про неї залишили європейці наприкінці XVII століття.',
    rules: [
      `У кожного по ${SOWING_BOARDS.mangala.pits} ямок, у кожній ${SOWING_BOARDS.mangala.seeds} камінці. Твій ряд ближній.`,
      'Візьми всі камінці зі своєї ямки й розклади по одному в наступні, проти годинникової стрілки.',
      'Якщо в останній ямці стало 2 або 4 камінці, вони твої, на будь-якому боці дошки.',
      'Разом із нею забираєш ямки перед нею, поки в них теж 2 або 4.',
      'Перемагає той, хто набрав понад половину камінців.',
      `Партія скінчилась, коли ходити нічим або ${SOWING_BOARDS.mangala.quiet} ходів ніхто нічого не взяв. Тоді кожен додає камінці зі свого ряду.`,
    ],
  },
  oware: {
    name: 'Оварі',
    origin:
      'Мангала Золотого Берега. Голландець Босман згадав її в книзі 1705 року. Правила тут ті, за якими грають у наш час.',
    rules: [
      `У кожного по ${SOWING_BOARDS.oware.pits} ямок, у кожній ${SOWING_BOARDS.oware.seeds} насінини. Твій ряд ближній.`,
      'Візьми все зі своєї ямки й розклади по одній у наступні, проти годинникової стрілки.',
      'Якщо остання насінина лягла на чужому боці й у ямці стало 2 або 3, вони твої.',
      'Разом із нею забираєш чужі ямки перед нею, поки в них теж 2 або 3.',
      'Забрати в суперника геть усе не можна. А якщо його ряд порожній, ти мусиш дати йому насіння.',
      `Перемагає той, хто набрав понад половину. Після ${SOWING_BOARDS.oware.quiet} ходів без здобичі кожен додає насіння зі свого ряду.`,
    ],
  },
  sungka: {
    name: 'Сунгка',
    origin:
      'Філіппінська гра мушлями на дошці, схожій на човен. Єзуїт Санчес описав її у словнику 1692 року під назвою «кунггіт».',
    rules: [
      `У кожного по ${SOWING_BOARDS.sungka.pits} ямок, у кожній ${SOWING_BOARDS.sungka.seeds} мушель, і ще скарбничка ліворуч.`,
      'Візьми мушлі зі своєї ямки й розклади по одній за годинниковою стрілкою. Одну клади й у свою скарбничку, чужу минай.',
      'Остання мушля лягла в непорожню ямку: бери з неї все й розкладай далі.',
      'Остання лягла у твою скарбничку: ходи ще раз.',
      'Остання лягла в порожню ямку на твоєму боці: забираєш її та все з чужої ямки навпроти.',
      'Перемагає той, хто набрав понад половину мушель.',
    ],
  },
  mpale: {
    name: 'Мпале',
    origin:
      'Гра острова Мозамбік на чотири ряди ямок. Її записали аж у наш час, але схожу гру на Мадагаскарі описали ще 1661 року.',
    rules: [
      'У кожного два ряди по 8 ямок, у кожній 2 насінини. Сієш лише по своїх рядах, проти годинникової стрілки.',
      'Ходити можна з ямки, де щонайменше дві насінини. Поодинокі рухають, лише коли інших немає, і тільки в порожню ямку.',
      'Остання насінина лягла в непорожню ямку: бери з неї все й сій далі.',
      'Остання лягла в порожню ямку твого внутрішнього ряду: забираєш усе з двох чужих ямок навпроти, якщо ближча з них не порожня.',
      `Перемагає той, хто першим забрав ${MPALE_GOAL} насінини або лишив суперника без ходу з меншим насінням на дошці.`,
    ],
  },
  pachisi: {
    name: 'Пачісі',
    origin:
      'Перегони хрестом за кидками мушель каурі. За переказом, падишах Акбар грав у них живими фігурами у дворі Фатехпур-Сікрі. Хрест тут коротший, ніж справжній.',
    rules: [
      `У кожного ${PACHISI_MEN} фішки. Перемагає той, хто першим привів додому ${PACHISI_GOAL}.`,
      'Кидаєш шість мушель. Скільки лягло отвором догори, стільки й клітинок, від двох до шести.',
      'Одна отвором догори дає 10, жодної дає 25. Кидок 6, 10 або 25 дає ще один кидок.',
      'Фішки йдуть проти годинникової стрілки навколо хреста, а тоді своєю середньою доріжкою додому.',
      'Став на клітинку з чужою фішкою: вона вертається на початок, а ти кидаєш ще раз.',
      'Клітинки з хрестиком: це фортеці. Там не збивають, і на зайняту чужим стати не можна.',
      'Ходити не обов’язково: можна перечекати у фортеці.',
    ],
  },
} as const satisfies Record<TavernGameId, TavernGame>

/** Local kinds of one game: whichever is won first brings the family's board to the collection. */
const FAMILY: Partial<Record<TavernGameId, TavernGameId>> = {
  oware: 'mangala',
  sungka: 'mangala',
  mpale: 'mangala',
}

export const familyOf = (id: TavernGameId): TavernGameId => FAMILY[id] ?? id

/** What is played in each port; a port left out has no gaming table yet. */
export const PORT_GAME: Partial<Record<PortId, TavernGameId>> = {
  lisbon: 'alquerque',
  seville: 'alquerque',
  madeira: 'alquerque',
  angra: 'alquerque',
  ribeiraGrande: 'alquerque',
  havana: 'alquerque',
  cartagena: 'alquerque',
  salvador: 'alquerque',
  recife: 'alquerque',
  hormuz: 'alquerque',
  macao: 'alquerque',
  london: 'shoveGroat',
  marseille: 'trouMadame',
  antwerp: 'bikkelen',
  genoa: 'morra',
  venice: 'zara',
  lubeck: 'sevens',
  gdansk: 'mill',
  bergen: 'tablut',
  amsterdam: 'trictrac',
  istanbul: 'mangala',
  alexandria: 'mangala',
  mocha: 'mangala',
  elmina: 'oware',
  manila: 'sungka',
  mozambique: 'mpale',
  surat: 'pachisi',
  goa: 'pachisi',
  cochin: 'pachisi',
  colombo: 'pachisi',
}

/** What a captain can put on the table, in ducats: a sailor earns two a day. */
export const STAKES = [5, 15, 40] as const

export type Stake = (typeof STAKES)[number]

/** All the money the sailors at one table have to lose. */
export const TABLE_PURSE = 100

/** Ducats that come back to an emptied table each day. */
export const PURSE_PER_DAY = 10

/** The smallest stake for which a beaten sailor tells his home port's prices instead of paying. */
export const PRICES_STAKE: Stake = 15

/** Experience for the first win at a game, when its board joins the captain's collection. */
export const FIRST_WIN_XP = 100

export const RIVAL_SKILLS = ['boy', 'sailor', 'boatswain'] as const

export type RivalSkill = (typeof RIVAL_SKILLS)[number]

export type RivalHabits = {
  name: string
  /** How well he plays, for the card before a match. */
  note: string
  /** Alquerque: how many moves ahead he looks. */
  depth: number
  /** Alquerque: how often he moves without thinking. */
  slip: number
  /** His share of the evenings: how often he is the one at the table. */
  share: number
}

/**
 * Measured on 150 matches each: a beginner (two moves ahead, every other move
 * careless) beats the boy nine times in ten, the sailor in about half the
 * matches and the boatswain in one of five; a steady player beats the
 * boatswain in about half. The other games keep their own measures of skill
 * beside their boards, tuned to the same shares as far as dice allow.
 */
export const RIVALS = {
  boy: { name: 'юнга', note: 'грає слабко', depth: 1, slip: 0.5, share: 0.4 },
  sailor: { name: 'матрос', note: 'грає посередньо', depth: 2, slip: 0.5, share: 0.4 },
  boatswain: { name: 'боцман', note: 'грає добре', depth: 3, slip: 0.3, share: 0.2 },
} as const satisfies Record<RivalSkill, RivalHabits>
