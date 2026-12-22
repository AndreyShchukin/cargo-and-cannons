import type { PortId } from '../../data/ports.ts'
import { PORTS, PORT_IDS, isPortOpen } from '../../data/ports.ts'
import {
  CANNON_PRICE,
  FULL_REPAIR_SHARE,
  ORDER_DEPOSIT_SHARE,
  ROLE_NAME,
  SHIP_TYPE_IDS,
  SHIP_TYPES,
  SHIPYARD_TYPES,
  TRADE_IN_SHARE,
  type ShipType,
  type ShipTypeId,
} from '../../data/ships.ts'
import { SAILOR_WAGE } from '../../data/crew.ts'
import {
  barrelCapacity,
  chargeCapacity,
  medicineCapacity,
  storeDaysOf,
} from '../../data/supplies.ts'
import { COASTAL_SHIP_OCEAN_STORMS } from '../../data/events.ts'
import { buildDays, dailyUpkeep } from '../../engine/shipyard.ts'
import { needsPatent, titleFor } from '../../engine/titles.ts'
import { formatAmount, formatDays, formatPrice } from '../format.ts'
import { SHIP_HISTORIES } from '../shipHistories.ts'
import type { Article, Tip } from './types.ts'
import { share } from './words.ts'

/** What each ship is good for, in a sentence. */
const SHIP_USES = {
  hoy: 'Твій перший корабель. Тісний, зате дешевий: саме те, щоб навчитися торгувати біля берегів Європи.',
  caravel: 'Швидка й невибаглива. Гарний другий корабель, який уже не боїться океану.',
  dhow: 'Дешевий океанський торговець східних морів. Мало гармат, тож тримайся подалі від піратів.',
  flyboat: 'Удвічі місткіший за хой, з маленькою командою. Працює на коротких рейсах Північчю.',
  pinnace:
    'Швидкий корабель із добрими гарматами. Трюм малий, тому краще возити дороге або супроводжувати.',
  fluyt: 'Найдешевший великий трюм у грі й маленька команда. Робоча конячка торговця.',
  galizabra: 'Швидка й озброєна. Для срібла, шовку та інших товарів, на які полюють.',
  ghurab: 'Міцний торговець Індійського океану, який уміє за себе постояти.',
  junk: 'Місткий корабель китайських морів із міцним корпусом.',
  shuinsen: 'Японський купець із міцним корпусом: добрий трюм, гармати й достойна швидкість.',
  xebec: 'Найшвидша в грі. Наздоганяє й тікає, але потребує великої команди й тримається берегів.',
  hulk: 'Величезний трюм для дешевих товарів: зерна, лісу, солі. Дуже повільний.',
  frigate: 'Мисливець: швидкий, із двома дюжинами гармат. Для бою, а не для вантажу.',
  nava: 'Великий середземноморський вантажник. Відкриває шлях до великих контрактів.',
  galleon: 'Великий трюм і великі гармати в одному корпусі. Дорогий, і команда чимала.',
  carrack: 'Найбільший трюм у грі. Для великих контрактів і далеких рейсів, де важить кожна тонна.',
  galleass: 'Плавуча фортеця: найбільше гармат і найміцніший корпус. У відкритий океан не для неї.',
} as const satisfies Record<ShipTypeId, string>

const yardsBuilding = (type: ShipTypeId): PortId[] =>
  PORT_IDS.filter(
    (portId) =>
      isPortOpen(portId) && (SHIPYARD_TYPES[portId] as readonly ShipTypeId[]).includes(type),
  )

const watersTip = ({ oceanGoing }: ShipType): Tip =>
  oceanGoing
    ? {
        icon: 'sail',
        title: 'Океанський',
        text: 'Витримує далекі переходи й бере провізії на місяці.',
      }
    : {
        icon: 'warning',
        title: 'Прибережний',
        text: `Далеко в океані шторми б’ють його у ${formatPrice(COASTAL_SHIP_OCEAN_STORMS)} раза частіше.`,
      }

