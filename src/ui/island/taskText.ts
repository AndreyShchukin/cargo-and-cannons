import { COUNCIL_REQUESTS } from '../../data/endings.ts'
import type { BuildingId } from '../../data/island.ts'
import { shipsInWords } from './night/nightText.ts'
import { OPEN_PORT_IDS, PORTS } from '../../data/ports.ts'
import { MEETING_PORT } from '../../data/saldana.ts'
import { SEAL_STANDING, type CrownId } from '../../data/freeCity.ts'
import { PORT_STATE } from '../../data/states.ts'
import { REQUESTS, type ResidentId } from '../../data/village.ts'
import { TOWN_REQUESTS } from '../../data/town.ts'
import { endingNow, type GameState } from '../../state/game.ts'
import { isAboard, isComing, type IslandTask, type Load } from '../../state/islandTask.ts'
import { CROWN_NAME } from './crownText.ts'
import { formatDays } from '../format.ts'
import { PLACE_TEXT } from './oldQuarterText.ts'
import { ENDING_AIM, ENDING_NAME, ENDING_REASON } from './ending/endingText.ts'
import { listGoods } from './islandText.ts'

/** What the island asks of the captain, said in a few words: they stand on the map all the time. */

const BUILD_TITLE: Record<BuildingId, string> = {
  well: 'Відновити криницю',
  store: 'Накрити склад',
  garden: 'Засадити городи',
  market: 'Збудувати ринок',
  tavern: 'Збудувати таверну',
  workshop: 'Збудувати майстерню',
  hospital: 'Збудувати лікарню',
  shipyard: 'Збудувати верф',
  lighthouse: 'Збудувати маяк',
  school: 'Збудувати школу',
  bank: 'Збудувати банк',
  fort: 'Збудувати форт',
  hall: 'Збудувати ратушу',
  mint: 'Збудувати монетний двір',
  guardship: 'Збудувати корабель Томе',
}

const WORK_TITLE: Record<BuildingId, string> = {
  well: 'Криницю відновлюють',
  store: 'Склад накривають',
  garden: 'Городи засаджують',
  market: 'Ринок будують',
  tavern: 'Таверну будують',
  workshop: 'Майстерню будують',
  hospital: 'Лікарню будують',
  shipyard: 'Верф будують',
  lighthouse: 'Маяк будують',
  school: 'Школу будують',
  bank: 'Банк будують',
  fort: 'Форт будують',
  hall: 'Ратушу будують',
  mint: 'Монетний двір будують',
  guardship: 'Корабель Томе будують',
}

const ASKER: Record<ResidentId, string> = {
  ilse: 'Ілзе',
  tome: 'Томе',
  beatris: 'Беатріс',
  yusuf: 'Юсуфа',
}

const askerOf = (index: number): string => {
  const first = [...REQUESTS, ...TOWN_REQUESTS]
  const request = first[index] ?? COUNCIL_REQUESTS[(index - first.length) % COUNCIL_REQUESTS.length]
  return request ? ASKER[request.who] : 'людей'
}

export const taskTitle = (task: IslandTask): string => {
  switch (task.kind) {
    case 'letter':
      return 'Прочитати листа'
    case 'return':
      return 'Повернутися на острів'
    case 'bread':
      return 'Привезти зерна'
    case 'boat':
      return 'Вирішити, що з човном'
    case 'lamp':
      return 'Вирішити, чи світити маяку'
    case 'kruk':
      return 'Відповісти піратам'
    case 'raid':
      return 'Захистити гавань'
    case 'pieter':
      return 'Віддати борг Пітера'
    case 'meeting':
      return 'Зустріти дона Енріке'
    case 'spy':
      return 'Вислати шпигуна'
    case 'build':
      return BUILD_TITLE[task.building]
    case 'work':
      return WORK_TITLE[task.building]
    case 'quarter':
      return 'Розчистити старий квартал'
    case 'clearing':
      return `Розчищають ${PLACE_TEXT[task.place].what}`
    case 'explore':
      return `Оглянути ${PLACE_TEXT[task.place].what}`
    case 'page':
      return 'Прочитати сторінку журналу'
    case 'people':
      return 'Привезти переселенців'
    case 'request':
      return `Виконати прохання ${askerOf(task.index)}`
    case 'winter':
      return 'Перезимувати'
    case 'level':
      return `Досягти ${task.need}-го рівня`
    case 'village':
      return 'Заснувати село'
    case 'town':
      return 'Проголосити містечко'
    case 'port':
      return 'Проголосити порт'
    case 'city':
      return 'Проголосити вільне місто'
    case 'letters':
      return 'Написати до корон'
    case 'seal':
      return `Здобути печатку: ${CROWN_NAME[task.crown]}`
    case 'bell':
      return 'Вдарити в дзвін'
    case 'answer':
      return 'Відповісти королю'
    case 'squadron':
      return 'Зустріти ескадру'
    case 'flag':
      return 'Підняти прапор'
    case 'done':
      return task.ending ? ENDING_NAME[task.ending] : 'Усі справи зроблено'
  }
}

