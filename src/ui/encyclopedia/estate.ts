import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import {
  HOUSE_PAYBACK_DAYS,
  HOUSE_PRICES,
  MANOR_PRICE,
  MAX_HOUSES_PER_PORT,
} from '../../data/realEstate.ts'
import {
  STEWARD_ADVANCE_DAYS,
  STEWARD_COMMISSION,
  STEWARD_DAILY_LIMIT,
  STEWARD_SELL_LIMIT,
  STEWARD_SKILLS,
  STEWARDS,
} from '../../data/stewards.ts'
import {
  WAREHOUSE_LEVELS,
  WAREHOUSE_UPKEEP_PER_LEVEL,
  WORKSHOP_IDS,
  WORKSHOP_LEVELS,
  WORKSHOPS,
  rebuildPrice,
  workshopAtLevel,
  type Workshop,
  type WorkshopId,
} from '../../data/workshops.ts'
import { PORTERAGE_SHARE } from '../../engine/depot.ts'
import { FRIENDLY_FROM } from '../../engine/reputation.ts'
import { formatAmount, formatDays, formatRatio } from '../format.ts'
import { withDetails } from './details.ts'
import type { Article, Draft } from './types.ts'
import { share } from './words.ts'

const WORKSHOP_STORIES = {
  distillery: {
    about:
      'Майстерня в Гданську, яка переганяє дешеве зерно на бренді. Перше виробництво, яке варто купити на Балтиці.',
    history:
      'У Гданську гнали горілку ще в XVI столітті. 1598 року нідерландець Амброзіус Вермеллен відкрив тут виробництво лікерів, з якого виросла славетна «Золота вода» з пластівцями золота.',
  },
  sugarMill: {
    about:
      'Майстерня на Мадейрі, яка робить із місцевого цукру ром. Сировина поруч, тож возити майже нічого не треба.',
    history:
      'Цукрові млини Мадейри працювали від водяного колеса або волів. Саме звідси португальці перенесли цукрове виробництво до Бразилії.',
  },
  potashWorks: {
    about:
      'Майстерня в Гданську, яка виварює поташ із деревного попелу. Дерево тут найдешевше, а покупці чекають на Заході.',
    history:
      'Попіл заливали водою, а луг виварювали в чавунних котлах. Насправді поташ палили в лісах, а Гданськ його збирав і вивозив, головно до Нідерландів та Англії.',
  },
  brewery: {
    about:
      'Майстерня в Любеку. Зерна бере мало, а пива дає багато, тож потрібен місткий трюм.',
    history:
      'У XVI столітті Любек варив пиво в таких самих масштабах, як голландські міста, що його вивозили. Ганзейські купці везли його до Скандинавії.',
  },
  fishRacks: {
    about:
      'Сушарня в Бергені, яка робить із дешевої риби дорогий стокфіш. Риба псується, стокфіш ні.',
    history:
      'Тріску сушили на жердинах на північних островах, без солі, самим вітром і морозом. До Бергена її звозили, а ганзейська контора купувала її за зерно й пиво.',
  },
  bakery: {
    about:
      'Пекарня в Лісабоні, яка пече сухарі для флоту. Зерно сюди треба привозити, а сухарів чекають острови, Ельміна й Гавана.',
    history:
      'Королівські печі у Вале-де-Зебру під Лісабоном пекли сухарі для флоту. Там стояло 27 печей і млин на 8 жорен. Належали вони короні, а не купцям.',
  },
  bodega: {
    about:
      'Винний льох у Севільї, де місцеве вино стає хересом. Сировина поруч, а покупців багато: від Лондона до Веракруса.',
    history:
      'Вино для хересу росло довкола Херес-де-ла-Фронтера. Близько 1600 року його ще не кріпили спиртом, це почали робити пізніше.',
  },
  sugarRefinery: {
    about:
      'Майстерня в Амстердамі, яка очищує цукор-сирець на білі голови рафінаду. Сирець везуть із Мадейри та Бразилії.',
    history:
      'Цукор уваривали з вапном і яєчним білком, а потім заливали в глиняні форми. Близько 1600 року в Амстердамі працювало, ймовірно, три рафінадні, а за сто років їх було вже близько ста.',
  },
  dyeWorks: {
    about:
      'Майстерня в Лондоні, яка фарбує біле сукно в синє. Індиго йде мало: 40 од. вистачає на 100 днів.',
    history:
      'Англійське сукно вивозили білим, а фарбували його в Нідерландах. 1614 року купець Вільям Кокейн домігся заборони на вивіз білого, та голландці відмовилися купувати фарбоване, і задум провалився.',
  },
  tapestryWorks: {
    about:
      'Майстерня в Антверпені, яка тче дорогі гобелени. За день їх виходить мало, зате кожен коштує багато.',
    history:
      'З 1550-х в Антверпені діяв окремий ринок гобеленів, звідки їх вантажили просто на кораблі. Ткали їх переважно в Ауденарде та сусідніх містах.',
  },
  soapWorks: {
    about:
      'Майстерня в Марселі, яка варить тверде мило з оливкової олії та соди. Олію купиш на місці, а соду вези з Александрії.',
    history:
      'Миловара в Марселі згадано близько 1370 року. На 1600 рік мила ледь вистачало самому місту, а справжній розквіт почався пізніше: 1660-го тут працювало сім миловарень.',
  },
  glassWorks: {
    about:
      'Склоробня на острові Мурано біля Венеції. Бере соду з Александрії й дерево для печей, а її скло чекають від Лондона до Макао.',
    history:
      '1581 року на Мурано було щонайменше 28 печей. Соду для скла везли з Єгипту та Сирії, а лісову золу майстрам забороняли.',
  },
  carpetWorks: {
    about:
      'Майстерня в Стамбулі, яка тче килими для Європи. Сукно вези із заходу, а індиго йде зовсім мало.',
    history:
      'Придворний стиль килимів з’явився в Стамбулі й поширився до Каїра та Ушака. Ушацькі килими охоче купувала Європа.',
  },
  velvetWorks: {
    about:
      'Найдорожча майстерня в грі. Тче в Генуї оксамит із шовку, і 1 од. шовку вистачає на 5 од. тканини. За день виходить 2 або 3 од.',
    history:
      'Чорний оксамит був головною тканиною Генуї в XVI столітті. У 1566–1575 роках до шовкового цеху вступили 339 нових членів.',
  },
  chintzWorks: {
    about:
      'Майстерня в Сураті, яка набиває на ситець візерунки. Сировину купиш тут-таки, а продаси від Мокки до Амбона і в Європі.',
    history:
      'Гуджарат здавна фарбував і набивав бавовну на продаж за море. Його тканини були в ціні й на Островах прянощів, де ними платили за гвоздику й мускат.',
  },
  arrackStill: {
    about:
      'Гуральня в Бантамі, яка жене з цукру міцний арак. Його п’ють у всіх великих портах Сходу.',
    history:
      '1604 року сусідом англійської факторії в Бантамі був китайський шинкар, що гнав арак. Гнали його з рису, а мелясу почали додавати на початку 1600-х.',
  },
  lacquerWorks: {
    about:
      'Майстерня в Нагасакі, яка робить чорні лакові скрині зі срібним візерунком. Їх чекають у Макао, Гоа, Лісабоні та Севільї.',
    history:
      'Скрині «намбан» робили на замовлення португальців та іспанців і прикрашали золотим пилом і перламутром. Майстри жили переважно в Кіото, а за море скрині йшли через Нагасакі.',
  },
} as const satisfies Record<WorkshopId, { about: string; history: string }>

