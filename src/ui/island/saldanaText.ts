import { PORTS } from '../../data/ports.ts'
import {
  FALSE_COURSE_DAYS,
  FALSE_COURSE_STANDING,
  FALSE_TRAILS,
  PAGE_PUZZLE_DAYS,
  TRUE_COURSE_STANDING,
  type FalseTrailId,
  type SaldanaAnswer,
} from '../../data/saldana.ts'
import {
  daysToTrace,
  isMapDone,
  type Saldana,
  type Trace,
  type TraceKind,
} from '../../engine/saldana.ts'
import type { Secrecy } from '../../engine/secrecy.ts'
import { formatDays } from '../format.ts'
import type { Letter, Line } from './islandText.ts'

/** What don Enrique says and writes, and what his map tells. */

export const ENRIQUE = 'Дон Енріке Салдана, королівський картограф'

export const TRAIL_NAME: Record<FalseTrailId, string> = {
  azores: 'Азори',
  capeVerde: 'Зелений Мис',
  bermuda: 'Бермуди',
}

/** What a pin in his map stands for. */
const PIN_TEXT: Record<TraceKind, string> = {
  wood: 'велика закупівля дерева',
  fleet: 'твій корабель із припасами',
  settlers: 'переселенці на твоєму борту',
  merchant: 'чужий купець хвалився гаванню',
  sighted: 'моряки бачили тебе біля острова',
  light: 'рибалки бачили світло маяка',
  brig: 'його бриг бачив твій корабель',
  course: 'курс, який ти йому дав',
}

export const pinText = ({ kind, portId, day }: Trace, today: number): string => {
  const ago = today > day ? `${formatDays(today - day)} тому` : 'сьогодні'
  return `${PORTS[portId].name}, ${ago}: ${PIN_TEXT[kind]}.`
}

const HEARD: Record<Exclude<TraceKind, 'course'>, string> = {
  wood: 'хтось купив стільки дерева, що вистачить на цілу вулицю',
  fleet: 'ваш корабель вантажиться припасами, а куди їх возить, не каже',
  settlers: 'цілі родини сідають на ваш корабель, махають руками й не вертаються',
  merchant: 'один купець хвалиться гаванню, якої немає на жодній мапі',
  sighted: 'ваш корабель бачили там, де, за моїми мапами, пливти нікуди',
  light: 'рибалки клянуться, що посеред океану світить маяк',
  brig: 'мій бриг бачив ваш корабель, і обидва поводилися чемно',
}

const heard = ({ kind, portId }: Trace): string =>
  kind === 'course'
    ? 'Дякую за курс. Я перевірив його двічі, бо не звик, щоб мені казали правду.'
    : `З порту ${PORTS[portId].name} мені пишуть, що ${HEARD[kind]}.`

/** The rest of each letter, by its place. */
const LETTERS: readonly (readonly string[])[] = [
  [
    'Ми не знайомі, тож даруйте мою цікавість. Я малюю мапи для короля. На одній є порожнє місце, і воно не дає мені спати вже тридцять років.',
    'Відповідати не обов’язково. Я людина терпляча, і чорнила в мене багато.',
  ],
  [
    'Це вже друга шпилька. Я розпитував про вас у тавернах, і про вас кажуть лише добре. Мені від цього незручно.',
    'Дружина питає, чому я пишу людині, якої ніколи не бачив. Я відповів, що саме тому.',
  ],
  [
    'Три шпильки, капітане, це вже не випадок. У тих водах тепер ходить мій бриг. Він нікого не чіпає, лише дивиться.',
    'Я чекаю в Севільї, у таверні «Під Хіральдою». Маю сторінку з журналу вашого острова й одне питання. Вино тут пристойне.',
  ],
  [
    'Один ваш гість дуже любить міряти причали кроками. Не гнівайтеся на нього, він мій.',
    'Коло на мапі вже таке мале, що його накриває мій кухоль. Доводиться пити обережно.',
  ],
  [
    'Мапа майже готова. Лишилося попливти самому, а я страшенно не люблю хитавиці.',
    'Тому я почекаю. Колись ви самі захочете сказати світові, де ви. Я буду неподалік.',
  ],
]

/** His letter that came with this trace, counted from 0. */
export const saldanaLetter = (index: number, trace: Trace): Letter & { from: string } => ({
  title: index === 0 ? 'Лист від незнайомця' : `Лист від дона Енріке, ${index + 1}-й`,
  lines: [`Капітане! ${heard(trace)}`, ...(LETTERS[index] ?? [])],
  button: 'Сховати листа',
  from: ENRIQUE,
})