/** A country's ports where its chancery takes the council's letter. */
export const crownPorts = (crown: CrownId): string =>
  OPEN_PORT_IDS.filter((portId) => PORT_STATE[portId] === crown)
    .map((portId) => PORTS[portId].name)
    .join(', ')

/** Goods not in the hold yet. */
const missing = (loads: readonly Load[]): { goodId: Load['goodId']; units: number }[] =>
  loads
    .map(({ goodId, units, aboard, coming = 0 }) => ({ goodId, units: units - aboard - coming }))
    .filter(({ units }) => units > 0)

const loadNote = (task: IslandTask & { loads: Load[] }): string => {
  if (isAboard(task)) return 'Усе в трюмі, час на острів'
  return isComing(task) ? 'Везе твій флот' : `Купити: ${listGoods(missing(task.loads))}`
}

/** One short line under the title: what to do about it now. */
export const taskNote = (task: IslandTask): string => {
  switch (task.kind) {
    case 'letter':
      return 'Він чекає в будь-якому порту'
    case 'return':
    case 'build':
    case 'request':
    case 'pieter':
    case 'quarter':
      return loadNote(task)
    case 'bread':
      if (isAboard(task) || isComing(task)) return loadNote(task)
      return task.days > 0 ? `Хліба там на ${formatDays(task.days)}` : 'Хліб там скінчився'
    case 'boat':
    case 'lamp':
    case 'village':
    case 'town':
    case 'port':
    case 'city':
    case 'bell':
    case 'flag':
      return 'На тебе чекають на острові'
    case 'answer':
      return 'Лист лежить у ратуші на острові'
    case 'squadron':
      return `За туманом біля острова ${shipsInWords(task.ships)}`
    case 'spy':
      return 'Він у гавані на острові'
    case 'meeting':
      return `Чекає в таверні, ${PORTS[MEETING_PORT].name}`
    case 'kruk':
      return `Чекає ще ${formatDays(task.days)}`
    case 'raid':
      return `Набіг через ${formatDays(task.days)}`
    case 'explore':
      return 'Старий квартал на острові'
    case 'page':
      return 'Беатріс чекає в школі'
    case 'work':
    case 'clearing':
      return `Ще ${formatDays(task.days)}`
    case 'people':
      return task.aboard > 0
        ? `На борту ${task.aboard}, час на острів`
        : `Людей ${task.have} з ${task.need}`
    case 'winter':
      return `Ще ${formatDays(task.days)}`
    case 'level':
      return `Зараз ${task.have}-й, торгуй і бери доручення`
    case 'letters':
      return `У ратуші на острові, печаток ${task.have} з ${task.need}`
    case 'seal':
      if (!task.isWelcome) return `Треба добре ім’я від ${SEAL_STANDING}`
      return isAboard(task) ? `Відвези в порт: ${crownPorts(task.crown)}` : loadNote(task)
    case 'done':
      return task.ending === 'ghost' ? 'Острів живе тихо' : 'Торгуй і навідуй острів'
  }
}

