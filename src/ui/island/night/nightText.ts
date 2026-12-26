import { SIGN_TEXT } from '../ending/endingText.ts'
import type { NightWay } from '../../../data/bellNight.ts'
import type { ResidentId } from '../../../data/village.ts'
import type { NightWind } from '../../../engine/bellNight.ts'
import type { NightView } from '../../../state/bellNight.ts'

/** The night of the bell in words. */

type Remark = { text: string; who: ResidentId }

const SHIPS = ['жодного корабля', 'один корабель', 'два кораблі', 'три кораблі'] as const

/** «два кораблі». */
export const shipsInWords = (count: number): string => SHIPS[count] ?? SHIPS[3]

export const BELL_LINE: Remark = {
  text: 'Як ударимо, нас почують усі: і друзі, і король. Тому бий тоді, коли готове місто, а не коли готові вони.',
  who: 'ilse',
}

export const BELL_AGAIN: Remark = {
  text: 'Дах новий, монета нова, а дзвін той самий. Він не тріснув. Ми теж.',
  who: 'ilse',
}

/** What the king offers, as don Enrique puts it down on the table. */
export const LETTER_LINE = {
  text: 'Губернатор, маркіз, третина мита. Ваш попередник читав цей лист довше за вас, капітане.',
  who: 'Дон Енріке Сальданья',
}

export const LETTER_THINGS = ['treaty', 'pen', 'candle'] as const

export type LetterThing = (typeof LETTER_THINGS)[number]

export const LETTER_LABEL: Record<LetterThing, string> = {
  treaty: 'Угода засновника',
  pen: 'Перо',
  candle: 'Свічка',
}

export const LETTER_TEXT: Record<LetterThing, string> = {
  treaty:
    'Ті самі слова, що й у листі короля, лише папір старший на сто років. Захист, титул, третина мита. Внизу підпис засновника, і чорнило під ним розпливлося.',
  pen: `Підпис зробить тебе губернатором, і бою не буде. ${SIGN_TEXT.gives} Ілзе дивиться не на лист, а на тебе.`,
  candle:
    'Лист згорить, і король матиме відповідь: ні. До світанку ескадра зайде в гавань, а як її зустріти, вирішиш ти. Час є: без твого слова ніч не скінчиться.',
}

export const NIGHT_LINE: Record<NightWay, Remark> = {
  seals: {
    text: 'Три прапори на причалі. Стріляти по них означає воювати з трьома коронами одразу. На таке в них немає наказу.',
    who: 'beatris',
  },
  lights: {
    text: 'Вони йдуть на світло, як ішов мій брат. Дозволь мені раз у житті погасити маяк.',
    who: 'yusuf',
  },
  battle: {
    text: 'Мій корабель стоїть на варті, Ніно вже підняв вітрила. Веди, а ми поруч.',
    who: 'tome',
  },
}

export const WAY_NAME: Record<NightWay, string> = {
  seals: 'Три печатки',
  lights: 'Фальшиві вогні',
  battle: 'Бій у гавані',
}

export const WAY_BUTTON: Record<NightWay, string> = {
  seals: 'Підняти прапори',
  lights: 'Повести їх на рифи',
  battle: 'Вийти в бій',
}

/** Whether a way is open tonight. */
export const isWayOpen = (way: NightWay, view: NightView): boolean => {
  switch (way) {
    case 'seals':
      return view.seals.have >= view.seals.need
    case 'lights':
      return view.lights.hasChart && !view.lights.areSpent
    case 'battle':
      return true
  }
}

/** How ready it is, in a few words. */
export const wayState = (way: NightWay, view: NightView): string => {
  switch (way) {
    case 'seals':
      return `печаток ${view.seals.have} з ${view.seals.need}`
    case 'lights':
      if (view.lights.areSpent) return 'вже горіли'
      return view.lights.hasChart ? `вогнів ${view.lights.count}` : 'немає мапи рифів'
    case 'battle':
      return `союзників ${view.allies.length}`
  }
}

/** What it takes and what comes of it. */
export const wayNote = (way: NightWay, view: NightView): string => {
  switch (way) {
    case 'seals':
      return isWayOpen('seals', view)
        ? 'На світанку піднімемо три прапори, і ескадра піде без бою.'
        : 'Печатки дають корони, яким рада пише листи в ратуші. Можна відкласти відповідь і привезти решту.'
    case 'lights':
      if (view.lights.areSpent) return 'Другий раз на це ніхто не поведеться. Решту доведеться зустріти в гавані.'
      return view.lights.hasChart
        ? 'Розстав ліхтарі на березі так, щоб кораблі сіли на рифи. Хто пройде, з тим буде бій. Спроба одна.'
        : 'Мапа рифів лежить у домі лоцмана в старому кварталі. Її треба знайти.'
    case 'battle':
      return `Поруч стануть: ${view.allies.map(({ name }) => name).join(', ')}. На воді одночасно троє, решта вийде на заміну.`
  }
}

export const WIND_NAME: Record<NightWind, string> = {
  west: 'Вітер із заходу',
  'north-west': 'Вітер із північного заходу',
  'north-east': 'Вітер із північного сходу',
  east: 'Вітер зі сходу',
}

/** Yusuf on how the lights stand, by how many of the ships will strike. */
export const lightsLine = (onReefs: number, ships: number, warned: number): string => {
  if (onReefs === ships) return 'Усі повірили. Тепер лишилося запалити й не дихати.'
  if (warned > 0) return 'Двоє йдуть на один вогонь. Задній побачить, як передній сів, і відверне.'
  if (onReefs === 0) return 'Ніхто ще не йде на каміння. Посунь вогонь так, щоб риф ліг у них на дорозі.'
  return onReefs === 1
    ? 'Один повірив. Решта пройде повз рифи, якщо так і лишити.'
    : 'Двоє повірили. Третій тримається глибини.'
}

export const lightsDone = (struck: number, left: number): string => {
  if (left === 0) return 'Ескадра сиділа на рифах до світанку. Людей зняли човнами й дали сухе. Воювати стало ні з ким.'
  if (struck === 0) return 'Кораблі пройшли повз. Лишається зустріти їх у гавані.'
  return `На рифах ${shipsInWords(struck)}, людей знімуть уранці. У гавань зайде ${shipsInWords(left)}.`
}

export const DAWN_NEWS: Record<NightWay, string> = {
  seals:
    'Місто встояло. Три прапори побачили з флагмана, і ескадра розвернулася, не зробивши й пострілу.',
  lights: 'Місто встояло. Ескадра сіла на рифи. Юсуф уперше за сто ночей заснув раніше за маяк.',
  battle: 'Місто встояло. Ескадра пішла в туман, а Ніно тепер вітається лише через рупор.',
}

export const BELL_NEWS = 'Дзвін ударив, і його почули всі. За туманом стали вогні королівської ескадри.'

export const FALLEN_NEWS =
  'Ніч програли. Ратуша й монетний двір згоріли, зі складів забрали половину, частина людей пішла. Усі живі, і дзвін цілий. Відбудуємось і вдаримо ще раз.'
