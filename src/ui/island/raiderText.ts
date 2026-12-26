import {
  HARBOUR_BLAME_DAYS,
  RAID_HALT_DAYS,
  TRIBUTE_DAYS,
  PIETER_BRANDY,
} from '../../data/raiders.ts'
import {
  isHarbourGiven,
  isPeaceBought,
  tributePrice,
  type KrukAnswer,
  type Raiders,
} from '../../engine/raiders.ts'
import { formatAmount, formatDays } from '../format.ts'
import type { Line } from './islandText.ts'

/** What Kruk and Crooked Pieter say, and what is said of them. */

export const KRUK = 'Мартен Крук, капітан «Вдовиної долі»'
export const PIETER = 'Кривий Пітер'

/** How things stand with Kruk, which decides what he says. */
export type KrukMood = 'offer' | 'raid' | 'harbour' | 'peace' | 'beaten' | 'gone'

export const moodOf = (raiders: Raiders, day: number): KrukMood => {
  if (raiders.raidOn !== undefined) return 'raid'
  if (raiders.isWaiting) return 'offer'
  if (isHarbourGiven(raiders)) return 'harbour'
  if (isPeaceBought(raiders, day)) return 'peace'
  return raiders.answer?.day === raiders.heldOn ? 'beaten' : 'gone'
}

/** One or two words beside his name in the harbour. */
export const KRUK_NOTE: Record<KrukMood, string> = {
  offer: 'Чекає',
  raid: 'Набіг',
  harbour: 'У гавані',
  peace: 'Спокій',
  beaten: 'Відступив',
  gone: 'У морі',
}

export const KRUK_TITLE: Record<KrukMood, string> = {
  offer: 'Захист за гавань',
  raid: 'Набіг близько',
  harbour: 'Піратська гавань',
  peace: 'Куплений спокій',
  beaten: 'Гавань вистояла',
  gone: 'Крук у морі',
}

export const KRUK_LINE: Record<KrukMood, Line> = {
  offer: {
    text: 'Причал на сорок кораблів, а стоїть один. Ми берегтимемо острів від чужих, а ти не питатимеш, що в наших трюмах.',
    who: KRUK,
  },
  raid: {
    text: 'Комори в тебе повні, а замки нові. Зайду подивитися, чи добрі.',
    who: KRUK,
  },
  harbour: {
    text: 'Мої люди навіть вітаються. Дехто з твоїх теж.',
    who: KRUK,
  },
  peace: { text: 'Гроші пораховано. Я тебе не бачу, ти мене теж.', who: KRUK },
  beaten: { text: 'Щогли відростуть. Я терплячий.', who: KRUK },
  gone: { text: 'Моря багато, а гаваней мало. Ще побачимося.', who: KRUK },
}

/** The plain facts under his words. */
export const krukFacts = (raiders: Raiders, day: number, hasFort = false): string => {
  switch (moodOf(raiders, day)) {
    case 'raid':
      return `Його чекають через ${formatDays(Math.max(1, (raiders.raidOn ?? day) - day))}. Заберуть ${hasFort ? 'чверть' : 'половину'} зерна й товару, а будівництво стане на ${formatDays(RAID_HALT_DAYS)}. Люди сховаються в горах.`
    case 'harbour':
      return `Набігів немає, на ринку буває здобич. Раз на ${formatDays(HARBOUR_BLAME_DAYS)} добре ім’я в кожній країні спадає на 1.`
    case 'peace':
      return `Крук не чіпатиме острів ще ${formatDays(raiders.calmUntil - day)}.`
    case 'beaten':
    case 'gone':
      return 'Поки про острів мало знають, він сюди не поспішає.'
    case 'offer':
      return `Він чекатиме ще ${formatDays(Math.max(1, raiders.calmUntil - day))}, а потім прийде з набігом.`
  }
}

export const answerLabel = (choice: KrukAnswer, raiders: Raiders): string => {
  if (choice === 'harbour') return 'Дати гавань'
  if (choice === 'tribute') return `Відкуп ${formatAmount(tributePrice(raiders))}`
  if (isHarbourGiven(raiders)) return 'Відібрати гавань'
  return raiders.isWaiting && raiders.raidOn === undefined ? 'Відмовити' : 'Вийти в бій'
}

export const answerNote = (choice: KrukAnswer, hasXebec: boolean): string => {
  if (choice === 'harbour') return 'Набігів не буде, та ім’я спадає'
  if (choice === 'tribute') return `${formatDays(TRIBUTE_DAYS)} спокою, потім повернуться`
  return hasXebec ? 'Бій у гавані: фрегат і шебека' : 'Бій у гавані: сам фрегат'
}

/** Before a battle Pieter either keeps his word or says which side he is on. */
export const pieterLine = ({ pieter }: Raiders): Line | undefined => {
  if (pieter?.state === 'left') return undefined
  return pieter
    ? { text: 'Борг віддано, тепер моя черга. Я проведу шебеку на рифи.', who: PIETER }
    : {
        text: `Я винен там ${PIETER_BRANDY} бренді. Не віддам до бою, піду до своїх.`,
        who: PIETER,
      }
}

export const PIETER_ASKS: Line = {
  text: 'Колись я плавав із Круком і лишився винен. Віддам борг, і мені не буде чого в нього робити.',
  who: PIETER,
}

export const PIETER_REPAID: Line = {
  text: 'Уперше за двадцять років нікому не винен. Не знаю, куди подіти руки.',
  who: PIETER,
}