/** Why it matters, for the list of tasks. */
export const taskReason = (task: IslandTask): string => {
  switch (task.kind) {
    case 'letter':
      return 'Хтось шукає капітана, який тримає слово.'
    case 'return':
      return 'Сорок людей віддали тобі останню тисячу дукатів. Їм потрібні зерно й дерево. Можна привезти частину: решту довезеш наступним рейсом.'
    case 'bread':
      return 'Без хліба ніхто не загине, але будівництво стоїть.'
    case 'boat':
      return 'З туману прийшов чужий човен. Рибалки знають, де острів, і чекають на твоє слово.'
    case 'lamp':
      return 'Вежу збудовано. Юсуф просить світла, Ілзе боїться, що його побачать чужі.'
    case 'kruk':
      return 'Мартен Крук пропонує захист за право стояти в гавані. Можна дати гавань, відкупитися або відмовити. Мовчання закінчиться набігом.'
    case 'raid':
      return 'Встигни на острів і вийди в бій або відкупися. Інакше заберуть зерно й товар зі складів.'
    case 'pieter':
      return 'Він чекає в таверні містечка. Без боргу Пітер допоможе проти Крука, а з боргом піде до нього.'
    case 'meeting':
      return 'Королівський картограф привіз сторінку з журналу першого міста й має одне питання. Поспішати нікуди: він чекатиме.'
    case 'spy':
      return 'Один із чужих купців міряє гавань для дона Енріке. Вишли його, поки не відплив: інакше таємниця втратить 3.'
    case 'build':
      return 'Матеріали можна возити частинами.'
    case 'quarter':
      return 'На схилі над гаванню лежить перше місто. Дерево можна привезти одразу на всі доми. У кожному є сторінка журналу й корисна знахідка. Для наступної епохи це не обов’язково.'
    case 'explore':
      return 'Каміння прибрали, усередині темно. Візьми ліхтар і пошукай сторінку журналу та знахідку.'
    case 'page':
      return 'Беатріс прочитає її вголос. За кожну сторінку дають досвід.'
    case 'work':
    case 'clearing':
      return 'Роботи йдуть, поки є хліб.'
    case 'people':
      return `Шукай у тавернах портів, у кутку «Доручення». Зараз на острові ${task.have} людей, треба ${task.need}.`
    case 'request':
      return task.isExtra
        ? 'За це дякують досвідом. Для наступної епохи не обов’язково.'
        : 'Без виконаних прохань село не стане містечком.'
    case 'winter':
      return 'Торгуй, а на острів час від часу довозь зерна.'
    case 'level':
      return 'Люди підуть за капітаном, про якого вже чули. Досвід дають торгівля, доручення й острів.'
    case 'village':
      return 'Табір готовий, зима позаду. Дай місту назву.'
    case 'town':
      return 'У селі є все, що треба. Проголоси його містечком на острові.'
    case 'port':
      return 'У містечку є все, що треба. Проголоси його портом на острові.'
    case 'city':
      return 'У порту є все, що треба. Проголоси його вільним містом на острові.'
    case 'letters':
      return 'Рада просить корони визнати місто. Лист пишуть у ратуші, а везеш його ти. Поспіху немає, і місто росте й без печаток.'
    case 'seal':
      return `Лист віддають у канцелярії порту: ${crownPorts(task.crown)}. Разом із ним кладуть дарунок. Печатку ставлять тому, чиє добре ім’я в цій країні від ${SEAL_STANDING}.`
    case 'bell':
      return 'Три справи скінчено, місто повне. На дзвін прийдуть і друзі, і королівська ескадра. Строку немає: бий, коли все буде напоготові.'
    case 'answer':
      return 'Дон Енріке привіз листа від короля. Ескадра стоїть за туманом і чекатиме, скільки треба.'
    case 'squadron':
      return 'Є три шляхи: печатки трьох корон, фальшиві вогні на березі або бій у гавані. Ескадра чекає на твоє слово.'
    case 'flag':
      return 'Місто встояло. Який прапор підняти на вежі, вирішуєш ти, і це назавжди. Поспіху немає.'
    case 'done':
      if (task.ending) return ENDING_REASON[task.ending]
      return 'Продовження історії ще попереду. А поки слідкуй, щоб людям вистачало зерна.'
  }
}

/** What the present age leads to, by its place in the ages. */
const AGE_AIM: readonly string[] = [
  'Відбудувати табір, пережити зиму й заснувати село.',
  'Виростити село в містечко.',
  'Підготувати містечко до того, щоб стати портом.',
  'Виростити порт у вільне місто.',
  'Скінчити три справи ради, заселити місто й пережити ніч дзвону.',
]

export const GREAT_AIM = 'Велика мета: збудувати на острові вільне місто для тих, кому нікуди йти.'

/** What the captain is after now: the age's own aim, or life as it is after the end. */
export const aimOf = (game: GameState, age: number): string | undefined => {
  const ending = endingNow(game)?.kind
  return ending ? ENDING_AIM[ending] : AGE_AIM[age]
}