const TRACE_LINES: readonly string[] = [
  'Лише море. Гарне, велике й порожнє. Ніхто не буває таким порожнім без причини.',
  'Перша шпилька, капітане. Поки що це просто гарна дірка в мапі.',
  'Дві шпильки. Між ними вже можна провести лінію, а я дуже люблю лінії.',
  'Третя шпилька, капітане. Коло вже менше за Андалусію, а я ще не вставав з-за столу.',
  'Чотири. Дружина просить прибрати мапу з обіднього столу. Я прошу ще місяць.',
  'П’ять. Я знаю, де ви, з точністю до одного обіду. Далі ваш хід, капітане.',
]

/** What he mutters over his map today. */
export const mapLine = ({ traces, away }: Saldana): Line => ({
  text: away
    ? 'Мене немає вдома. Якщо острова не буде й тут, я напишу дуже ввічливу скаргу.'
    : (TRACE_LINES[traces.length] ?? ''),
  who: ENRIQUE,
})

export const awayText = ({ away }: Saldana, today: number): string => {
  if (!away) return ''
  const days = formatDays(away.until - today)
  return away.to === 'course'
    ? `Він пливе твоїм хибним курсом, ще ${days}.`
    : `Він шукає острів тут: ${TRAIL_NAME[away.to]}, ще ${days}.`
}

/** When the next pin may come, for the chip over the map. */
export const nextPinText = (saldana: Saldana, secrecy: Secrecy, today: number): string => {
  if (isMapDone(saldana)) return 'Він чекає'
  const { away } = saldana
  if (away) return `У морі ${formatDays(away.until - today)}`
  const days = daysToTrace(saldana, secrecy, today) ?? 0
  return days > 0 ? `Новий за ${formatDays(days)}` : 'Шукає новий'
}

export const trailText = (id: FalseTrailId): string =>
  `${TRAIL_NAME[id]}: він шукатиме там ${formatDays(FALSE_TRAILS[id].days)}. За цей час жодного нового сліду, і бриг піде від острова. Удруге сюди вже не повірить.`

export const ANSWER_LABEL: Record<SaldanaAnswer, string> = {
  false: 'Хибний курс',
  true: 'Справжній курс',
  none: 'Без угоди',
}

/** What comes of each answer, told before it is given. */
export const ANSWER_TEXT: Record<SaldanaAnswer, string> = {
  false: `Сторінка твоя. Він шукатиме деінде ${formatDays(FALSE_COURSE_DAYS)}, а коли зрозуміє, добре ім’я в Іспанії впаде на ${-FALSE_COURSE_STANDING}.`,
  true: `Сторінка твоя, а добре ім’я в Іспанії зросте на ${TRUE_COURSE_STANDING}. На його мапі одразу з’явиться нова шпилька.`,
  none: `Сторінка лишиться в нього. Беатріс складе її з уривків сама, за ${formatDays(PAGE_PUZZLE_DAYS)}.`,
}

export const ANSWER_BUTTON: Record<SaldanaAnswer, string> = {
  false: 'Дати хибний курс',
  true: 'Сказати правду',
  none: 'Випити й піти',
}

export const TABLE_LINE: Line = {
  text: 'Ця сторінка лежала в нашому архіві сто років. Вона ваша. Мені досить одного числа, капітане: курсу від Мадейри.',
  who: ENRIQUE,
}

/** What he says once it is settled. */
export const DEAL_LINE: Record<SaldanaAnswer, string> = {
  false: 'Дякую. Я не питатиму, чи це правда. Спитаю в моря.',
  true: 'Отак просто? Тридцять років я готувався до торгу. Прошу, беріть сторінку. І келих теж.',
  none: 'Шкода. Але я б на вашому місці теж мовчав. Сторінка почекає, і я почекаю.',
}

export const SIXTH_PAGE: readonly string[] = [
  '«Сьогодні я підписав. Місто, дзвін і триста дванадцять душ переходять короні. За це мені дають титул і дім у Севільї. Людям скажу завтра.»',
  'Нижче дописано іншою рукою: «Не сказав. Ми дізналися, коли прийшли кораблі.»',
]

export const SPY_LINE =
  'Один із них міряє причал кроками й записує. Купці рахують гроші, капітане, а не кроки.'

/** What the taverns say once he has begun to ask in them. */
export const TAVERN_WORD =
  '«Питав тут про тебе один іспанець. Сивий, чемний, і чорнило на пальцях. За все заплатив, а мені від того лише тривожніше.»'