const workshopArticle = (id: WorkshopId): Draft => {
  const workshop: Workshop = WORKSHOPS[id]
  return {
    id,
    name: workshop.name,
    note: PORTS[workshop.portId].name,
    group: 'Майстерні',
    picture: { kind: 'workshop', workshopId: id },
    about: WORKSHOP_STORIES[id].about,
    stats: [
      { icon: 'coin', label: 'Ціна, дук.', value: formatAmount(workshop.price) },
      { icon: 'cask', label: 'За день', value: `до ${formatRatio(workshop.outputPerDay)} од.` },
      {
        icon: 'scales',
        label: 'Сировини на 1 од.',
        value: workshop.inputs.map((input) => formatRatio(input.perOutput)).join(' + '),
      },
    ],
    links: [
      {
        label: 'Бере',
        links: workshop.inputs.map(({ goodId }) => ({
          name: GOODS[goodId].name,
          to: { chapter: 'goods', article: goodId },
        })),
      },
      {
        label: 'Робить',
        links: [
          { name: GOODS[workshop.output].name, to: { chapter: 'goods', article: workshop.output } },
        ],
      },
      {
        label: 'Де стоїть',
        links: [
          { name: PORTS[workshop.portId].name, to: { chapter: 'ports', article: workshop.portId } },
        ],
      },
    ],
    tips: [
      ...(workshop.captainLevel === undefined
        ? []
        : [
            {
              icon: 'scroll' as const,
              title: 'Не для новачка',
              text: `Потрібні рівень капітана ${workshop.captainLevel} і дружба з країною (репутація ${FRIENDLY_FROM}).`,
            },
          ]),
      {
        icon: 'chest',
        title: 'Склад у подарунок',
        text: 'Разом із першою майстернею отримуєш склад у цьому порту.',
      },
      {
        icon: 'cask',
        title: 'Поклади сировину',
        text: 'Майстерня бере її зі складу й туди ж складає готове.',
      },
      {
        icon: 'sail',
        title: 'Працює без тебе',
        text: 'Поки ти в морі, виробництво не зупиняється, доки є сировина й місце.',
      },
    ],
    list: {
      title: 'Рівні майстерні',
      items: WORKSHOP_LEVELS.map((level, index) => ({
        name: `Рівень ${index + 1}`,
        text:
          index === 0
            ? `${formatRatio(workshop.outputPerDay)} од. на день`
            : `${formatRatio(workshopAtLevel(id, index + 1).outputPerDay)} од. на день${
                level.inputFactor < 1 ? `, сировини на ${share(1 - level.inputFactor)} менше` : ''
              } · ${formatAmount(rebuildPrice(id, index + 1))} дук., будують ${formatDays(level.buildDays)}`,
      })),
    },
    details: [
      {
        label: 'Одна на гравця',
        text: 'Купити можна лише в цьому порту і лише одну. Ворожа країна майстерню не продасть.',
      },
      {
        label: 'Собівартість',
        text: 'Готовий товар коштує тобі стільки, скільки коштувала сировина, тож прибуток від продажу справжній.',
      },
      {
        label: 'Під час перебудови',
        text: 'Майстерня працює далі на старому рівні, доки будівничі не закінчать.',
      },
      { label: 'Навичка', text: '«Майстер цеху» додає вироблення з тієї самої сировини.' },
      { label: 'Управитель', text: 'Може сам докуповувати сировину й продавати готове.' },
    ],
    history: WORKSHOP_STORIES[id].history,
  }
}

