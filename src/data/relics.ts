/** One-off finds of the rarest adventures: each is kept for good and helps the captain for good. */

export const RELIC_IDS = [
  'pistol',
  'compass',
  'lens',
  'astrolabe',
  'whistle',
  'ring',
  'bezoar',
  'icon',
  'quadrant',
  'mallet',
] as const

export type RelicId = (typeof RELIC_IDS)[number]

/** What a relic can add to, each a share: 0.1 is ten per cent. */
export type RelicPower =
  | 'boarding'
  | 'deckAim'
  | 'speed'
  | 'oceanSpeed'
  | 'sight'
  | 'wages'
  | 'haggle'
  | 'deal'
  | 'sickness'
  | 'storm'
  | 'gunnery'
  | 'yardRepair'
  | 'battleRepair'

export type Relic = {
  name: string
  /** What it does, for the player; `{power}` stands for that power's figure. */
  effect: string
  /** Where it comes from, in a sentence. */
  tale: string
  powers: Partial<Record<RelicPower, number>>
}

export const RELICS = {
  pistol: {
    name: 'Пістоль корсара',
    effect: 'Команда б’ється на абордажі на {boarding} сильніше і влучає на {deckAim} частіше',
    tale: 'Колісцевий замок, руків’я з моржевого ікла і вісім зарубок. За капітаном із таким пістолем ідуть без вагань.',
    powers: { boarding: 0.1, deckAim: 0.05 },
  },
  compass: {
    name: 'Ручний компас',
    effect: 'Корабель іде на {speed} швидше',
    tale: 'Стрілка в кістяній скриньці не здригнеться навіть у хитавицю. З ним стерновий не робить зайвих галсів.',
    powers: { speed: 0.04 },
  },
  lens: {
    name: 'Шліфована лінза',
    effect: 'Марсовий бачить на {sight} далі',
    tale: 'Скло без жодної бульбашки в латунній оправі. Склодуви клянуться, що такого вже не вміють робити.',
    powers: { sight: 0.2 },
  },
  astrolabe: {
    name: 'Морська астролябія',
    effect: 'У відкритому океані корабель іде на {oceanSpeed} швидше',
    tale: 'Важкий бронзовий диск із вирізами, щоб не хитався на вітрі. Хтось пройшов із ним пів світу.',
    powers: { oceanSpeed: 0.06 },
  },
  whistle: {
    name: 'Срібна боцманська дудка',
    effect: 'Матросам платиш на {wages} менше',
    tale: 'Її голос чути крізь будь-який вітер. Під неї команда працює охоче й рідше бурчить про платню.',
    powers: { wages: 0.06 },
  },
  ring: {
    name: 'Перстень-печатка',
    effect: 'Купуєш на {haggle} дешевше, а продаєш на {deal} дорожче',
    tale: 'Печатка торгового дому, якого вже нема. Старі купці впізнають її і торгуються чесніше.',
    powers: { haggle: 0.01, deal: 0.01 },
  },
  bezoar: {
    name: 'Безоаровий камінь',
    effect: 'Від хвороб злягає на {sickness} менше матросів',
    tale: 'Камінь у золотій сітці, який занурюють у вино. Лікарі сперечаються, чи діє, а матроси просто вірять.',
    powers: { sickness: 0.2 },
  },
  icon: {
    name: 'Образок святого Миколая',
    effect: 'Шторм шкодить корпусу на {storm} менше',
    tale: 'Срібний оклад потемнів від солі. Покровитель моряків пережив не одну щоглу.',
    powers: { storm: 0.15 },
  },
  quadrant: {
    name: 'Квадрант гармаша',
    effect: 'Залпи гармат на {gunnery} сильніші',
    tale: 'Латунний кутник із виском: вклади в дуло, і побачиш, куди ляже ядро.',
    powers: { gunnery: 0.06 },
  },
  mallet: {
    name: 'Молоток корабела',
    effect:
      'Ремонт на верфі на {yardRepair} дешевший, а в бою тесля лагодить на {battleRepair} більше',
    tale: 'Самшитова голівка і клеймо майстра з Арсеналу. Дошка під ним лягає щільно з першого удару.',
    powers: { yardRepair: 0.1, battleRepair: 0.15 },
  },
} as const satisfies Record<RelicId, Relic>