const rankTip = (type: ShipTypeId): Tip => {
  const { name, level } = titleFor(type)
  if (level === 1)
    return { icon: 'star', title: 'Без звання', text: 'Продадуть будь-якому капітанові.' }
  const patent = needsPatent(type) ? ' Ще потрібна дружба з країною, де його будують.' : ''
  return {
    icon: 'star',
    title: `Звання «${name}»`,
    text: `Верф продасть його з ${level} рівня.${patent}`,
  }
}

const shipArticle = (id: ShipTypeId): Article => {
  const ship: ShipType = SHIP_TYPES[id]
  const history = SHIP_HISTORIES[id]
  return {
    id,
    name: ship.name,
    note: `${ROLE_NAME[ship.role]} · трюм ${ship.hold}`,
    picture: { kind: 'ship', type: id },
    about: SHIP_USES[id],
    stats: [
      { icon: 'cask', label: 'Трюм', value: formatAmount(ship.hold) },
      { icon: 'sail', label: 'Миль на день', value: formatAmount(ship.speed) },
      { icon: 'hull', label: 'Корпус', value: formatAmount(ship.hull) },
      { icon: 'cannon', label: 'Гармати', value: `до ${formatAmount(ship.gunPorts)}` },
      { icon: 'sailor', label: 'Команда', value: `${ship.crew.min}–${ship.crew.max}` },
      { icon: 'coin', label: 'Ціна, дук.', value: formatAmount(ship.price) },
    ],
    links: [
      {
        label: 'Де будують',
        links: yardsBuilding(id).map((portId) => ({
          name: PORTS[portId].name,
          to: { chapter: 'ports', article: portId },
        })),
      },
    ],
    tips: [
      watersTip(ship),
      rankTip(id),
      {
        icon: 'coin',
        title: 'Утримання',
        text: `Близько ${formatAmount(dailyUpkeep(id))} дук. на день, окрім платні команді.`,
      },
    ],
    details: [
      { label: 'Родом із', text: `${ship.origin}. Призначення: ${ROLE_NAME[ship.role]}.` },
      {
        label: 'На замовлення',
        text: `Будують ${formatDays(buildDays(id))}. Завдаток ${share(ORDER_DEPOSIT_SHARE)}, решта, коли забираєш.`,
      },
      {
        label: 'Старий у залік',
        text: `Верф візьме твій корабель за ${share(TRADE_IN_SHARE)} ціни, менше, якщо корпус пошкоджений. За цілий такий дадуть ${formatAmount(ship.price * TRADE_IN_SHARE)} дук.`,
      },
      {
        label: 'Повний ремонт',
        text: `Від розбитого корпусу до нового: ${formatAmount(ship.price * FULL_REPAIR_SHARE)} дук.`,
      },
      {
        label: 'Повне озброєння',
        text: `Гармати купують окремо, трюму вони не займають: ${ship.gunPorts} шт. за ${formatAmount(ship.gunPorts * CANNON_PRICE)} дук.`,
      },
      {
        label: 'Платня команді',
        text: `${ship.crew.min * SAILOR_WAGE}–${ship.crew.max * SAILOR_WAGE} дук. на день: від найменшої команди до повної.`,
      },
      {
        label: 'Комора',
        text: `${formatAmount(barrelCapacity(id))} бочок їжі (${formatDays(storeDaysOf(id))} для повної команди), скриньок ліків до ${medicineCapacity(id)}, зарядів до ${formatAmount(chargeCapacity(id))}.`,
      },
    ],
    ...(history && { history }),
  }
}

export const SHIP_ARTICLES: readonly Article[] = [...SHIP_TYPE_IDS]
  .sort((a, b) => SHIP_TYPES[a].price - SHIP_TYPES[b].price)
  .map(shipArticle)
