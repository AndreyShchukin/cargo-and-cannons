import { ACHIEVEMENT_IDS, FED_DAYS, isHidden } from '../../data/achievements.ts'
import { FIRST_WIN_XP } from '../../data/tavernGames.ts'
import * as bank from '../../data/bank.ts'
import * as battle from '../../data/battle.ts'
import * as convoys from '../../data/convoys.ts'
import * as crew from '../../data/crew.ts'
import * as deck from '../../data/deckBattle.ts'
import * as events from '../../data/events.ts'
import * as stormGame from '../../data/stormGame.ts'
import * as endings from '../../data/endings.ts'
import * as bellNight from '../../data/bellNight.ts'
import * as freeCity from '../../data/freeCity.ts'
import * as freePort from '../../data/freePort.ts'
import * as island from '../../data/island.ts'
import * as quarter from '../../data/oldQuarter.ts'
import * as regatta from '../../data/regatta.ts'
import { regattaClient } from '../../net/regattaClient.ts'
import * as raiders from '../../data/raiders.ts'
import * as saldana from '../../data/saldana.ts'
import { CROWN_SHORT } from '../island/crownText.ts'
import { goodAmount } from '../island/islandText.ts'
import { TRAIL_NAME } from '../island/saldanaText.ts'
import * as secrecy from '../../data/secrecy.ts'
import { LOW_BREAD_DAYS } from '../../state/islandTask.ts'
import * as town from '../../data/town.ts'
import * as village from '../../data/village.ts'
import { LICENCE_PRICE_PER_POINT } from '../../data/licences.ts'
import * as live from '../../data/liveBattle.ts'
import { OLD_HOY_FOOD_DAYS, OLD_HOY_HULL, STANDING_AFTER_PRISON } from '../../data/prison.ts'
import * as prizes from '../../data/prizes.ts'
import { BIG_MARKETS, OPEN_PORT_IDS, PORTS, TARGET_STOCK_FACTOR } from '../../data/ports.ts'
import { FAR_PRICE } from '../../data/regions.ts'
import { MAX_HOUSES_PER_PORT } from '../../data/realEstate.ts'
import { CANNON_BUYBACK_SHARE, CANNON_PRICE, FULL_REPAIR_SHARE } from '../../data/ships.ts'
import { STEWARD_BANK_FEE, STEWARD_HEAP_DAYS } from '../../data/stewards.ts'
import * as galleon from '../../data/galleon.ts'
import * as kraken from '../../data/kraken.ts'
import * as dutchman from '../../data/dutchman.ts'
import * as whale from '../../data/whale.ts'
import { RELIC_IDS } from '../../data/relics.ts'
import { relicPrice } from '../../engine/relics.ts'
import * as supplies from '../../data/supplies.ts'
import { NEW_PORT_XP, ROW_POINTS } from '../../data/skills.ts'
import { WAREHOUSE_UPKEEP_PER_LEVEL } from '../../data/workshops.ts'
import * as treasure from '../../data/treasure.ts'
import * as wrecks from '../../data/wrecks.ts'
import { PORTERAGE_SHARE } from '../../engine/depot.ts'
import * as errands from '../../engine/errands.ts'
import {
  MAX_DAILY_RECOVERY,
  MAX_PRICE_FACTOR,
  MIN_DAILY_RECOVERY,
  MIN_PRICE_FACTOR,
} from '../../engine/market.ts'
import { MATE_LEVELS } from '../../engine/npcCaptains.ts'
import * as passengers from '../../engine/passengers.ts'
import * as towns from '../../engine/towns.ts'
import { formatAmount, formatDays, formatPrice, formatRatio } from '../format.ts'
import type { Article, Detail, Draft } from './types.ts'
import { share, shareRange } from './words.ts'

const SEAT_TEXT = `Штурман або купець шукає корабель у ${share(crew.OFFICER_CHANCE)} таверн. Наступного дня там може бути інший.`
const MATE_SEAT_TEXT = `Кок, лікар або офіцер шукає корабель у ${share(crew.SHIPS_MATE_CHANCE)} таверн. Наступного дня там може бути інший.`

const HIRE_TEXT =
  'У таверні відкрий «Наймання» й обери людину за столом. У розмові видно користь, платню й завдаток, можна розпитати. Завдаток платиш, коли вдарите по руках.'

const HELPER_TEXT = `${HIRE_TEXT} Звільнити можна в порту, у вікні «Володіння».`

/** What every spare relic fetches in every open port. */
const RELIC_PRICES = RELIC_IDS.flatMap((id) => OPEN_PORT_IDS.map((portId) => relicPrice(id, portId)))

const range = ({ min, max }: { min: number; max: number }): string =>
  `${formatAmount(min)}–${formatAmount(max)}`

const steps = (factors: readonly { days: number; factor: number }[]): string =>
  factors.map(({ days, factor }) => `${days} днів ×${formatPrice(factor)}`).join(', ')

/**
 * The full small print of the articles written by hand: every rule and figure
 * the short tips leave out. Keyed by the article's id, which is unique across them.
 */