const housePrices = Object.values(HOUSE_PRICES)

const DRAFTS: readonly Draft[] = [
  {
    id: 'warehouse',
    name: 'Склад',
    note: 'місце для товару в порту',
    group: 'Зберігання',
    picture: { kind: 'art', art: 'hold' },
    about:
      'Твоя комора в порту. Купуй дешево, залишай товар на березі й продавай, коли ціна виросте.',
    stats: [
      { icon: 'coin', label: 'Ціна, дук.', value: formatAmount(WAREHOUSE_LEVELS[0].price) },
      { icon: 'cask', label: 'Вміщує, од.', value: formatAmount(WAREHOUSE_LEVELS[0].capacity) },
      {
        icon: 'hourglass',
        label: 'На день, дук.',
        value: `${WAREHOUSE_UPKEEP_PER_LEVEL} за рівень`,
      },
    ],
    tips: [
      {
        icon: 'anchor',
        title: 'У кожному порту',
        text: 'Склад можна купити будь-де, де ти стоїш.',
      },
      {
        icon: 'scales',
        title: 'Просто з ринку',
        text: `Вантажники носять товар між ринком і складом за ${share(PORTERAGE_SHARE)} угоди, повз трюм.`,
      },
      {
        icon: 'chest',
        title: 'Основа господарства',
        text: 'Без складу не працюватиме ні майстерня, ні земля.',
      },
    ],
    list: {
      title: 'Рівні складу',
      items: WAREHOUSE_LEVELS.map((level, index) => ({
        name: `Рівень ${index + 1}`,
        text: `${formatAmount(level.capacity)} од. · ${formatAmount(level.price)} дук.`,
      })),
    },
    history:
      'Купці Ганзи ставили комори просто на набережній: унизу вантаж, нагорі контора й житло. Такі будинки досі стоять у Любеку, Бергені та Гданську.',
  },
  ...WORKSHOP_IDS.map(workshopArticle),
  {
    id: 'house',
    name: 'Будинок під оренду',
    note: 'спокійний дохід щодня',
    group: 'Нерухомість',
    picture: { kind: 'art', art: 'village' },
    about: 'Купуєш один раз, і мешканці платять щодня. Дохід повільний, зате без жодного ризику.',
    stats: [
      {
        icon: 'coin',
        label: 'Ціна, дук.',
        value: `${formatAmount(Math.min(...housePrices))}–${formatAmount(Math.max(...housePrices))}`,
      },
      { icon: 'hourglass', label: 'Окупність', value: `≈ ${formatDays(HOUSE_PAYBACK_DAYS)}` },
      { icon: 'chest', label: 'На місто', value: `до ${MAX_HOUSES_PER_PORT}` },
    ],
    tips: [
      {
        icon: 'chest',
        title: 'Забери оренду',
        text: 'Гроші чекають у місті, доки ти не зайдеш у порт або не наймеш управителя.',
      },
      { icon: 'star', title: 'Місто росте', text: 'У більшому місті оренда вища.' },
      {
        icon: 'warning',
        title: 'Не для ворогів',
        text: 'Країна, яка тобі не довіряє, будинку не продасть.',
      },
    ],
  },
  {
    id: 'manor',
    name: 'Земля',
    note: 'сировина щодня',
    group: 'Нерухомість',
    picture: { kind: 'art', art: 'town' },
    about:
      'Виноградник, плантація чи рибальська артіль біля міста. Щодня надсилає свій товар на твій склад.',
    stats: [
      { icon: 'coin', label: 'Ціна, дук.', value: formatAmount(MANOR_PRICE) },
      { icon: 'chest', label: 'На порт', value: '1' },
      { icon: 'star', label: 'Репутація від', value: `+${FRIENDLY_FROM}` },
    ],
    tips: [
      {
        icon: 'star',
        title: 'Лише для друзів',
        text: 'Землю продають тому, кого в країні вважають другом.',
      },
      {
        icon: 'chest',
        title: 'Потрібен склад',
        text: 'Урожай везуть туди. Якщо місця немає, він пропадає.',
      },
      {
        icon: 'cask',
        title: 'Свій товар',
        text: 'Що дає земля, видно на сторінці порту. Дешевого товару більше, дорогого менше.',
      },
    ],
    history:
      'Багаті купці вкладали прибутки в землю: вона не тонула й давала становище. Генуезці купували маєтки в Андалусії, а патриції Гданська під містом.',
  },
  {
    id: 'steward',
    name: 'Управитель',
    note: 'веде справи без тебе',
    group: 'Люди',
    picture: { kind: 'art', art: 'errands' },
    about: 'Наймана людина, що купує, продає та збирає оренду в одному місті, поки ти в морі.',
    stats: [
      {
        icon: 'coin',
        label: 'Платня на день',
        value: `${STEWARDS[1].wage}–${STEWARDS[3].wage}`,
      },
      { icon: 'scales', label: 'Частка з продажу', value: share(STEWARD_COMMISSION) },
      { icon: 'hourglass', label: 'Аванс', value: formatDays(STEWARD_ADVANCE_DAYS) },
    ],
    tips: [
      {
        icon: 'sailor',
        title: 'Шукай у таверні',
        text: 'Він сидить за столом у кутку «Наймання», але не щодня. Умови обговорите в розмові.',
      },
      { icon: 'chest', title: 'Дай йому справу', text: 'У місті має бути твій склад або будинок.' },
      {
        icon: 'scroll',
        title: 'Залиш накази',
        text: `Що купувати й продавати та за якою ціною. На день до ${STEWARD_DAILY_LIMIT} од. купити і від ${STEWARD_SELL_LIMIT} од. продати.`,
      },
      { icon: 'warning', title: 'Плати вчасно', text: 'Без платні він піде.' },
    ],
    list: {
      title: 'Кого можна найняти',
      items: STEWARD_SKILLS.map((skill) => {
        const { title, wage, skim } = STEWARDS[skill]
        return {
          name: title,
          text: `${wage} дук. на день · ${skim > 0 ? `краде ${share(skim)} з угод` : 'чесний'}`,
        }
      }),
    },
  },
]

export const ESTATE_ARTICLES: readonly Article[] = DRAFTS.map(withDetails)