export const DETAILS: Readonly<Record<string, readonly Detail[]>> = {
  // Holdings
  warehouse: [
    {
      label: 'Огляд із карти',
      text: 'На карті торкнись «Володіння» і побачиш своє господарство в кожному порту. Торкнись складу, майстерні, будинків, землі чи управителя, щоб дізнатися, як там справи. Знак оклику означає, що майстерня стоїть або склад повний, а монета, що в міській касі чекає оренда.',
    },
    {
      label: 'Двір у порту',
      text: 'Місце «Господарство» в порту показує все одразу: майстерні, склад, будинки, землю й стіл управителя. Клацни, щоб підійти. Дошка «на продаж» стоїть біля того, що можна купити, а прапор майорить над твоєю майстернею. Що повніший склад, то більше товару перед його брамою.',
    },
    {
      label: 'Утримання',
      text: `${WAREHOUSE_UPKEEP_PER_LEVEL} дукат на день за кожен рівень. Якщо грошей немає, склад усе одно лишається твоїм.`,
    },
    { label: 'Місткість', text: 'Усі товари рахуються однаково: одна одиниця займає одне місце.' },
    {
      label: 'Вантажники',
      text: `${share(PORTERAGE_SHARE)} суми, але не менше 1 дуката. Перекласти товар між власним трюмом і складом можна безкоштовно.`,
    },
    {
      label: 'Перенести товар',
      text: 'Склад і твій трюм стоять поруч. Торкни купу, і носії перенесуть одну штуку, ящик, віз або все. Можна й перетягти товар на інший бік або вписати точну кількість.',
    },
    { label: 'Навичка', text: '«Комірник» збільшує місткість усіх складів.' },
  ],
  house: [
    {
      label: 'Ліміт',
      text: `Не більше ${MAX_HOUSES_PER_PORT} будинків в одному місті, але міст може бути скільки завгодно.`,
    },
    {
      label: 'Скільки платять',
      text: 'Щодня одна двохсота частина ціни будинку, помножена на розмір міста.',
    },
    { label: 'Навичка', text: '«Домовласник» підвищує оренду.' },
  ],
  manor: [
    {
      label: 'Скільки дає',
      text: 'Щодня товару приблизно на 150 дукатів за звичайними цінами: наприклад, 15 од. зерна або 1 од. тонких прянощів.',
    },
    { label: 'Без витрат', text: 'Платити за утримання землі не треба, сплачуєш лише за склад.' },
    { label: 'Управитель', text: 'Може сам продавати врожай, доки ти в морі.' },
  ],
  steward: [
    {
      label: 'Перші накази',
      text: 'Новий управитель одразу годує майстерні сировиною і продає те, що вони та земля дають. Накази можна змінити.',
    },
    {
      label: 'Більше обмеження',
      text: 'Він завжди встигає продати те, що твої майстерні й земля роблять за день, навіть понад звичайний ліміт.',
    },
    {
      label: 'Не забиває склад',
      text: `Коли на складі лежить непродане за ${formatDays(STEWARD_HEAP_DAYS)} роботи майстерні, він перестає купувати сировину, доки товар не розійдеться.`,
    },
    {
      label: 'Гроші в банк',
      text: `Може пересилати виторг на твій рахунок. Банк бере ${share(STEWARD_BANK_FEE)} за вексель.`,
    },
    { label: 'Навичка', text: '«Добрий господар» зменшує частку з продажів до 22%, 19% і 15%.' },
  ],
  // Captain and crew
  captain: [
    {
      label: 'Очки навичок',
      text: 'Одне за кожен рівень після першого. Два останні звання дають ще по одному, а найважчі досягнення ще одне понад те.',
    },
    {
      label: 'Рівні дорожчають',
      text: 'Кожен наступний рівень потребує більше досвіду за попередній.',
    },
    {
      label: 'Новий порт',
      text: `${NEW_PORT_XP} досвіду лише за перший захід. «Картограф» збільшує цю нагороду.`,
    },
    {
      label: 'Гра в таверні',
      text: `${FIRST_WIN_XP} досвіду за першу перемогу в кожній грі.`,
    },
    { label: 'Збиток', text: 'Невдала угода досвіду не дає, але й не забирає.' },
  ],
  achievements: [
    {
      label: 'П’ять ступенів',
      text: 'Мідь, бронза, срібло, золото й легенда. Мідні здобувають за перші години, на легендарні йдуть десятки годин.',
    },
    {
      label: 'Місце для вантажу',
      text: 'Для товарів потрібне вільне місце в трюмі, для гармат вільні гарматні порти. Діжки з провізією беруть завжди: зайві стоять на палубі.',
    },
    {
      label: 'Прибуток',
      text: 'Рахуються угоди самого капітана, збитки не віднімаються. Торгівля найманих капітанів та управителів сюди не входить.',
    },
    {
      label: 'Що здобуто, те твоє',
      text: 'Досягнення лишається, навіть якщо гроші витрачено, а корабель продано. У новій грі все починається спочатку.',
    },
    {
      label: 'Старі збереження',
      text: 'Порти, кораблі, майно, реліквії, дошки з таверн і острів зараховуються одразу. Прибуток, милі, перемоги, доручення й пасажири рахуються від появи досягнень у грі.',
    },
    {
      label: 'Приховані',
      text: `Їх ${ACHIEVEMENT_IDS.filter(isHidden).length}. У вікні вони позначені «???»: умову й нагороду видно лише після здобуття.`,
    },
    {
      label: 'Перемога в бою',
      text: 'Це коли ворога потоплено або захоплено. Корабель, що втік, не рахується. Замість відомого пірата, якого вже хтось здолав, зарахується його наступник на тому самому кораблі.',
    },
    {
      label: 'Дружба країн',
      text: 'Дружбу семи країн можна здобувати по черзі, а дванадцяти треба мати водночас.',
    },
    {
      label: 'Сита зима',
      text: `Якщо перша зима на острові вийшла голодна, зарахуються ${FED_DAYS} днів поспіль, коли людям вистачає хліба.`,
    },
  ],
  'branch-merchant': [
    {
      label: 'Ряди навичок',
      text: `Відкриваються після ${ROW_POINTS.slice(1).join(', ')} очок у цій гілці.`,
    },
  ],
  'branch-sailor': [
    {
      label: 'Ряди навичок',
      text: `Відкриваються після ${ROW_POINTS.slice(1).join(', ')} очок у цій гілці.`,
    },
  ],
  'branch-warrior': [
    {
      label: 'Ряди навичок',
      text: `Відкриваються після ${ROW_POINTS.slice(1).join(', ')} очок у цій гілці.`,
    },
  ],
  sailors: [
    {
      label: 'Як найняти',
      text: 'У таверні підійди до столів моряків і скажи боцманові, скільки людей береш. Гроші підуть, коли підтвердиш. Там само можна списати зайвих на берег, але завдатку вони не повернуть.',
    },
    {
      label: 'Команда на палубі',
      text: 'На карті торкнись «Команда» і побачиш палубу. Торкнись людини, і вона доповість: кок про провізію, штурман про шлях, офіцер про гармати, лікар про хворих, купець про чутки з ринків. Темна постать показує вільне місце, а скриня, скільки йде на платню.',
    },
    {
      label: 'Скільки охочих',
      text: 'Залежить від порту й дня: від кількох у малій фортеці до 45 в Амстердамі.',
    },
    {
      label: 'Дрейф',
      text: `Без мінімуму людей корабель робить лише ${crew.DRIFT_SPEED} миль на день у бік найближчої гавані.`,
    },
    {
      label: 'Несплата',
      text: `Щодня без платні в порту йде ${share(crew.DESERTION_SHARE)} матросів, але не менше одного, а також усі помічники.`,
    },
    {
      label: 'Якщо збанкрутував',
      text: `Коли в порту маєш менше ${crew.RESCUE_GOLD_BELOW} дукатів, найнеобхідніша команда наймається безплатно. З порожнім трюмом купці дадуть ще ${crew.RESCUE_STAKE} дукатів.`,
    },
  ],
  navigator: [
    { label: 'Як найняти', text: HELPER_TEXT },
    { label: 'Погоня', text: `Додає ${share(battle.FLEE_NAVIGATOR)} до шансу втекти.` },
    {
      label: 'Коли є в таверні',
      text: SEAT_TEXT,
    },
    { label: 'Один на борту', text: 'Більше одного штурмана корабель не бере.' },
    { label: 'У повній команді', text: `Швидкість +${share(crew.NAVIGATOR_SPEED_BONUS * crew.FULL_TEAM_FACTOR)}, шкода від шторму −${share(events.NAVIGATOR_STORM_CUT * crew.FULL_TEAM_FACTOR)}.` },
  ],
  merchant: [
    { label: 'Як найняти', text: HELPER_TEXT },
    {
      label: 'Коли є в таверні',
      text: SEAT_TEXT,
    },
    { label: 'Разом із навичками', text: 'Його знижка додається до «Торгівця» і «Перекупника».' },
    { label: 'У повній команді', text: `Купує на ${share(crew.MERCHANT_BUY_DISCOUNT * crew.FULL_TEAM_FACTOR)} дешевше й продає без втрат.` },
  ],
  cook: [
    { label: 'Як найняти', text: HELPER_TEXT },
    { label: 'Коли є в таверні', text: MATE_SEAT_TEXT },
    { label: 'Разом із навичками', text: 'Його економія множиться на навичку «Комірник на борту».' },
    { label: 'У повній команді', text: `Їжі йде на ${share(crew.COOK_SAVING * crew.FULL_TEAM_FACTOR)} менше.` },
  ],
  surgeon: [
    { label: 'Як найняти', text: HELPER_TEXT },
    { label: 'Коли є в таверні', text: MATE_SEAT_TEXT },
    {
      label: 'Одужання',
      text: `З ліками хворі лежать ${formatDays(supplies.SICK_DAYS_TREATED - crew.SURGEON_DAYS_CUT.treated)} замість ${supplies.SICK_DAYS_TREATED}, без ліків ${formatDays(supplies.SICK_DAYS_UNTREATED - crew.SURGEON_DAYS_CUT.untreated)} замість ${supplies.SICK_DAYS_UNTREATED}.`,
    },
    { label: 'Кого не рятує', text: 'На абордажі не повертає загін, що поліг увесь, і не лікує тих, хто тікає.' },
    { label: 'У повній команді', text: `Помирає на ${share(crew.SURGEON_DEATH_CUT * crew.FULL_TEAM_FACTOR)} менше хворих, а на абордажі лікує до ${share(crew.SURGEON_HEAL * crew.FULL_TEAM_FACTOR)} команди за раунд.` },
  ],
  lieutenant: [
    { label: 'Як найняти', text: HELPER_TEXT },
    { label: 'Коли є в таверні', text: MATE_SEAT_TEXT },
    { label: 'Разом із навичками', text: 'Його перезарядка й кермо множаться на навички бойової гілки.' },
    { label: 'У повній команді', text: `Перезарядка −${share(crew.LIEUTENANT_RELOAD_CUT * crew.FULL_TEAM_FACTOR)}, розкид −${share(crew.LIEUTENANT_SPREAD_CUT * crew.FULL_TEAM_FACTOR)}, поворот +${share(crew.LIEUTENANT_HELM_BONUS * crew.FULL_TEAM_FACTOR)}.` },
  ],
  'fleet-captain': [
    { label: 'Як найняти', text: `Спершу треба мати вільний корабель у цьому порту. ${HIRE_TEXT}` },
    {
      label: 'Платня',
      text: `${convoys.FLEET_CAPTAIN_PAY.base} дукатів на день і ще ${formatPrice(convoys.FLEET_CAPTAIN_PAY.perLevel)} за кожен рівень. Наперед бере ${convoys.CONVOY_ADVANCE_DAYS} днів.`,
    },
    {
      label: 'Швидкість',
      text: `Новачок видобуває з корабля ${share(convoys.FLEET_CAPTAIN_PACE.base)} ходу, досвідчений до ${share(convoys.FLEET_CAPTAIN_PACE.most)}.`,
    },
    {
      label: 'Крадіжки',
      text: `Спершу до рук липне ${share(convoys.FLEET_CAPTAIN_SKIM.base)} угод. З 21 рівня капітан чесний.`,
    },
    {
      label: 'Його команда',
      text: `На рівнях ${MATE_LEVELS.join(', ')} бере до себе купця, штурмана й офіцера, у порядку своєї вдачі. Їхня платня йде разом із його. Утрьох вони дають на ${crew.TEAM_BONUS}% більше.`,
    },
    {
      label: 'Кого зустрінеш',
      text: 'Що вищий твій рівень, то досвідченіші капітани проситимуться до тебе.',
    },
    {
      label: 'Без платні',
      text: `Через ${formatDays(convoys.CONVOY_UNPAID_DAYS)} без грошей забере людей і піде, а корабель залишить у порту.`,
    },
  ],
  // Trade
  prices: [
    {
      label: 'Межі ціни',
      text: `Від ${share(MIN_PRICE_FACTOR)} до ${share(MAX_PRICE_FACTOR)} звичайної, а для далеких товарів ще й націнка.`,
    },
    {
      label: 'Хто скільки тримає',
      text: `Де товар роблять, його втричі більше за звичайне (×${TARGET_STOCK_FACTOR.produces}). Де споживають, удвічі менше.`,
    },
    {
      label: 'Відновлення',
      text: `Щодня запас проходить ${shareRange({ min: MIN_DAILY_RECOVERY, max: MAX_DAILY_RECOVERY })} шляху до звичайного рівня.`,
    },
    {
      label: 'Націнка за відстань',
      text: `За кожен морський світ від батьківщини товару: ${FAR_PRICE.map((factor) => `×${formatPrice(factor)}`).join(', ')}.`,
    },
    {
      label: 'Великі ринки',
      text: `Удвічі глибші, тож великі партії рухають ціну слабше: ${BIG_MARKETS.map((id) => PORTS[id].name).join(', ')}.`,
    },
  ],
  towns: [
    {
      label: 'Розмір',
      text: `Від ${formatPrice(towns.MIN_TOWN_SIZE)} до ${formatPrice(towns.MAX_TOWN_SIZE)}. Нове місто починає з 1 і без догляду повертається до 1.`,
    },
    {
      label: 'Як часто',
      text: 'Дефіцит у місті трапляється приблизно раз на чотири місяці, надлишок так само.',
    },
    {
      label: 'Наскільки сильно',
      text: `Під час дефіциту запас падає до ${share(towns.SHORTAGE_FACTOR)} звичайного, під час надлишку росте у ${formatPrice(towns.GLUT_FACTOR)} раза.`,
    },
    {
      label: 'Причини',
      text: 'Дефіцит: неврожай, війна, блокада. Надлишок: щедрий урожай, великий конвой, ярмарок.',
    },
    {
      label: 'Не лише один товар',
      text: 'Місто росте, коли вистачає всього, що воно споживає. Завалити його одним товаром не допоможе.',
    },
  ],
  rumours: [
    { label: 'Хто сидить', text: 'Щодня за столами моряки з різних портів. Завтра прийдуть інші.' },
    {
      label: 'Старий лоцман',
      text: 'Зрідка продає мапу скарбів, а за плату підкаже, скільки плисти за тією, що в тебе є.',
    },
    {
      label: 'Що розкажуть',
      text: 'Усі ціни свого порту на сьогодні, вигідні товари та чутки про корсарів неподалік.',
    },
    {
      label: 'Навичка',
      text: '«Чуйка на ціни» здешевлює частування, «Знавець ринку» відкриває ціни найближчих портів задарма.',
    },
  ],
  reputation: [
    {
      label: 'За доручення',
      text: `Лист +${errands.ERRAND_CREDIT.dispatch}, вантаж і постачання +${errands.ERRAND_CREDIT.cargo}, контракт +${errands.ERRAND_CREDIT.contract}, полювання +${errands.ERRAND_CREDIT.hunt}.`,
    },
    {
      label: 'За пасажирів',
      text: `+${passengers.STANDING_PER_GROUP} за групу, +${passengers.STANDING_BIG_GROUP} за велику (від ${passengers.BIG_GROUP} осіб), якщо привіз вчасно.`,
    },
    {
      label: 'Нагороди другові',
      text: `Доручення платять на ${share(errands.FRIEND_BONUS)} більше, банки дають кращі ставки.`,
    },
    {
      label: 'Куплене прощення',
      text: 'Канцелярія підіймає погану репутацію лише до нуля. Дружбу треба заслужити.',
    },
    { label: 'Помилування', text: 'Окремий папір, після якого флоти припиняють тебе шукати.' },
  ],
  licence: [
    {
      label: 'Як міняється ціна',
      text: `Кожне очко репутації з Іспанією здешевлює або здорожчує її на ${LICENCE_PRICE_PER_POINT} дукатів.`,
    },
    { label: 'Подовження', text: 'Можна купити ще рік наперед, строки додаються.' },
    {
      label: 'Де діє',
      text: 'У колоніальних портах Іспанії в Америці, Індії та на Далекому Сході. На островах Атлантики торгуй вільно.',
    },
  ],
  smuggling: [
    { label: 'Ціни', text: 'Купуєш настільки ж дорожче, наскільки дешевше продаєш.' },
    { label: 'Що заберуть', text: 'Лише те, що куплено незаконно. Решта вантажу лишиться.' },
    {
      label: 'Якщо відмовишся',
      text: `Після пострілів по варті флоти шукатимуть тебе ${formatDays(battle.WANTED_DAYS)}.`,
    },
  ],
  dues: [
    { label: 'Приклад', text: 'Галеон платить за вхід приблизно вдесятеро більше за хой.' },
    { label: 'Коли платять', text: 'За кожен захід у порт, а не за дні стоянки.' },
    { label: 'Навичка', text: '«Приятель митника» зменшує збори.' },
  ],
  errands: [
    {
      label: 'На столі капітана',
      text: 'На карті торкнись «Доручення», і на столі побачиш узяті папери та пасажирів. Торкнись одного, щоб прочитати строк і плату або одразу прокласти курс.',
    },
    {
      label: 'На дошці',
      text: 'Торкнись паперу, щоб зняти його й прочитати. Не підійде, повісь назад.',
    },
    {
      label: 'У сумці',
      text: 'Узяті доручення лежать у сумці під дошкою. Папір світиться, коли замовлене вже можна здати.',
    },
    { label: 'Нове щодня', text: 'У кожному порту на день є одне доручення. Завтра буде інше.' },
    {
      label: 'Строки',
      text: `Постачання ${formatDays(errands.SUPPLY_DAYS)}, полювання ${formatDays(errands.HUNT_DAYS)}. Для листів і вантажу рахують шлях повільного хоя та кілька днів запасу.`,
    },
    {
      label: 'Плата за постачання',
      text: `У ${formatPrice(errands.SUPPLY_MARKUP)} раза більше за звичайну ціну товару.`,
    },
    {
      label: 'Чесна доставка',
      text: 'Товар для постачання зараховують лише після рейсу: куплене тут само не рахується.',
    },
    { label: 'Якщо пірата вже потопили', text: 'Доручення знімають без штрафу.' },
  ],
  contracts: [
    {
      label: 'Скільки коштує партія',
      text: `Приблизно ${range(errands.CONTRACT_VALUE)} дукатів за звичайними цінами.`,
    },
    {
      label: 'З чого складається плата',
      text: 'Звичайна ціна міста й фрахт за кожну милю від найближчого порту, де можна набрати всю партію.',
    },
    {
      label: 'Строк',
      text: `Дорога повільної каракки туди й назад і ще ${formatDays(errands.CONTRACT_SPARE_DAYS)}.`,
    },
    {
      label: 'Скільки висить',
      text: `Одне замовлення тримається ${formatDays(errands.CONTRACT_WEEK)}.`,
    },
    { label: 'Навичка', text: '«Купецька гільдія» збільшує плату.' },
  ],
  passengers: [
    { label: 'Скільки груп', text: `До ${passengers.PASSENGER_OFFERS} на день у кожному порту.` },
    { label: 'Строк', text: `Дорога повільного хоя і ще ${formatDays(passengers.SPARE_DAYS)}.` },
    {
      label: 'Найгірший випадок',
      text: `Навіть дуже запізнілі заплатять ${share(passengers.LATE_FLOOR)}.`,
    },
    { label: 'Коли платять', text: 'На березі, щойно корабель стане в їхньому порту.' },
  ],
  bank: [
    {
      label: 'Стіл капітана',
      text: 'На карті торкнись гаманця. У книзі записано, звідки прийшов і куди пішов кожен дукат, ваги показують витрати й прибуток за день, а скриня, де лежать твої гроші й скільки винен.',
    },
    {
      label: 'Строк і ставка вкладу',
      text: `${steps(bank.DEPOSIT_TERMS)}. Найменший вклад ${bank.MIN_DEPOSIT} дукатів.`,
    },
    {
      label: 'Строк і ставка позики',
      text: `${steps(bank.LOAN_TERMS)}. Найменша позика ${bank.MIN_LOAN} дукатів.`,
    },
    {
      label: 'Сезони',
      text: `Кожні ${formatDays(bank.SEASON_DAYS)} ставки зсуваються до ${share(bank.SEASON_SWING)} в обидва боки. Підписаний договір тримає свою.`,
    },
    {
      label: 'Скільки договорів',
      text: `${bank.BASE_CONTRACTS} одночасно в усіх банках і ще один за кожні ${bank.LEVELS_PER_CONTRACT} рівнів.`,
    },
    {
      label: 'Дружба і звання',
      text: `Другові корони позика дешевша на ${share(bank.FRIEND_RATE)}, ворогові дорожча на ${share(bank.ENEMY_RATE)}. Кожне звання знімає ще ${share(bank.TITLE_LOAN_DISCOUNT)}.`,
    },
    { label: 'Дострокове повернення', text: `Коштує ${share(bank.EARLY_REPAY_FEE)} від суми.` },
    {
      label: 'Прострочення',
      text: `Борг росте на ${share(bank.OVERDUE_RATE_PER_YEAR)} на рік, а всі банки ${formatDays(bank.LATE_MEMORY_DAYS)} пам’ятають про запізнення й дають гірші ставки.`,
    },
    {
      label: 'Аукціон',
      text: `Забране майно банк продає за ${share(bank.AUCTION_SHARE)} вартості.`,
    },
    {
      label: 'Зберігання без відсотка',
      text: `Гроші можна зняти будь-коли. В іншому місті вексель коштує ${share(bank.BILL_OF_EXCHANGE_FEE)}, за океаном ${share(bank.FAR_BILL_OF_EXCHANGE_FEE)}.`,
    },
  ],
  convoys: [
    {
      label: 'Рейд',
      text: 'Кнопка «Флот» на карті або в порту показує твої кораблі на воді: ближче ті, що стоять поруч із тобою, далі решта. Прапорець під кораблем показує прибуток за 30 днів або біду. Торкни корабель, щоб підпливти до нього.',
    },
    {
      label: 'Біля корабля',
      text: 'Капітан скаже, де він і куди пливе, а після дотику розповість про себе. Торкни карту, щоб змінити маршрут, або порожній гарматний порт, щоб поставити гармату, коли корабель стоїть поруч.',
    },
    {
      label: 'Витрати',
      text: 'Платня капітанові й матросам та утримання корабля йдуть щодня з твого гаманця.',
    },
    {
      label: 'Розмір флоту',
      text: `${convoys.BASE_CONVOYS} кораблі на початку і ще один за кожні ${convoys.LEVELS_PER_CONVOY} рівнів капітана.`,
    },
    {
      label: 'Закупівля',
      text: `До ${convoys.BUYS_PER_STOP} товарів у порту, кожен не дорожче за твою ціну. Вільний трюм ділиться між ними порівну.`,
    },
    {
      label: 'Торгівля',
      text: `Капітан продає, якщо ціна дає щонайменше ${share(convoys.DEFAULT_SELL_MARGIN)} понад закупівлю. Поріг можна змінити.`,
    },
    {
      label: 'Накази',
      text: 'Капітанові в морі або чужому порту пишеш листа: обери порт, обери, що там зробити, і запечатай. Він чекатиме тебе, розпустить команду або продасть корабель разом із вантажем.',
    },
    {
      label: 'Пірати',
      text: `Помічають за ${convoys.RAID_SIGHT} миль. Програвши, корабель втрачає вантаж і людей, але не тоне.`,
    },
    {
      label: 'Ремонт',
      text: `У порту капітан сам лагодить корпус, коли лишається менше ${share(convoys.CONVOY_REPAIR_BELOW)}.`,
    },
    {
      label: 'Припаси на острів',
      text: `Замість маршруту: ти обираєш лише порт, а капітан сам купує потрібне й везе на острів. Платить до ${formatRatio(convoys.SUPPLY_PRICE_CAP)} звичайних цін. Прибутку такий рейс не дає.`,
    },
    { label: 'Навичка', text: '«Торговий дім» і «Флотоводець» роблять флот вигіднішим.' },
  ],
  // Sea and battle
  sailing: [
    {
      label: 'Трюм у розрізі',
      text: 'Торкни корабель на мапі або «Трюм» на панелі. Що більше товару, то вища купа, а повний корабель сидить у воді глибше. Торкни купу чи людей на палубі, щоб побачити ціну, свіжість або строк.',
    },
    {
      label: 'Відкритий океан',
      text: `Починається за ${events.OPEN_OCEAN_MILES} миль від будь-якого берега.`,
    },
    {
      label: 'Запас людей',
      text: `Якщо матросів менше за мінімум, корабель дрейфує по ${crew.DRIFT_SPEED} миль на день.`,
    },
    {
      label: 'Псування',
      text: 'Риба, зерно, вино, цукор, тютюн, какао й кава в довгому рейсі псуються. Строки є на сторінці кожного товару.',
    },
    { label: 'Огляд', text: '«Пильний марсовий» бачить далі.' },
  ],
  provisions: [
    {
      label: 'Скільки влазить',
      text: `Прибережний корабель бере їжі на ${formatDays(supplies.STORE_DAYS_FOR_FULL_CREW)} для повної команди, океанський на ${formatDays(supplies.OCEAN_STORE_DAYS)}.`,
    },
    {
      label: 'Дешеві порти',
      text: `Бочка по ${supplies.CHEAP_BARREL_PRICE} дукати: ${supplies.CHEAP_FOOD_PORTS.map((id) => PORTS[id].name).join(', ')}.`,
    },
    {
      label: 'Попередження',
      text: `Картка рейсу застереже, якщо їжі не вистачить на ${formatDays(supplies.FOOD_WARNING_DAYS)} або більше.`,
    },
    {
      label: 'Заряди',
      text: `Один заряд на гармату для будь-якого пострілу. У комору влазить ${supplies.CHARGES_PER_GUN_PORT} на кожен гарматний порт.`,
    },
    {
      label: 'Скільки лежить на прилавку',
      text: 'Рівно стільки, скільки ще влізе в комору. Порожній прилавок означає, що комора повна.',
    },
    {
      label: 'Менший корабель',
      text: 'Якщо пересядеш на менший, зайві припаси викуплять за ту саму ціну.',
    },
  ],
  'fair-wind': [{ label: 'Скільки триває', text: 'Один день, а тоді корабель іде як завжди.' }],
  wreck: [
    {
      label: 'Як часто',
      text: `${share(wrecks.WRECK_CHANCE)} на день у морі. Водночас на воді не більше ${wrecks.MAX_WRECKS} уламків.`,
    },
    {
      label: 'Відстань',
      text: `З’являються за ${range(wrecks.WRECK_DISTANCE)} миль. Підійди ближче ніж на ${wrecks.PICKUP_RANGE}.`,
    },
    {
      label: 'Скільки коштує знахідка',
      text: `Від човна ${range(wrecks.WRECK_VALUE.boat)} дукатів, від торгового корабля ${range(wrecks.WRECK_VALUE.merchant)}.`,
    },
    {
      label: 'Скриня',
      text: `У ${share(wrecks.WRECK_CHEST_CHANCE)} випадків замість товару там золото. Часом є ще заряди, ліки або їжа.`,
    },
  ],
  sounds: [
    {
      label: 'Коли починає грати',
      text: 'Браузер дозволяє звук лише після першого дотику чи натиснутої клавіші.',
    },
    {
      label: 'Порядок',
      text: 'Наступну мелодію вибирає випадок, але та сама двічі поспіль не грає.',
    },
  ],
  'treasure-map': [
    {
      label: 'Де взяти',
      text: `З пляшки у хвилях, у ${share(treasure.WRECK_MAP_CHANCE)} уламків, у ${share(treasure.PIRATE_MAP_CHANCE)} переможених піратів або в старого лоцмана, який буває в ${share(treasure.PILOT_MAP_CHANCE)} таверн.`,
    },
    {
      label: 'Як часто',
      text: `Після кожного скарбу море мовчить ${formatDays(treasure.QUIET_SEA_DAYS)} у дорозі. Далі шанс на пляшку повільно росте щодня. Дві мапи водночас не трапляються.`,
    },
    {
      label: 'Відстань',
      text: `Хрест стоїть за ${range(treasure.TREASURE_DISTANCE)} миль навпростець від місця знахідки. Марсовий впізнає берег за ${treasure.LANDING_RANGE} миль. Строку немає, а непотрібну мапу можна викинути.`,
    },
    {
      label: 'Скільки в скрині',
      text: `Залежить від рівня капітана: ${treasure.TREASURE_VALUE.map(({ level, min, max }) => `з ${level}-го ${range({ min, max })}`).join(', ')} дукатів.`,
    },
    {
      label: 'Три сховки',
      text: `${treasure.LAYERS.map((part) => share(part)).join(', ')} скарбу, по одному на день. На дні лежить реліквія.`,
    },
    {
      label: 'Засідка',
      text: `Для кількох людей ризик по днях ${treasure.PARTIES.few.ambush.map(share).join(', ')}, відбиваються у ${share(treasure.PARTIES.few.holds)} випадків. Для половини команди ${treasure.PARTIES.many.ambush.map(share).join(', ')}, відбиваються у ${share(treasure.PARTIES.many.holds)}. Навички абордажу допомагають.`,
    },
    {
      label: 'Якщо не відбилися',
      text: `Гине ${range(treasure.AMBUSH_DEAD.beaten)} матроси, пропадає ${share(treasure.AMBUSH_LOOT_LOSS)} здобичі, а копати далі вже не можна.`,
    },
    {
      label: 'Лоцман',
      text: `За мапу просить ${share(treasure.PILOT_MAP_PRICE)} найменшого скарбу для твого рівня, за підказку ${share(treasure.PILOT_HINT_PRICE)}.`,
    },
    { label: 'Досвід', text: `До ${treasure.TREASURE_XP} за скарб, викопаний до дна.` },
  ],
  kraken: [
    {
      label: 'Де чатує',
      text: `У відкритому океані за ${events.OPEN_OCEAN_MILES} миль від берегів і в Норвезькому морі за ${kraken.NORWEGIAN_SEA.offShore}. Нападає на кораблі з гарматами, коли капітан має ${kraken.KRAKEN_LEVEL}-й рівень або вищий.`,
    },
    {
      label: 'Як часто',
      text: `Після кожного дива море мовчить ${formatDays(treasure.QUIET_SEA_DAYS)} у дорозі. Далі шанс у його водах ${share(kraken.KRAKEN_CHANCE)} на день і поволі росте.`,
    },
    {
      label: 'Як розминутися',
      text: `Обійти його можна одразу або змінити курс протягом дня. Досить відійти від темної води на ${kraken.LAIR_MILES} миль. Знову він може з’явитися не раніше ніж за ${formatDays(kraken.AVOIDED_QUIET_DAYS)} у дорозі.`,
    },
    {
      label: 'Скільки гармат',
      text: `Радимо від ${kraken.GUNS_ADVISED}. Коли їх менше за ${kraken.GUNS_HOPELESS}, це майже певна поразка.`,
    },
    {
      label: 'Перемога',
      text: `Удвічі більше за скриню скарбів для твого рівня, ${kraken.KRAKEN_XP} досвіду, «Око Кракена» і розмови в кожній таверні.`,
    },
    {
      label: 'Поразка',
      text: `Коли корпус нижчий за ${share(kraken.BEATEN_HULL)} або команда менша за ${share(kraken.BEATEN_CREW)}, звір забирає ${share(kraken.KRAKEN_CARGO_SHARE)} вантажу, ламає щоглу й відпускає корабель. Зі зламаною щоглою хід ${share(kraken.BROKEN_MAST_SPEED)} від звичайного. У порту нову поставлять безкоштовно.`,
    },
    {
      label: 'Відступ',
      text: 'Відійди подалі, і він відстане. Здобичі не буде, але й вантаж лишиться цілим.',
    },
    {
      label: 'Люди за бортом',
      text: `Після бою ${share(kraken.PULLED_OUT)} тих, кого змило, витягують із води.`,
    },
  ],
  'sunken-galleon': [
    {
      label: 'Де чути',
      text: `Після кожного дива море мовчить ${formatDays(treasure.QUIET_SEA_DAYS)} у дорозі. Далі старий нирець сидить у таверні з шансом ${share(galleon.DIVER_CHANCE)} на день і просить ${share(galleon.DIVER_PRICE)} найменшого скарбу для твого рівня. Лише в портах, від яких срібний шлях недалеко.`,
    },
    {
      label: 'Де лежить',
      text: `На мілинах Атлантики, Карибського моря й заходу Середземного, не далі ніж ${formatAmount(galleon.WRECK_VOYAGE)} миль дороги від таверни. Дзвін спускають за ${galleon.DIVING_RANGE} миль від позначки або ближче.`,
    },
    {
      label: 'Що в ньому',
      text: `${galleon.LOADS.chest.count} скринь срібла, ${galleon.LOADS.guns.count * galleon.GUNS_A_LOAD} бронзових гармат і скарбничка в каюті капітана. Усе разом коштує приблизно як скриня скарбів для твого рівня, навіть трохи більше.`,
    },
    {
      label: 'Керування',
      text: 'На телефоні веди пальцем по екрану, на комп’ютері тисни стрілки або W A S D. Щоб узяти річ, зупинись над нею. Ривок кнопкою або пробілом, підняти дзвін кнопкою або клавішею E.',
    },
    {
      label: 'Дихання',
      text: `Одного подиху вистачає на ${galleon.DIVER.breath} секунд, ривок забирає ще ${galleon.SPURT.breath}. Коли дихання скінчиться, нирця витягнуть до дзвона за линву, а вантаж лишиться на дні.`,
    },
    {
      label: 'Повітря в дзвоні',
      text: `Його ${galleon.BELL_AIR} секунд на занурення, і кожен вдих нирця його зменшує. Коли повітря кінчиться, дзвін піднімуть самі, нічого не пропаде.`,
    },
    {
      label: 'Вантаж',
      text: `Зі скринею нирець пливе на ${share(1 - galleon.LOADS.chest.pace)} повільніше, з гарматами на ${share(1 - galleon.LOADS.guns.pace)}. Гармати коштують більше за скриню, але найдужче тягнуть ланцюг.`,
    },
    {
      label: 'Ланцюг',
      text: 'Стирається весь час, швидше від важкого дзвона, а найбільше від великих хвиль. Між зануреннями не відновлюється.',
    },
    {
      label: 'Акули',
      text: `На третьому зануренні їх дві. Укус вибиває вантаж із рук і забирає ${galleon.SHARK.breath} секунд дихання. У дзвоні акула не дістане.`,
    },
    {
      label: 'Якщо ланцюг обірвався',
      text: `Пропадає те, що в дзвоні, і занурень більше не буде. Нирець поза дзвоном, у якого лишилось менше ніж ${galleon.LAST_BREATH} секунд дихання, не випливе. Срібло на палубі лишається твоїм.`,
    },
    {
      label: 'Коли чекатиме',
      text: 'Поки не спустиш дзвін уперше, галеон чекає скільки завгодно. Після першого занурення відплисти означає лишити решту морю.',
    },
    { label: 'Досвід', text: `До ${galleon.GALLEON_XP} за галеон, спорожнений до дна.` },
  ],
  'island-whale': [
    {
      label: 'Де трапляється',
      text: `У відкритому океані за ${events.OPEN_OCEAN_MILES} миль від берегів, коли після попереднього дива минуло ${formatDays(treasure.QUIET_SEA_DAYS)} у дорозі. Шанс ${share(whale.WHALE_CHANCE)} на день і поволі росте.`,
    },
    {
      label: 'Плисти далі',
      text: `Нічого не втратиш. Наступна нагода буде не раніше ніж за ${formatDays(kraken.AVOIDED_QUIET_DAYS)} у дорозі.`,
    },
    {
      label: 'Керування',
      text: 'На телефоні веди пальцем по екрану, на комп’ютері тисни стрілки або W A S D. Біля брили зупинись, і капітан візьме її сам. «Завмри» тримай кнопкою або пробілом, відчалити можна біля шлюпки кнопкою або клавішею E.',
    },
    {
      label: 'Амбра',
      text: `Малих брил ${whale.LUMPS.small.count}, великих ${whale.LUMPS.great.count}. Велика важить як ${whale.LUMPS.great.armfuls} малі, її треба розрубати за ${whale.HEWING.strokes} удари. За раз можна нести ${whale.WALKER.carries} оберемки. Уся амбра коштує приблизно як скриня скарбів для твого рівня.`,
    },
    {
      label: 'Що його будить',
      text: 'Кроки, матроси за роботою і найдужче сокира. Поки всі стоять, він засинає глибше.',
    },
    {
      label: 'Коли прислухається',
      text: `Земля здригається, і чути гул. За ${formatAmount(whale.LISTENING.warning)} секунди будь-який рух будить його набагато дужче. Тримай «Завмри», доки він не вгамується.`,
    },
    {
      label: 'Фонтан',
      text: 'Перед струменем із дихала йде пара. Кого зачепить, того змиє вбік, і ноша пропаде.',
    },
    {
      label: 'Коли прокинеться',
      text: `Це станеться від шуму або з настанням темряви, через ${whale.DAYLIGHT} секунд. Під воду він іде ${whale.SINKING} секунд. Хто добіг до шлюпки, той зберіг усе, що в ній.`,
    },
    {
      label: 'Якщо не встиг',
      text: `Пропадає ${share(whale.DIVED_LOSS)} зібраного, гине ${range(whale.DIVED_DEAD)} матроси. Корабель стоїть осторонь, йому нічого не буде.`,
    },
    {
      label: 'Амбра на борту',
      text: 'Лежить у каюті, місця в трюмі не займає й не псується. Аптекар купує всю одразу.',
    },
    { label: 'Досвід', text: `До ${whale.WHALE_XP}, залежно від того, скільки зібрано.` },
  ],
  'flying-dutchman': [
    {
      label: 'Де трапляється',
      text: `За ${dutchman.DUTCHMAN_OFFSHORE} миль від берега й далі, у будь-якому морі, коли після попереднього дива минуло ${formatDays(treasure.QUIET_SEA_DAYS)} у дорозі. Шанс ${formatPrice(dutchman.DUTCHMAN_CHANCE * 100)}% на день і поволі росте.`,
    },
    {
      label: 'Плисти далі',
      text: `Нічого не втратиш. Наступна нагода буде не раніше ніж за ${formatDays(kraken.AVOIDED_QUIET_DAYS)} у дорозі.`,
    },
    {
      label: 'Керування',
      text: 'На телефоні веди пальцем по екрану, на комп’ютері тисни стрілки або W A S D. «Світити» тримай кнопкою або пробілом, ліхтар світить туди, куди дивиться капітан. На трап ступають кнопкою або клавішею E.',
    },
    {
      label: 'Ліхтар',
      text: `Оливи вистачає на ${dutchman.LANTERN.oil} секунд світла, потім вона збирається знову. З піднятим ліхтарем ідеш на ${share(1 - dutchman.BOARDER.lit)} повільніше.`,
    },
    {
      label: 'Тіні',
      text: `Спершу їх ${dutchman.SHADE.first}, до світанку стає ${dutchman.SHADE.first + dutchman.SHADE.more.length}. У світлі тінь тане приблизно за секунду, а через ${dutchman.SHADE.away} секунд з’являється деінде. Дотик забирає ${dutchman.WARMTH.touch}% тепла й вибиває один лист, але його можна підняти.`,
    },
    {
      label: 'Лампи на палубі',
      text: `Їх ${dutchman.LAMPS.length}. У їхнє коло тіні не заходять, там вертається тепло, і вітер не гасить твій ліхтар.`,
    },
    {
      label: 'Дзвін',
      text: `За ${formatPrice(dutchman.BELL.warning)} секунди після удару вітер гасить ліхтар на ${formatPrice(dutchman.BELL.seconds)} секунди.`,
    },
    {
      label: 'Якщо не встиг',
      text: `Коли скінчиться тепло або корабель розтане, свої тебе витягнуть. Пропаде ${share(dutchman.SOAKED)} листів, а ліхтаря не буде. Ніхто не гине.`,
    },
    {
      label: 'Кому листи',
      text: 'Порт названо у вікні «Рідкісні знахідки», строку немає. Поки листи в каюті, інших див не буде.',
    },
    {
      label: 'Шепіт',
      text: `Після ${formatDays(dutchman.WHISPER_DAYS)} у дорозі листи шепочуть. Можна не чіпати їх або зламати одну печатку: там вексель на ${share(dutchman.SEAL.bill)} вартості листів або порох, від якого пропаде ${share(dutchman.SEAL.loss)}.`,
    },
    {
      label: 'Нагорода',
      text: `Усі листи разом варті приблизно як скриня скарбів для твого рівня. Досвіду до ${dutchman.LETTERS_XP}.`,
    },
    {
      label: 'Ліхтар голландця',
      text: 'Прискорює корабель від заходу до сходу сонця. За цілу добу це приблизно на 6% більше миль.',
    },
  ],
  'free-port': [
    {
      label: 'Початок гри',
      text: 'Після передісторії ти відпливаєш з острова й обираєш порт, до якого вести хой. Гра починається, коли він туди прийшов. Передісторію можна переглянути знову: на острові відкрий «Журнал».',
    },
    {
      label: 'Завдання',
      text: `Першим стоїть найважливіше. Якщо хліба менше ніж на ${formatDays(LOW_BREAD_DAYS)}, спершу просять зерна. Біля товару названо найближчі порти, де він є, і найближчий, де його виробляють: там дешевше.`,
    },
    {
      label: 'Висадка',
      text: `Шлюпки сідають на берег за ${island.ISLAND_LANDING_RANGE} миль від острова. Поки ти на березі, час стоїть.`,
    },
    {
      label: 'Скільки їдять',
      text: `${island.CAMP_DAILY_GRAIN} од. зерна на день на весь табір, а з власними городами ${share(island.GARDEN_GRAIN_SHARE)} від цього. У селі є ще й поля, тож на кожні ${island.CAMP_PEOPLE} людей іде ${formatRatio(island.CAMP_DAILY_GRAIN * village.VILLAGE_GRAIN_SHARE)} од. на день. На початку в таборі є ${island.CAMP_FIRST_GRAIN} од.`,
    },
    {
      label: 'Місце для зерна',
      text: `${island.CAMP_GRAIN_ROOM} од. під парусиною, ${island.STOREHOUSE_GRAIN_ROOM} од. у складі. Зайвого не візьмуть.`,
    },
    {
      label: 'Перша зима',
      text: `Триває ${formatDays(island.FIRST_WINTER_DAYS)} від першої висадки. Вона вважається доброю, якщо голодних днів було не більше ${island.GOOD_WINTER_HUNGRY_DAYS}.`,
    },
    {
      label: 'Криниця',
      text: 'Щойно вона є, на острові одужують усі хворі, а дні в морі для цинги рахуються заново.',
    },
    {
      label: 'Уламки',
      text: `З розбитого корабля на березі можна один раз забрати ${island.WRECK_WOOD} од. дерева.`,
    },
    {
      label: 'Лист з острова',
      text: `Якщо зима триває ${formatDays(island.WINTER_LETTER_DAY)} або довше, у порту тебе чекає лист: скільки лишилося їжі й чого бракує.`,
    },
    {
      label: 'Досвід',
      text: `${island.LANDING_XP} за перше повернення, ${island.BUILDING_XP} за кожну будівлю, ${island.WINTER_XP.good} за добру зиму або ${island.WINTER_XP.hungry} за голодну. У селі: ${village.FOUNDING_XP} за заснування, ${village.SETTLER_XP} за кожного переселенця, ${village.REQUEST_XP} за прохання. Коли село стає містечком, ще ${town.TOWN_FOUNDING_XP}.`,
    },
    {
      label: 'Коли табір стає селом',
      text: `Збудовано криницю, склад і городи, перша зима минула, а капітан має ${village.VILLAGE_LEVEL}-й рівень. Назву до ${village.TOWN_NAME_LENGTH} літер обираєш ти, і вона з’явиться на карті.`,
    },
    {
      label: 'Переселенці',
      text: `Чекають у ${share(village.SETTLERS_CHANCE)} таверн, гуртами від ${village.SETTLERS_SIZE.min} до ${village.SETTLERS_SIZE.max} людей, і стоять там до ${formatDays(village.SETTLERS_STAY_DAYS)}. Не платять, кожен займає одне місце в трюмі. Село вміщає ${village.VILLAGE_PEOPLE} людей.`,
    },
    {
      label: 'Їжа в селі',
      text: `Що більше людей, то більше зерна треба на день. Ринок дає місце для ${village.MARKET_GRAIN_ROOM} од.`,
    },
    {
      label: 'Рада',
      text: `Люди просять по одному, наступне прохання з’являється за ${formatDays(village.REQUEST_PAUSE_DAYS)} після виконаного. Строків немає. Для містечка треба ${village.REQUESTS_FOR_TOWN}. Містечко просить ще ${town.TOWN_REQUESTS.length}.`,
    },
    {
      label: 'Припаси флотом',
      text: `Щойно засновано село, корабель флоту може сам возити припаси: «Флот» на карті, потім «Припаси на острів». Спершу бере хліб на ${formatDays(convoys.SUPPLY_BREAD_DAYS)}, далі матеріали для незакінчених будівель, а тоді хліб про запас. Зі свого складу бере безкоштовно. Прохання мешканців виконуєш ти. У містечку кожен приїзд зменшує таємницю на ${secrecy.FLEET_LOSS}.`,
    },
    {
      label: 'Ринок на острові',
      text: `Купує сіль, рибу, сукно, вино, цукор і олію невеликими партіями за звичайною ціною. Попит відновлюється за ${formatDays(village.MARKET_DAYS)}. Продає в’ялену рибу за ${share(village.CATCH_PRICE_SHARE)} її ціни, до ${village.CATCH_ROOM} од.`,
    },
    {
      label: 'Таверна на острові',
      text: `Раз на ${formatDays(village.TAVERN_SAILORS_DAYS)} можна найняти до ${village.TAVERN_SAILORS} матросів і поповнити їжу за звичайною ціною.`,
    },
    {
      label: 'Майстерня на острові',
      text: 'Лагодить корпус деревом із трюму, без дукатів. Що більший корабель, то більше треба дерева.',
    },
    {
      label: 'Човен із туману',
      text: `Припливає через ${formatDays(village.BOAT_DAY)} після заснування й чекає на твоє слово. Людей можна лишити, відпустити під присягу або заплатити ${village.BOAT_SILVER} дукатів за мовчання.`,
    },
    {
      label: 'Коли село стає містечком',
      text: `Збудовано ринок, таверну й майстерню, у селі ${village.VILLAGE_PEOPLE} людей, виконано ${village.REQUESTS_FOR_TOWN} прохання, а капітан має ${town.TOWN_LEVEL}-й рівень. Містечко проголошують на острові.`,
    },
    {
      label: 'Люди й хліб у містечку',
      text: `Місця стане для ${town.TOWN_PEOPLE} людей, а гурти переселенців тепер по ${town.TOWN_SETTLERS_SIZE.min}–${town.TOWN_SETTLERS_SIZE.max}. Поля ширші, тож на кожні ${island.CAMP_PEOPLE} людей іде ${formatRatio(island.CAMP_DAILY_GRAIN * town.TOWN_GRAIN_SHARE)} од. зерна на день. Склад тримає ${town.TOWN_GRAIN_ROOM} од.`,
    },
    {
      label: 'Лікарня на острові',
      text: 'Продає скрині з ліками за звичайною ціною.',
    },
    {
      label: 'Верф на острові',
      text: `Лагодить корпус за дукати, ${share(town.TOWN_REPAIR_SHARE)} від ціни в портах, а з кресленнями зі старого доку ${share(quarter.DRAUGHT_REPAIR_SHARE)}. Дерево возити не треба.`,
    },
    {
      label: 'Маяк на острові',
      text: `Світити чи ні, вирішуєш ти, і можна передумати. Зі світлом останні ${secrecy.LIGHT_RANGE} миль до острова корабель проходить на ${share(secrecy.LIGHT_SPEED - 1)} швидше, але таємниця спадає на 1 кожні ${formatDays(secrecy.LIGHT_LOSS_DAYS)}, доки не дійде до ${secrecy.LIGHT_LOWEST}. З темного берега дозорці повертають по 1 кожні ${formatDays(secrecy.WATCH_GAIN_DAYS)}.`,
    },
    {
      label: 'Таємниця містечка',
      text: `Шкала від ${secrecy.FULL_SECRECY} до 0. Легенда від ${secrecy.SECRECY_ZONES[0].from}, Чутки від ${secrecy.SECRECY_ZONES[1].from}, Шукають від ${secrecy.SECRECY_ZONES[2].from}, нижче острів Відомий. Низька таємниця не поразка: місто багатшає, але його легше знайти.`,
    },
    {
      label: 'Що видає острів',
      text: `Човен із туману: ${secrecy.BOAT_LOSS.silver} за срібло, ${secrecy.BOAT_LOSS.oath} за присягу. Кожен привезений гурт: ${secrecy.SETTLERS_LOSS}. Корабель флоту з припасами: ${secrecy.FLEET_LOSS}. Чужий купець: ${secrecy.MERCHANT_LOSS}. Чужий корабель, що бачить тебе ближче ніж за ${secrecy.SIGHTED_RANGE} миль, коли до острова менше ${secrecy.SIGHTED_NEAR}: ${secrecy.SIGHTED_LOSS}, не частіше ніж раз на ${formatDays(secrecy.SIGHTED_PAUSE_DAYS)}.`,
    },
    {
      label: 'Фальшива чутка',
      text: `У таверні будь-якого порту, у розмові з господарем біля шинквасу, за ${secrecy.RUMOUR_PRICE} дукатів. Додає ${secrecy.RUMOUR_GAIN}, раз на ${formatDays(secrecy.RUMOUR_PAUSE_DAYS)}.`,
    },
    {
      label: 'Чужі купці',
      text: `Заходять раз на ${formatDays(secrecy.MERCHANT_DAYS.rumours ?? 0)}, коли ходять чутки, раз на ${formatDays(secrecy.MERCHANT_DAYS.sought ?? 0)}, коли острів шукають, і щотижня у відому гавань. Стоять ${formatDays(secrecy.MERCHANT_STAY_DAYS)}, скуповують частину товару з ринку містечка й продають один рідкісний товар, трохи дорожче за звичайну ціну.`,
    },
    {
      label: 'Мартен Крук',
      text: `Пірат на фрегаті «Вдовина доля». Приходить, коли таємниця вперше падає нижче за ${raiders.KRUK_SECRECY}, або через ${formatDays(raiders.KRUK_DAYS)} після заснування містечка. Чекає на відповідь ${formatDays(raiders.PARLEY_DAYS)}, а мовчання вважає відмовою і готує набіг. Відповідь можна потім змінити.`,
    },
    {
      label: 'Що відповісти Крукові',
      text: `Дати гавань: набігів немає, раз на ${formatDays(raiders.PLUNDER_DAYS)} на ринку здобич трохи дешевше, але добре ім’я в кожній країні спадає на 1 за ${formatDays(raiders.HARBOUR_BLAME_DAYS)}. Відкупитися: ${raiders.TRIBUTE_PRICE} дукатів за ${formatDays(raiders.TRIBUTE_DAYS)} спокою, щоразу на ${raiders.TRIBUTE_STEP} дорожче. Відмовити: бій у гавані проти фрегата й шебеки. Гавань вистоїть, якщо фрегат утратить чверть корпусу або команди. Просто втікати до кінця бою не вийде.`,
    },
    {
      label: 'Набіг на острів',
      text: `Буває після програного бою в гавані, коли Крукові не відповіли або коли острів уже Відомий. Про нього знають за ${formatDays(raiders.RAID_WARNING_DAYS)}, а з мотузкою на дзвоні першого міста за ${formatDays(quarter.BELL_WARNING_DAYS)}. Встигнеш на острів, зможеш вийти в бій або відкупитися. Інакше заберуть половину зерна, риби та матеріалів (з фортом чверть), а будівництво стане на ${formatDays(raiders.RAID_HALT_DAYS)}. Люди не гинуть. Між бідами минає щонайменше ${formatDays(raiders.RAID_PAUSE_DAYS)}.`,
    },
    {
      label: 'Кривий Пітер',
      text: `Сидить у таверні містечка й просить ${raiders.PIETER_BRANDY} бренді, щоб віддати борг. Якщо допомогти до бою, він заведе шебеку на рифи й у гавань увійде лише фрегат. Інакше піде до Крука.`,
    },
    {
      label: 'Шебека біля острова',
      text: `Коли острів шукають або вже знають, ближче ніж за ${raiders.PROWL_RANGE} миль від нього може перестріти шебека Крука. Дозорці на темному березі зменшують цю загрозу вдвічі. Дана гавань або відкуп знімають її зовсім.`,
    },
    {
      label: 'Самі знаходять дорогу',
      text: `Раз на ${formatDays(secrecy.NEWCOMERS_DAYS)} приходять ${secrecy.NEWCOMERS.sought} людей, коли острів шукають, і ${secrecy.NEWCOMERS.known}, коли гавань відома. Якщо немає хліба чи вільних хат, не лишається ніхто.`,
    },
    {
      label: 'Коли містечко стає портом',
      text: `Збудовано лікарню, верф і маяк, у містечку ${town.TOWN_PEOPLE} людей, виконано всі прохання, а капітан має ${freePort.FREE_PORT_LEVEL}-й рівень. Порт проголошують на острові, за це дають ${freePort.FREE_PORT_FOUNDING_XP} досвіду.`,
    },
    {
      label: 'Люди й хліб у порту',
      text: `Місця стане для ${formatAmount(freePort.FREE_PORT_PEOPLE)} людей, гурти переселенців тепер по ${freePort.FREE_PORT_SETTLERS_SIZE.min}–${freePort.FREE_PORT_SETTLERS_SIZE.max}, а самотужки людей приходить утричі більше. На кожні ${island.CAMP_PEOPLE} людей іде ${formatRatio(island.CAMP_DAILY_GRAIN * freePort.FREE_PORT_GRAIN_SHARE)} од. зерна на день. Склад тримає ${freePort.FREE_PORT_GRAIN_ROOM} од.`,
    },
    {
      label: 'Купці в порту',
      text: `Стати можуть двоє одразу, на ${formatDays(freePort.FREE_PORT_MERCHANT_STAY_DAYS)}. Заходять частіше, ніж у містечко, але таємниці кожен забирає лише ${freePort.FREE_PORT_MERCHANT_LOSS}. За причал платять ${freePort.MOORING_FEE} дукатів. Гроші чекають, доки зійдеш на берег.`,
    },
    {
      label: 'Банк на острові',
      text: `Скриня росте на ${share(freePort.HOME_BANK_RATE)} за рік. Покласти й забрати гроші можна будь-якого дня, але лише на острові. Якщо прострочити позику в чужому порту, борг заберуть і з цієї скрині.`,
    },
    {
      label: 'Форт на острові',
      text: `У бою в гавані стріляє з ${live.FORT_GUNS} гармат раз на ${live.FORT_RELOAD_SECONDS} секунд по найближчому ворогу у своєму колі. Коло видно на воді, тож тримайся біля форту й замани туди Крука. Набіг забирає чверть запасів, а не половину.`,
    },
    {
      label: 'Школа на острові',
      text: `Тут Беатріс читає журнал міста, яке стояло на острові раніше. У ньому ${quarter.JOURNAL_PAGE_IDS.length} сторінок: п’ять лежать у старому кварталі, шоста в дона Енріке. Кожна прочитана дає ${quarter.PAGE_XP} досвіду.`,
    },
    {
      label: 'Старий квартал',
      text: `П’ять домів першого міста над гаванню порту. На кожен треба ${quarter.CLEARING_NEED.units} дерева й ${formatDays(quarter.CLEARING_DAYS)} роботи. Дерево можна привезти на всі доми одразу, розчищають по одному. Далі зайди з ліхтарем: веди його мишею або пальцем і торкайся того, що він освітить. У кожному домі є сторінка журналу й корисна знахідка.`,
    },
    {
      label: 'Знахідки старого кварталу',
      text: `Дзвіниця: про набіг знають за ${formatDays(quarter.BELL_WARNING_DAYS)}. Пекарня: зерна на хліб іде на ${share(quarter.OVEN_SAVING)} менше. Дім лоцмана: останні милі до острова корабель проходить швидше навіть без маяка. Старий док: ремонт на острові за ${share(quarter.DRAUGHT_REPAIR_SHARE)} ціни. Дім засновника: ${formatAmount(quarter.CASKET_GOLD)} дукатів.`,
    },
    {
      label: 'Дон Енріке й сліди',
      text: `Королівський картограф шукає острів, щойно той стане портом. Слід лишає велика закупівля дерева (від ${saldana.NOTICED_WOOD}), корабель флоту з припасами, переселенці на борту, чужий купець, світло маяка або той, хто бачив тебе біля острова. Нова шпилька з’являється раз на ${formatDays(saldana.TRACE_DAYS.legend)}, поки острів легенда, ${formatDays(saldana.TRACE_DAYS.rumours)} за чуток, ${formatDays(saldana.TRACE_DAYS.sought)}, коли його шукають, і ${formatDays(saldana.TRACE_DAYS.known)} у відомій гавані. Після ${saldana.TRACES_IN_ALL}-ї він більше не шукає й чекає.`,
    },
    {
      label: 'Хибний слід',
      text: `На острові відкрий «Мапа» і перетягни зелену шпильку або торкнися пунктирного кола. ${saldana.FALSE_TRAIL_IDS.map(
        (id) =>
          `${TRAIL_NAME[id]}: ${formatDays(saldana.FALSE_TRAILS[id].days)} за ${formatAmount(saldana.FALSE_TRAILS[id].price)} дукатів`,
      ).join('. ')}. Поки він там, нових слідів немає. Кожне місце спрацює один раз.`,
    },
    {
      label: 'Бриг і шпигун',
      text: `Після ${saldana.BRIG_TRACE}-го сліду за ${saldana.BRIG_DISTANCE} миль від острова ходить королівський бриг. Він не нападає, але якщо побачить тебе ближче ніж за ${saldana.BRIG_SIGHT} миль, таємниця впаде на ${secrecy.SIGHTED_LOSS}, як від чужого корабля. Після ${saldana.SPY_TRACE}-го сліду один чужий купець працює на дона Енріке. Вишли його, поки не відплив, бо інакше таємниця втратить ${saldana.SPY_LOSS}.`,
    },
    {
      label: 'Зустріч у Севільї',
      text: `Після ${saldana.MEETING_TRACE}-го сліду дон Енріке чекає в таверні з шостою сторінкою журналу. За справжній курс дадуть сторінку й +${saldana.TRUE_COURSE_STANDING} до доброго імені в Іспанії, але на мапі одразу з’явиться новий слід. За хибний дадуть сторінку й ${formatDays(saldana.FALSE_COURSE_DAYS)} спокою, а потім ${saldana.FALSE_COURSE_STANDING} в Іспанії. Без угоди Беатріс складе сторінку сама за ${formatDays(saldana.PAGE_PUZZLE_DAYS)}. Відповідь дають один раз.`,
    },
    {
      label: 'Коли порт стає вільним містом',
      text: `Збудовано школу, банк і форт, у порту ${formatAmount(freePort.FREE_PORT_PEOPLE)} людей, а капітан має ${freeCity.FREE_CITY_LEVEL}-й рівень. Місто проголошують на острові, за це дають ${formatAmount(freeCity.FREE_CITY_FOUNDING_XP)} досвіду. Старий квартал для цього не потрібен.`,
    },
    {
      label: 'Люди й хліб у місті',
      text: `Місця стане для ${formatAmount(freeCity.FREE_CITY_PEOPLE)} людей, гурти переселенців по ${freeCity.FREE_CITY_SETTLERS_SIZE.min}–${freeCity.FREE_CITY_SETTLERS_SIZE.max}, а самотужки людей приходить у ${freeCity.FREE_CITY_NEWCOMERS_FACTOR} разів більше, ніж у містечко. На кожні ${island.CAMP_PEOPLE} людей іде ${formatRatio(island.CAMP_DAILY_GRAIN * freeCity.FREE_CITY_GRAIN_SHARE)} од. зерна на день. Склад тримає ${freeCity.FREE_CITY_GRAIN_ROOM} од.`,
    },
    {
      label: 'Прапор і монета',
      text: `Коли скінчено ратушу, над нею й на твоїй щоглі з’являється прапор міста. Монетний двір карбує свою монету, і чужі купці платять за причал ${freeCity.MINT_MOORING_FEE} дукатів замість ${freePort.MOORING_FEE}. Прапор знімає ${freeCity.FLAG_LOSS} таємниці, монета ще ${freeCity.COIN_LOSS}, кожне один раз.`,
    },
    {
      label: 'Корабель Томе',
      text: 'Стоїть на варті біля входу в гавань і нікуди не відпливає. Узяти його у свій флот можна лише тоді, коли фінал міста — «Вільне місто».',
    },
    {
      label: 'Листи до корон',
      text: `У ратуші висять герби ${freeCity.CROWN_IDS.length} країн. Напиши лист до будь-якої, завези його в її порт і торкнися «Лист ради» біля назви міста. Печатку ставлять, якщо добре ім’я в країні від ${freeCity.SEAL_STANDING} і в трюмі є дарунок. Кожна печатка дає ${formatAmount(freeCity.SEAL_XP)} досвіду. Іспанії й Іспанським Нідерландам рада не пише. Без листів місто теж росте.`,
    },
    {
      label: 'Дарунки до листів',
      text: `${freeCity.CROWN_IDS.map((id) => `${CROWN_SHORT[id]}: ${goodAmount(freeCity.SEAL_GIFTS[id].goodId, freeCity.SEAL_GIFTS[id].units)}`).join('. ')}.`,
    },
    {
      label: 'Ніч дзвону',
      text: `Коли скінчено три справи ради й у місті ${formatAmount(freeCity.FREE_CITY_PEOPLE)} людей, у дзвін на вежі можна вдарити. Строку немає ні до дзвону, ні після нього. На дзвін приходить королівська ескадра: ${bellNight.SQUADRON_SIZE.few} кораблі, а якщо на мапі дона Енріке вже ${bellNight.FULL_SQUADRON_TRACES} сліди чи більше, то ${bellNight.SQUADRON_SIZE.many}. Хибний курс у Севільї прибирає один корабель. За ніч, яку місто пережило, дають ${formatAmount(bellNight.NIGHT_XP)} досвіду.`,
    },
    {
      label: 'Три печатки',
      text: `З ${freeCity.SEALS_NEEDED} печатками на світанку піднімають прапори трьох корон, і ескадра йде без бою.`,
    },
    {
      label: 'Фальшиві вогні',
      text: `Потрібна мапа рифів із дому лоцмана в старому кварталі. Ліхтарі тягнуть уздовж берега. Корабель іде на найближчий вогонь, а вітер зносить його вбік. Один вогонь обдурить один корабель. Ліхтарів ${bellNight.NIGHT_LIGHTS.legend}, якщо острів для світу Легенда, ${bellNight.NIGHT_LIGHTS.rumours}, якщо про нього ходять Чутки, інакше ${bellNight.NIGHT_LIGHTS.known}. Спроба одна, а хто пройшов рифи, з тим буде бій.`,
    },
    {
      label: 'Бій у гавані з союзниками',
      text: `Завжди виходять Томе й Ніно. Крук прийде, якщо гавань і його, Кривий Пітер, якщо йому допомогли з боргом, і ще до ${bellNight.CROWN_ALLIES_MOST} кораблів від країн, де добре ім’я від ${freeCity.SEAL_STANDING}. На воді одночасно ${live.ALLIES_AFLOAT} союзники, решта виходить на заміну. Місто встоїть, якщо флагман втратить чверть корпусу або команди, його потоплять чи візьмуть.`,
    },
    {
      label: 'Якщо ніч програно',
      text: `Згорять ратуша й монетний двір, половина їхніх матеріалів збережеться. Пропаде половина хліба, у місті лишиться щонайбільше ${formatAmount(bellNight.FALL_PEOPLE)} людей. Ніхто не гине. Коли все відбудовано, у дзвін можна вдарити знову, і ескадра прийде на один корабель менша.`,
    },
    {
      label: 'Прапор на вежі',
      text: `Після ночі дзвону торкнися вежі й підніми прапор. Від нього залежить, як місто житиме далі. Вибір один і назавжди, строку немає, а плавати можна й потім. Чорний прапор лежить на вежі, лише якщо гавань поділено з Круком. Після кінцівки людей більше не шукають, і шкала таємниці стоїть на місці.`,
    },
    {
      label: 'Кінець «Вільне місто»',
      text: `Щомісяця місто відкладає тобі ${formatAmount(endings.PURSE.free)} дукатів, гроші чекають на острові. Чужі купці заходять удвічі частіше. Томе віддає свій корабель із гарматами, він чекатиме в порту Мадейра, якщо у флоті є місце. Рада щомісяця просить щось нове.`,
    },
    {
      label: 'Кінець «Губернатор»',
      text: `Торкнися пера над листом короля й підпиши. Бою не буде. Король дає ${formatAmount(endings.GOVERNOR_GOLD)} дукатів одразу й ${formatAmount(endings.PURSE.governor)} щомісяця, Іспанія вважає тебе своїм. Ілзе, Беатріс і ще ${formatAmount(endings.GOVERNOR_LEAVERS)} людей підуть, а в Англії та Сполучених провінціях добре ім’я сильно впаде.`,
    },
    {
      label: 'Кінець «Піратська гавань»',
      text: `Пірати більше не нападають ні на тебе, ні на твій флот. На ринку острова сидить скупник: бере будь-який товар за ${Math.round(endings.DEALER_PRICE_SHARE * 100)}% звичайної ціни, але має лише ${formatAmount(endings.DEALER_GOLD)} дукатів на місяць. Добре ім’я падає в усіх країнах, а чесні купці на острів не заходять.`,
    },
    {
      label: 'Кінець «Знову привид»',
      text: `Маяк гасне, острів зникає з чужих карт. Ніхто його не шукає й на нього не нападає, а хто пливе слідом за тобою, губить слід за ${endings.GHOST_RANGE} миль від берега. Купців на острові більше немає.`,
    },
  ],
  relics: [
    {
      label: 'Як діють',
      text: 'Усі одразу й назавжди, вдягати нічого не треба. Додаються до навичок капітана.',
    },
    {
      label: 'Повтори',
      text: `Може трапитись і така, що вже є. У скрині кожна нова в ${treasure.NEW_RELIC_WEIGHT} рази ймовірніша. Друга така сама не підсилює дії, її можна лише продати.`,
    },
    {
      label: 'Ціна',
      text: `Антиквар на ринку дає за зайву від ${formatAmount(Math.min(...RELIC_PRICES))} до ${formatAmount(Math.max(...RELIC_PRICES))} дукатів. У кожному порту своя ціна на кожну реліквію, і вона не змінюється.`,
    },
    { label: 'Чи можна втратити', text: 'Ні. Реліквії лишаються з тобою навіть після в’язниці.' },
  ],
  storm: [
    {
      label: 'Біля керма',
      text: `За шторм приходить ${stormGame.STORM_COURSE.waves} хвиль, кожну видно за ${formatAmount(stormGame.WAVE_WARNING)} секунд. Керуй пальцем, мишкою або стрілками, тримайся кнопкою «Тримайсь!» чи пробілом.`,
    },
    {
      label: 'Гребінь із проломом',
      text: 'Проведи корабель у світлу смугу. Пропущений гребінь б’є корпус.',
    },
    {
      label: 'Бічна хвиля',
      text: 'Поверни до неї носом, куди вказують стрілки на воді. Перша пропущена б’є корпус, кожна наступна може змити моряка.',
    },
    {
      label: 'Велетенський вал',
      text: 'Стань прямо й тримай «Тримайсь!», доки не перевалить. Інакше змиє товар, а з порожнім трюмом постраждає корпус.',
    },
    {
      label: 'Якщо пропустити все',
      text: `Море забере стільки, скільки в найгіршому штормі без тебе: до ${share(events.STORM_HULL_DAMAGE.max)} корпусу, ${formatAmount(events.STORM_CREW_LOSS.max)} матросів і ${share(events.STORM_CARGO_LOSS.max)} одного товару. Малий або зношений корабель втрачає більше, великий менше.`,
    },
    {
      label: 'Без тебе біля керма',
      text: 'Якщо довірити шторм команді або пропустити дорогу, втрати випадкові, як описано нижче.',
    },
    {
      label: 'Де яка погода',
      text: `Північніше Біскаї ${share(events.STORM_CHANCE_NORTH)} на день, на півдні ${share(events.STORM_CHANCE_SOUTH)}, у відкритому океані не менше ${share(events.STORM_CHANCE_OCEAN)}.`,
    },
    {
      label: 'Вантаж',
      text: `У ${share(events.STORM_CARGO_CHANCE)} штормів змиває ${shareRange(events.STORM_CARGO_LOSS)} одного товару. З трюмом, повнішим за ${share(events.STORM_FULL_HOLD)}, шанс зростає до ${share(events.STORM_FULL_HOLD_CARGO_CHANCE)}.`,
    },
    {
      label: 'Люди',
      text: `У ${share(events.STORM_CREW_CHANCE)} штормів за борт падає ${range(events.STORM_CREW_LOSS)} матроси, але не більше десятої частини команди.`,
    },
    {
      label: 'Розмір корабля',
      text: 'Малий корпус страждає на 30% сильніше за середній, великий на 30% менше.',
    },
    {
      label: 'Зношений корпус',
      text: `Нижче ${share(events.STORM_WORN_HULL)} міцності шкода в ${formatPrice(events.STORM_WORN_DAMAGE)} раза більша.`,
    },
    {
      label: 'Наступний день',
      text: `Після шторму корабель проходить лише ${share(events.STORM_RUN)} звичайного шляху.`,
    },
  ],
  sickness: [
    {
      label: 'Як росте ризик',
      text: `Після ${events.SICKNESS_AFTER_DAYS} днів на ${share(events.SICKNESS_STEP)} щодня, до ${share(events.SICKNESS_MAX_CHANCE)}. Цинга додає ще до ${share(events.SCURVY_MAX_EXTRA)}.`,
    },
    {
      label: 'Без ліків',
      text: `Помирає ${share(supplies.DEATH_SHARE_UNTREATED)} хворих, решта лежить ${formatDays(supplies.SICK_DAYS_UNTREATED)}.`,
    },
    {
      label: 'З ліками',
      text: `Помирає ${share(supplies.DEATH_SHARE_TREATED)}, решта встає за ${formatDays(supplies.SICK_DAYS_TREATED)}.`,
    },
    {
      label: 'Навички',
      text: '«Чистий трюм» зменшує кількість хворих, «Океанський штурман» відсуває цингу.',
    },
    { label: 'Лікар', text: `З ним помирає на ${share(crew.SURGEON_DEATH_CUT)} менше хворих, а решта встає раніше.` },
  ],
  pirates: [
    {
      label: 'Погоня',
      text: `Побачивши тебе, пірат кидається навздогін у ${share(battle.SPOT_CHANCE)} випадків. Кидає погоню через ${formatDays(battle.CHASE_DAYS)} або коли відстане на ${battle.LOST_SIGHT} миль.`,
    },
    {
      label: 'Перепочинок',
      text: `Після зустрічі ${formatDays(battle.QUIET_DAYS)} тебе ніхто не чіпає.`,
    },
    {
      label: 'Втеча',
      text: `Шанс від ${share(battle.FLEE_BOUNDS.min)} до ${share(battle.FLEE_BOUNDS.max)}: важать різниця швидкостей і штурман.`,
    },
    {
      label: 'Данина',
      text: `Не менше ${battle.TRIBUTE_FLOOR} і не більше ${formatAmount(battle.TRIBUTE_CAP)} дукатів. Чого не вистачить грошима, візьмуть товаром.`,
    },
    {
      label: 'Після поразки',
      text: 'Потоплений або захоплений пірат повертається з новим кораблем за місяць-півтора.',
    },
  ],
  navies: [
    {
      label: 'Проти піратів',
      text: `Чують про пірата за ${battle.NAVY_SIGHT} миль і женуться до ${formatDays(battle.NAVY_CHASE_DAYS)}. Перемогти може будь-хто з них.`,
    },
    {
      label: 'Як зняти розшук',
      text: 'Дочекатися кінця строку, заплатити штраф при зустрічі або купити королівське помилування.',
    },
    {
      label: 'Контрабанда',
      text: 'Вартові кораблі Іспанії оглядають і тих, хто везе незаконний товар.',
    },
  ],
  arrest: [
    {
      label: 'Що можна зробити',
      text: `Втекти, битися, здатися або заплатити штраф. Після штрафу ескадра дає спокій на ${formatDays(battle.ARREST_FINE_DAYS)}, але репутація не поліпшиться.`,
    },
    {
      label: 'Звідки приходять',
      text: `Ескадра чує про тебе за ${battle.ARREST_SIGHT} миль і женеться до ${formatDays(battle.ARREST_CHASE_DAYS)}.`,
    },
    {
      label: 'Після в’язниці',
      text: `Репутація з цією країною стане −${Math.abs(STANDING_AFTER_PRISON)}, і розшук знімуть.`,
    },
    {
      label: 'Який той хой',
      text: `Корпус цілий на ${share(OLD_HOY_HULL)}, їжі на ${formatDays(OLD_HOY_FOOD_DAYS)}. Бракує грошей, віддаси скільки є.`,
    },
  ],
  battle: [
    {
      label: 'Перезарядка',
      text: `${live.RELOAD_SECONDS} секунд, якщо на гармату є ${live.MEN_PER_GUN} матроси. З малою командою до ${formatPrice(live.RELOAD_SLOWEST)} раза довше.`,
    },
    {
      label: 'Дальність',
      text: `Ядра б’ють на повну відстань, ланцюги на ${share(live.SHOT_REACH.chain)}, картеч на ${share(live.SHOT_REACH.grape)}.`,
    },
    {
      label: 'Офіцер на борту',
      text: `Перезарядка −${share(crew.LIEUTENANT_RELOAD_CUT)}, розкид −${share(crew.LIEUTENANT_SPREAD_CUT)}, поворот +${share(crew.LIEUTENANT_HELM_BONUS)}.`,
    },
    {
      label: 'Команда ворога',
      text: `Капітани чужих кораблів теж беруть офіцера, штурмана й лікаря, на рівнях ${MATE_LEVELS.join(', ')}. Перед боєм видно, хто в них на борту.`,
    },
    {
      label: 'Ремонт',
      text: `${live.REPAIR_SECONDS} секунд, корпус +${share(battle.REPAIR_HULL_SHARE)}, вітрила +${share(battle.REPAIR_RIGGING)}. За бій ${battle.REPAIR_LIMIT} рази.`,
    },
    {
      label: 'Ремонт на верфі',
      text: `Корабель стоїть у доку. Торкнись пробоїни, і майстер поставить одну дошку, десяту частину корпусу. Увесь корпус коштує ${share(FULL_REPAIR_SHARE)} ціни корабля.`,
    },
    {
      label: 'Хто як воює',
      text: 'Пірат лізе впритул, військовий б’є здалеку, торговець тікає. Побиті пірати й торговці виходять з бою, військові ніколи.',
    },
    {
      label: 'Гармати',
      text: `На верфі торкнись порожнього порту в борту, і гармата стане на місце. Трюму не займає. Торкнись гармати, і верф викупить її за ${share(CANNON_BUYBACK_SHARE)} від ${CANNON_PRICE} дукатів.`,
    },
    {
      label: 'Кінець бою',
      text: 'Потоплення, захоплення, втеча або нічия, якщо кораблі розійшлися чи бій затягся.',
    },
  ],
  boarding: [
    {
      label: 'Здоров’я й сила',
      text: `У матроса близько ${deck.SAILOR.hp} здоров’я. Люди трохи різняться, тож двох однакових немає.`,
    },
    {
      label: 'Рух',
      text: `${deck.MOVE_SQUARES.least}–${deck.MOVE_SQUARES.most} клітинки за хід. Щогли й вантаж треба обходити.`,
    },
    { label: 'Укриття', text: `Знижує влучність на ${share(deck.COVER)}.` },
    { label: 'Захист', text: `Боєць в обороні отримує лише ${share(deck.GUARD)} шкоди від удару.` },
    {
      label: 'Критичний удар',
      text: `Шанс ${share(deck.CRITICAL.chance)}, шкода ×${deck.CRITICAL.factor}.`,
    },
    { label: 'Лікар', text: `Щораунду лікує найбільш побитий загін: до ${share(crew.SURGEON_HEAL)} здоров’я всієї команди. Буває і в ворога.` },
    {
      label: 'Коли здаються',
      text: `Втратили ${share(deck.SURRENDER.lost)} людей і лишилося менше ${share(deck.SURRENDER.outnumbered)} від кількості ворогів.`,
    },
  ],
  prizes: [
    {
      label: 'Захоплений корабель',
      text: `Гаманець у ${formatPrice(battle.CAPTURE_GOLD_FACTOR)} раза повніший, а також увесь вантаж або припаси.`,
    },
    {
      label: 'Потоплений торговець',
      text: `З води виловиш лише ${share(battle.SUNK_CARGO_SHARE)} вантажу.`,
    },
    {
      label: 'Як узяти на буксир',
      text: `Після перемоги познач корабель у розділі «Трофеї». Разом можна вести до ${prizes.TOW_LIMIT}. Кого не візьмеш, підпалять.`,
    },
    {
      label: 'Хід із призом',
      text: `З одним ${share(prizes.TOW_SPEED[1])} швидкості, з двома ${share(prizes.TOW_SPEED[2])}.`,
    },
    {
      label: 'Продаж',
      text: 'Призовий суд купить його сам, щойно зайдеш у будь-який порт. Що ціліший корпус, то більше дадуть.',
    },
    {
      label: 'Якщо треба тікати',
      text: 'Буксир можна кинути в морі. Корабель тоді пропаде, зате хід повернеться.',
    },
    { label: 'Після поразки', text: 'Програв бій, і кораблі, захоплені в ньому, теж утрачено.' },
    {
      label: 'На ремонт',
      text: `Теслі беруть ${share(prizes.PRIZE_REPAIR_SHARE)} міцності його корпусу. За бій латають один раз.`,
    },
    {
      label: 'Супровід і ескадри',
      text: `За гармату потопленого супровідника ${prizes.ESCORT_GOLD_PER_GUN.sunk} дукатів, захопленого ${prizes.ESCORT_GOLD_PER_GUN.captured}. За всю ескадру ще ${range(prizes.SQUADRON_CHEST)}.`,
    },
  ],
  regatta: [
    {
      label: 'Коли починається',
      text: 'Тиждень регати триває з понеділка до неділі й змінюється опівночі за Гринвічем. Незакінчений заїзд минулого тижня згоряє, а найкращий результат лишається в гавані.',
    },
    {
      label: 'Чого немає',
      text: 'Піратів, уламків, морських див, верфі з новими кораблями, гармат, банку, доручень і майстерень. Навички, рівень і реліквії теж не діють.',
    },
    {
      label: 'Шторм',
      text: 'Штормує той самий день у тому самому морі. З ним упорається команда, без штурвала.',
    },
    {
      label: 'Твоє плавання',
      text: 'Регата нічого не змінює в основній грі: ні грошей, ні днів, ні досвіду. Вийти можна будь-коли, заїзд чекатиме до кінця тижня.',
    },
    // Told only where the game is built with a shared table.
    ...(regattaClient
      ? [
          {
            label: 'Спільна таблиця',
            text: 'Запишися під будь-яким ім’ям, і твої заїзди стануть поруч із чужими. Кожен заїзд повторює сервер, тож рахунок не підробити. Без зв’язку заїзд чекає й надсилається пізніше, до кінця тижня. Табличка на карті тоді порівнює тебе з лідером. Вийти з таблиці можна будь-коли: ім’я й заїзди зникнуть.',
          },
        ]
      : []),
    {
      label: 'Табличка на карті',
      text: `Показує, скільки днів лишилося, твої статки й скільки мала цього дня твоя найкраща спроба. Після ${regatta.RACE_DAYS}-го дня заїзд закінчується сам, де б не був корабель.`,
    },
  ],
  'great-fleets': [
    { label: 'Рік у грі', text: '365 днів, рахуючи від першого дня твоєї гри.' },
    {
      label: 'Порожніми не ходять',
      text: 'Скарби везуть в один бік, назад повертаються зі звичайним товаром.',
    },
  ],
}

/** A hand-written article with its small print put in. */
export const withDetails = (draft: Draft): Article => ({
  ...draft,
  details: draft.details ?? DETAILS[draft.id] ?? [],
})
