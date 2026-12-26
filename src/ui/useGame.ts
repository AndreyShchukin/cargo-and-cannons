import type { AchievementId } from '../data/achievements.ts'
import type { TowerEndingId } from '../data/endings.ts'
import { raiseFlag, sellToDealer, signKingsLetter, takeTomeShip } from '../state/endings.ts'
import { claimAllRewards, claimReward, noteAchievements } from '../state/achievements.ts'
import {
  leaveTableHere,
  matchHere,
  playHere,
  rivalPlaysHere,
  sitDownHere,
  moveHere,
  grabHere,
  shootHere,
  takeFavourHere,
  tossHere,
  type SitDownError,
} from '../state/tavernGames.ts'
import type { TavernGameActions } from './tavernGame/GameCorner.tsx'
import { smugglingReceipt } from './marketTrade.ts'
import { PARDON_PRICE } from '../data/pardon.ts'
import type { LicenceError } from '../engine/licences.ts'
import { isOpenOcean } from '../engine/openSea.ts'
import type { DepotError } from '../engine/depot.ts'
import { TOWN_CLASS_NAMES, type TownChange } from '../engine/towns.ts'
import { music } from '../audio/music.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { browserStorage, saveGame } from '../state/save.ts'
import { noteRaceAction, raceMidDay } from '../state/regatta.ts'
import { saveRace } from '../state/regattaBook.ts'
import { useRaceCommands } from './regatta/useRaceCommands.ts'
import { errandReport, type ErrandReport } from './errandReport.ts'
import {
  finishKraken,
  holdCourse,
  leaveKraken,
  turnFromKraken,
  type KrakenOutcome,
} from '../state/kraken.ts'
import {
  diveHere,
  finishDive,
  dropGalleon,
  leaveGalleon,
  moorHere,
  payDiverHere,
} from '../state/galleon.ts'
import {
  endWhale,
  finishLanding,
  landOnWhale,
  passWhale,
  sellAmbergrisHere,
} from '../state/whale.ts'
import { isWreckPoint, type DiveOutcome } from '../engine/galleon.ts'
import { WRECK_SITES } from '../data/galleon.ts'
import type { Landing } from '../engine/whale.ts'
import {
  boardDutchman,
  breakSeal,
  deliverLetters,
  dropLetters,
  finishBoarding,
  keepSeals,
  passDutchman,
  stowLetters,
} from '../state/dutchman.ts'
import { isDutchmanNear, type Boarding } from '../engine/dutchman.ts'
import { whereabouts } from './treasure/treasureText.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import type { CommandError } from '../engine/titles.ts'
import { addSpoiled, hasSpoiled, type Spoiled } from '../engine/spoilage.ts'
import { PORT_FROM, PORTS, portOf, portTo } from '../data/ports.ts'
import { listGoods } from './island/islandText.ts'
import { WAREHOUSE_LEVELS, WORKSHOP_IDS, WORKSHOPS, type WorkshopId } from '../data/workshops.ts'
import type {
  BuyWorkshopError,
  ProductionReport,
  StorageError,
  UpgradeWorkshopError,
  WarehouseError,
} from '../engine/production.ts'
import type { TradeError } from '../engine/trade.ts'
import { chargesOf, foodDays, medicineOf, type StoresError } from '../engine/supplies.ts'
import { FOOD_WARNING_DAYS } from '../data/supplies.ts'
import type { PropertyError } from '../engine/realEstate.ts'
import {
  dismissSteward,
  setSendToBank,
  setStandingOrder,
  type StandingOrder,
  type StewardError,
} from '../engine/stewards.ts'
import { MANORS, manorYield } from '../data/realEstate.ts'
import type { RumourError } from '../engine/rumours.ts'
import type { FarePaid, PassageError } from '../engine/passengers.ts'
import { levelOf, rationFactorOf } from '../engine/career.ts'
import { record } from '../engine/ledger.ts'
import type { SkillId } from '../data/skills.ts'
import {
  CONTRACT_MIN_HOLD,
  type Errand,
  type ErrandError,
  type ErrandResult,
} from '../engine/errands.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { isFullTeam, type CrewError } from '../engine/crew.ts'
import { isLuckyEvent, type SeaEvent } from '../engine/events.ts'
import type { StormRun } from '../engine/stormGame.ts'
import { finishStorm, takeHelm, trustCrew, type Weathered } from '../state/storm.ts'
import { isIslandPoint, type IslandEvent } from '../engine/island.ts'
import {
  canLandOnIsland,
  giveGrain,
  giveToBuilding,
  landOnIsland,
  readLetter,
  takeWreckWood,
} from '../state/island.ts'
import type { BuildingId } from '../data/island.ts'
import type { BoatChoice, MarketGoodId } from '../data/village.ts'
import { tidyName } from '../engine/village.ts'
import {
  boardSettlers,
  buyCatch,
  decideBoat,
  buyHospitalChests,
  foundCity,
  foundPort,
  foundTown,
  moveSavings,
  foundVillage,
  repairInTown,
  loadBarrels,
  meetRequest,
  mendHull,
  sellInVillage,
  signSailors,
} from '../state/village.ts'
import { answerKruk, buyPlunder, payPieter, raidersNow } from '../state/raiders.ts'
import type { KrukAnswer } from '../engine/raiders.ts'
import { newsOf } from '../engine/island.ts'
import type { FalseTrailId, SaldanaAnswer } from '../data/saldana.ts'
import type { CrownId } from '../data/freeCity.ts'
import { getSeal, writeToCrown } from '../state/freeCity.ts'
import {
  burnKingsLetter,
  lightFalseLights,
  meetSquadron,
  raiseSeals,
  strikeBell,
} from '../state/bellNight.ts'
import { giveQuarterWood, readPage, takeFind, takePage } from '../state/oldQuarter.ts'
import type { JournalPageId, QuarterPlaceId } from '../data/oldQuarter.ts'
import { answerSaldana, expelSpy, layFalseTrail } from '../state/saldana.ts'
import { buyFromMerchant, decideLamp, tellTale } from '../state/secrecy.ts'
import type { Berth, Lamp } from '../engine/secrecy.ts'
import { OFFICERS, TEAM_BONUS, type OfficerRole } from '../data/crew.ts'
import type { CannonError, RepairError, ShipyardError } from '../engine/shipyard.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import type { PortId } from '../data/ports.ts'
import {
  tradeRightHere,
  type AtSeaError,
  buyGoods,
  buyGoodsToStore,
  buyLicenceHere,
  buyPardonHere,
  makeAmendsHere,
  type AmendsError,
  sellGoodsFromStore,
  type DepotOutcome,
  buyWorkshopHere,
  buyWarehouseHere,
  hireStewardHere,
  manageHere,
  buyHouseHere,
  buyManorHere,
  collectRentHere,
  upgradeWorkshopHere,
  dockedPort,
  upgradeWarehouseHere,
  hearRumour,
  boardPassengersHere,
  learnSkillHere,
  supplyErrandHere,
  takeErrandHere,
  hireSailorsHere,
  dismissSailorsHere,
  hireOfficerHere,
  dismissOfficerHere,
  type CrewOutcome,
  type EncounterOutcome,
  fleeEncounter,
  payOffEncounter,
  fightEncounter,
  finishLiveBattle,
  surrenderEncounter,
  buyOldHoy,
  closeEncounter,
  repairWithTrophies,
  cutTow,
  type PrizeSale,
  buyShipHere,
  buyCannonsHere,
  buyChargesHere,
  buyMedicineHere,
  buyProvisionsHere,
  fillStoresHere,
  type StoresOutcome,
  sellCannonsHere,
  repairHere,
  type RefitOutcome,
  collectShipHere,
  orderShipHere,
  type ShipyardOutcome,
  passDay,
  storeGoodsHere,
  takeGoodsHere,
  type EstateOutcome,
  dropAnchor,
  sailDay,
  sailTo,
  setCourse,
  shipPosition,
  sellGoods,
  type GameState,
  type LiveOutcome,
  type Location,
  type MidDay,
  type TradeOutcome,
  type SetCourseError,
  milesToday,
  attackShip,
  CHASE_STEPS_PER_DAY,
  closeOnQuarry,
  type AttackError,
  type ChaseEnd,
  depositHere,
  signDepositHere,
  withdrawHere,
  borrowHere,
  repayHere,
  type BankOutcome,
  type BankHereError,
  tributeFor,
  contrabandAboard,
} from '../state/game.ts'
import {
  armConvoyHere,
  buyConvoyShipHere,
  collectOrderForConvoyHere,
  hireConvoyCaptainHere,
  settleConvoyShipHere,
  setConvoyOrderFor,
  setConvoyRouteFor,
  setConvoySupplyFor,
  type ConvoyOutcome,
} from '../state/game.ts'
import type {
  ConvoyDelivery,
  ConvoyError,
  ConvoyOrder,
  ConvoyRaid,
  ConvoyRoute,
  Promotion,
  SoldConvoyShip,
} from '../engine/convoys.ts'
import type { BankError } from '../engine/bank.ts'
import { daysToDue, loanDue, loansOf, owedOn, payoutOf } from '../engine/bank.ts'
import { bankingNotice, formatRate } from './bankText.ts'
import type { Seizure } from '../engine/debt.ts'
import { WARN_DAYS } from '../data/bank.ts'
import { NPCS, type NpcId } from '../data/fleet.ts'
import { battleNews } from './map/fleetView.ts'
import type { Spoils } from '../engine/battle.ts'
import { project } from './map/projection.ts'
import { isInSight, sightRadiusFor } from './map/sight.ts'
import { addReports, rebuildDoneDay, warehouseCapacityIn } from '../engine/production.ts'
import { useSeaClock } from './useSeaClock.ts'
import { RELICS, type RelicId } from '../data/relics.ts'
import type { PartyId } from '../data/treasure.ts'
import { boardHere, digHere, dropMap, landHere, payPilotHere, sellRelicHere } from '../state/treasure.ts'
import type { OfferKind } from '../data/bar.ts'
import { collectWager, takeBarOffer, wagerWonHere, type BarError } from '../state/bar.ts'
import { dealNotice } from './bar/dealNotice.ts'
import { milesLeft } from '../engine/voyage.ts'
import {
  formatAmount,
  formatDays,
  formatDucats,
  formatPeople,
  formatSignedDucats,
} from './format.ts'

export type Notice = { tone: 'info' | 'profit' | 'loss' | 'error'; text: string; warning?: string }

const BAR_ERROR_TEXT: Record<BarError, string> = {
  'no-offer': 'Цей гість уже пішов.',
  'not-enough-gold': 'Бракує дукатів.',
  'not-enough-hold-space': 'У трюмі мало місця на цей товар.',
}

const BAR_DEAL_LABELS: Record<OfferKind, string> = {
  tip: 'наводка писаря',
  wager: 'заклад на рейс',
  lot: 'товар із рук',
}

const LICENCE_ERROR_TEXT: Record<LicenceError | AtSeaError, string> = {
  'not-colony': 'Ліцензію видають лише в іспанських колоніях.',
  'not-enough-gold': 'Бракує дукатів на ліцензію.',
  'at-sea': 'Ліцензію купують у порту.',
}

const AMENDS_ERROR_TEXT: Record<AmendsError | AtSeaError, string> = {
  'not-in-bad-standing': 'Тут до тебе й так ставляться без зла: викуповувати нічого.',
  'not-wanted': 'Тебе ніхто не розшукує: помилування не потрібне.',
  'not-enough-gold': 'Канцелярія в борг не працює: не вистачає грошей.',
  'at-sea': 'Канцелярія губернатора є лише в порту.',
}

const TRADE_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'not-enough-gold': 'Не вистачає грошей.',
  'not-enough-hold-space': 'У трюмі немає стільки місця.',
  'not-enough-stock': 'У порту немає стільки товару.',
  'not-enough-cargo': 'У трюмі немає стільки товару.',
  'at-sea': 'Торгувати можна лише в порту.',
} as const satisfies Record<TradeError | AtSeaError, string>

const BUY_WORKSHOP_ERROR_TEXT = {
  'wrong-port': 'Цю майстерню можна купити лише в її порту.',
  'already-owned': 'Ця майстерня вже твоя.',
  'not-trusted': 'Ворожа країна не продасть тобі майстерню.',
  'not-friendly': 'Таку майстерню продають лише другові країни.',
  'level-too-low': 'Для такої майстерні потрібен вищий рівень капітана.',
  'not-enough-gold': 'Не вистачає грошей на майстерню.',
  'at-sea': 'Майстерню можна купити лише в порту.',
} as const satisfies Record<BuyWorkshopError | AtSeaError, string>

const RUMOUR_ERROR_TEXT = {
  'no-such-sailors': 'Моряків звідти сьогодні в таверні немає.',
  'already-known': 'Ці новини ти вже чув сьогодні.',
  'not-enough-gold': 'Не вистачає грошей, щоб пригостити моряків.',
  'at-sea': 'Таверна є лише в порту.',
} as const satisfies Record<RumourError | AtSeaError, string>

const SIT_DOWN_ERROR_TEXT = {
  'no-game': 'У цій таверні ні в що не грають.',
  'bad-stake': 'На таку ставку тут не грають.',
  'not-enough-gold': 'Не вистачає грошей на ставку.',
  'purse-empty': 'Моряки сьогодні вже програли все, що мали.',
  'at-sea': 'Таверна є лише в порту.',
} as const satisfies Record<SitDownError | AtSeaError, string>

/** Stakes and winnings in the account book. */
const GAME_LABEL = 'Таверна: гра з моряками'

const PASSAGE_ERROR_TEXT = {
  'no-such-offer': 'Цих мандрівників у таверні вже немає.',
  'already-aboard': 'Вони вже на борту.',
  'not-enough-hold-space': 'У трюмі не вистачає місця для всіх.',
  'at-sea': 'Пасажирів беруть лише в порту.',
} as const satisfies Record<PassageError | AtSeaError, string>

const ERRAND_ERROR_TEXT = {
  'no-such-errand': 'Цього доручення вже немає.',
  'already-taken': 'Це доручення ти вже взяв.',
  'too-many-errands': 'Більше двох доручень водночас не дають.',
  hostile: 'Влада цієї країни тобі не довіряє і доручень не дає.',
  'not-enough-hold-space': 'У трюмі не вистачає місця для казенного вантажу.',
  'not-enough-goods': 'У трюмі немає стільки товару.',
  'needs-voyage': 'Товар треба привезти: спершу вийди в море і повернись.',
  'hold-too-small': `Великий підряд дають лише кораблям із трюмом від ${CONTRACT_MIN_HOLD}.`,
  'at-sea': 'Доручення дають лише в порту.',
} as const satisfies Record<ErrandError | AtSeaError, string>

/** «депеша до Генуї», «казенний вантаж до Лондона», «сіль для Бергена». */
export const errandName = (errand: Errand): string => {
  switch (errand.kind) {
    case 'dispatch':
      return `депеша ${portTo(errand.to)}`
    case 'cargo':
      return `казенний вантаж ${portTo(errand.to)}`
    case 'supply':
      return `${GOODS[errand.goodId].name.toLowerCase()} для ${portOf(errand.from)}`
    case 'contract':
      return `великий підряд: ${GOODS[errand.goodId].name.toLowerCase()} для ${portOf(errand.from)}`
    case 'hunt':
      return `пірат ${NPCS[errand.target].name.replace(/^[^«]*/, '')}`
  }
}

const describeDelivered = (results: readonly ErrandResult[] | undefined): string =>
  results && results.length > 0
    ? ` Доручення виконано: ${results.map(({ errand }) => errandName(errand)).join(', ')}. Отримано ${formatDucats(results.reduce((sum, each) => sum + each.gold, 0))}.`
    : ''

const describeLapsed = (results: readonly ErrandResult[] | undefined): string => {
  if (!results || results.length === 0) return ''
  const countries = [...new Set(results.map(({ errand }) => STATES[PORT_STATE[errand.from]].name))]
  const paid = -results.reduce((sum, each) => sum + each.gold, 0)
  return ` Строк вийшов: ${results.map(({ errand }) => errandName(errand)).join(', ')}. Репутація впала (${countries.join(', ')}).${
    paid > 0 ? ` За втрачений казенний вантаж стягнули ${formatDucats(paid)}.` : ''
  }`
}

/** A sum with its own line in the account book. */
type Part = readonly [label: string, amount: number]

/** What a day costs: wages, upkeep and interest, and whatever else has no line of its own. */
const DAY_COSTS = 'Щоденні витрати'

const sumOf = (results: readonly { gold: number }[]): number =>
  results.reduce((sum, each) => sum + each.gold, 0)

/** The sums a day or a passage brings that deserve their own lines. */
const FARES = 'Пасажири: плата'
const REWARDS = 'Доручення: винагорода'

/**
 * The sum the player should hear clink: a deal they made, or money paid to
 * them on arrival (fares, rewards). Daily wages and upkeep stay silent.
 */
export const coinsHeard = (label: string, change: number, parts: readonly Part[]): number => {
  if (label !== DAY_COSTS) return change
  return parts
    .filter(([part]) => part === FARES || part === REWARDS)
    .reduce((sum, [, amount]) => sum + amount, 0)
}

const dayParts = (day: {
  seized?: Seizure | undefined
  fares?: readonly FarePaid[] | undefined
  delivered?: readonly ErrandResult[] | undefined
  lapsed?: readonly ErrandResult[] | undefined
  convoyIncome?: number | undefined
  salvaged?: readonly Spoils[] | undefined
  prizesSold?: readonly PrizeSale[] | undefined
  dues?: number | undefined
}): Part[] => [
  ...(day.dues ? [['Портовий збір', -day.dues] as const] : []),
  ...(day.prizesSold
    ? [['Трофеї: продаж', day.prizesSold.reduce((sum, { gold }) => sum + gold, 0)] as const]
    : []),
  ...(day.salvaged?.some(({ gold }) => gold > 0)
    ? [['Уламки', day.salvaged.reduce((sum, { gold }) => sum + gold, 0)] as const]
    : []),
  ...(day.convoyIncome ? [['Конвої', day.convoyIncome] as const] : []),
  ...(day.fares ? [[FARES, day.fares.reduce((sum, each) => sum + each.paid, 0)] as const] : []),
  ...(day.delivered ? [[REWARDS, sumOf(day.delivered)] as const] : []),
  ...(day.lapsed ? [['Доручення: стягнення', sumOf(day.lapsed)] as const] : []),
  ...(day.seized
    ? [['Банк стягнув борг', (day.seized.ship?.change ?? 0) - day.seized.purse] as const]
    : []),
]

/** The prizes the court bought on arrival, for the arrival notice. */
const describePrizeSales = (sold: readonly PrizeSale[] | undefined): string =>
  sold && sold.length > 0
    ? ` Призовий суд купив ${sold.map(({ prize, gold }) => `${prize.name} за ${formatDucats(gold)}`).join(' і ')}.`
    : ''

/** Who went ashore and what they paid, for the arrival notice. */
const describeFares = (fares: readonly FarePaid[] | undefined): string => {
  if (!fares || fares.length === 0) return ''
  const total = fares.reduce((sum, each) => sum + each.paid, 0)
  const people = fares.reduce((sum, each) => sum + each.passage.count, 0)
  const late = fares.some((each) => each.daysLate > 0)
  const standing = fares.reduce((sum, each) => sum + (each.standing ?? 0), 0)
  return ` Пасажири (${formatAmount(people)}) зійшли на берег і заплатили ${formatDucats(total)}${
    late ? ', менше, бо запізнились' : ''
  }${standing > 0 ? `; репутація +${standing}` : ''}.`
}

const COMMAND_ERROR_TEXT = {
  'rank-too-low': 'Такий корабель доручають лише капітанові вищого звання.',
  'no-patent': 'Без патенту корони галеон не будують: стань другом цієї держави.',
} as const satisfies Record<CommandError, string>

const CONVOY_ERROR_TEXT = {
  'too-many': 'Більше конвоїв не втримати: ще один корабель дозволять із наступним званням.',
  'not-in-stock': 'Цього корабля вже немає на верфі.',
  'not-enough-gold': 'Не вистачає грошей.',
  'no-ship-here': 'Тут немає твого корабля без капітана.',
  'nobody-here': 'Сьогодні тут нікого немає.',
  'has-captain': 'У корабля вже є капітан.',
  'cargo-aboard': 'Спершу хай капітан продасть вантаж.',
  'no-gun-ports': 'Усі гарматні порти вже зайняті.',
  'no-captain': 'У корабля немає капітана.',
  'no-order-here': 'Замовлений корабель стоїть на іншій верфі.',
  'not-ready': 'Корабель ще не добудували.',
  'at-sea': 'Це можна лише в порту.',
  ...COMMAND_ERROR_TEXT,
} as const satisfies Record<ConvoyError | CommandError | 'at-sea', string>

const SHIPYARD_ERROR_TEXT = {
  'not-sold-here': 'Ця верф такого корабля не будує.',
  'not-in-stock': 'Цього корабля вже немає на верфі.',
  'cargo-does-not-fit':
    'Твій вантаж не влізе в трюм нового корабля. Спершу продай або вивантаж частину.',
  'not-enough-gold': 'Не вистачає грошей.',
  'order-pending': 'У тебе вже є замовлення. Одне за раз.',
  'no-order-here': 'Тут у тебе немає замовлення.',
  'not-ready': 'Корабель ще будують.',
  'at-sea': 'Верф є лише в порту.',
  ...COMMAND_ERROR_TEXT,
} as const satisfies Record<ShipyardError | CommandError | AtSeaError, string>

const REFIT_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'no-free-gun-ports': 'Усі гарматні порти вже зайняті.',
  'not-enough-cannons': 'Стільки гармат на борту немає.',
  'not-enough-gold': 'Не вистачає грошей.',
  'hull-sound': 'Корпус цілий, лагодити нічого.',
  'at-sea': 'Верф є лише в порту.',
} as const satisfies Record<CannonError | RepairError | AtSeaError, string>

const CREW_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'no-berths': 'На кораблі немає стільки вільних місць для матросів.',
  'no-sailors-left': 'Стільки охочих у таверні сьогодні немає.',
  'not-enough-sailors': 'Стільки матросів на борту немає.',
  'not-enough-gold': 'Не вистачає грошей.',
  'no-such-officer': 'Такої людини тут немає.',
  'already-aboard': 'Така людина у тебе вже є.',
  'at-sea': 'Таверна є лише в порту.',
} as const satisfies Record<CrewError | AtSeaError, string>

const BANK_ERROR_TEXT = {
  'invalid-amount': 'Вкажи суму: ціле число більше нуля.',
  'not-enough-gold': 'Не вистачає грошей у гаманці.',
  'not-enough-deposit': 'На зберіганні немає стільки.',
  'over-limit': 'Стільки банк не позичить: борг не може бути більшим за половину майна.',
  'too-small': 'Банк не пише договорів менших за 100 дукатів.',
  'too-many': 'Забагато відкритих договорів: дочекайся кінця одного з них.',
  moratorium: 'Банк оголосив мораторій і цього сезону вкладів не приймає.',
  'bad-term': 'Такого терміну банк не пише.',
  'no-loan': 'Такої позики немає.',
  'no-bank': 'У цьому порту банку немає.',
  'at-sea': 'Банк є лише в порту.',
} as const satisfies Record<BankError | BankHereError, string>

/** What the bank's men took, in the order they took it. */
export const describeSeizure = (seized: Seizure): string => {
  const parts = [
    seized.deposit > 0 && `зі зберігання ${formatDucats(seized.deposit)}`,
    seized.contracts > 0 && `розірвані вклади ${formatDucats(seized.contracts)}`,
    seized.purse > 0 && `з гаманця ${formatDucats(seized.purse)}`,
    seized.goods.length > 0 &&
      `товар: ${seized.goods.map(({ goodId, quantity }) => `${GOODS[goodId].name.toLowerCase()} ${formatAmount(quantity)} од.`).join(', ')}`,
    seized.workshops.length > 0 &&
      `${seized.workshops.map((id) => WORKSHOPS[id].name.toLowerCase()).join(', ')}`,
    seized.ship &&
      `корабель (${SHIP_TYPES[seized.ship.type].name.toLowerCase()}) продано з торгів, тобі дали старий гой${seized.ship.change > 0 ? ` і ${formatDucats(seized.ship.change)} решти` : ''}`,
  ].filter(Boolean)
  const forgiven =
    seized.forgiven > 0 ? ` Решту боргу, ${formatDucats(seized.forgiven)}, банк списав.` : ''
  return `Люди банку прийшли по борг ${formatDucats(seized.debt)} і забрали: ${parts.join('; ')}.${forgiven}`
}

/** A line for the arrival notice while a loan is close to due or late. */
const loanReminder = (state: GameState): string => {
  const left = daysToDue(state.bank, state.day)
  if (left === undefined || left > WARN_DAYS) return ''
  const owed = formatDucats(loanDue(state.bank))
  return left >= 0
    ? ` Банк нагадує: борг ${owed} повернути за ${formatDays(left)}.`
    : ` Борг ${owed} прострочено на ${formatDays(-left)}!`
}

const hungerNotice = (starved: number): Notice => ({
  tone: 'error',
  text: `Провізія скінчилась: від голоду втрачено ${formatAmount(starved)} матр. Поповни запаси в найближчому порту.`,
})

/** The day the food left falls to the warning mark, so the warning comes once. */
const isFoodRunningOut = (before: GameState, after: GameState): boolean =>
  foodDays(after.stores, after.crew, rationFactorOf(after.career)) <= FOOD_WARNING_DAYS &&
  foodDays(before.stores, before.crew, rationFactorOf(before.career)) > FOOD_WARNING_DAYS

const STORES_ERROR_TEXT = {
  'invalid-quantity': 'Скільки бочок?',
  'store-full': 'Комора повна.',
  'not-enough-gold': 'Не вистачає грошей на припаси.',
  'at-sea': 'Припаси купують лише в порту.',
} as const satisfies Record<StoresError | 'at-sea', string>

const desertionNotice = (deserted: number): Notice => ({
  tone: 'loss',
  text: `Платні немає: ${formatAmount(deserted)} матр. зійшли на берег, а помічники пішли.`,
})

const STEWARD_ERROR_TEXT = {
  'nobody-here': 'Сьогодні тут ніхто не шукає місця управителя.',
  'already-hired': 'У цьому місті в тебе вже є управитель.',
  'nothing-to-manage': 'Йому нічим керувати: купи тут склад або дім.',
  'not-enough-gold': 'Не вистачає дукатів на аванс.',
  'at-sea': 'Управителя наймають лише в порту.',
} as const satisfies Record<StewardError | AtSeaError, string>

const PROPERTY_ERROR_TEXT = {
  'max-houses': 'Більше домів у цьому місті тобі не продадуть.',
  'already-owned': 'Ця земля вже твоя.',
  'not-trusted': 'Влада цієї країни тобі не довіряє й нічого не продасть.',
  'not-friendly': 'Землю продають лише другові країни: потрібна репутація від +25.',
  'no-warehouse': 'Спершу купи склад у цьому порту: врожай везуть туди.',
  'not-enough-gold': 'Не вистачає дукатів.',
  'at-sea': 'Нерухомість купують лише в порту.',
} as const satisfies Record<PropertyError | AtSeaError, string>

const UPGRADE_ERROR_TEXT = {
  'wrong-port': 'Ця майстерня в іншому порту.',
  'not-owned': 'Спершу купи майстерню.',
  'max-level': 'Майстерня вже найбільша.',
  'already-rebuilding': 'Будівельники вже працюють.',
  'not-enough-gold': 'Не вистачає дукатів.',
  'at-sea': 'Перебудову замовляють лише в порту.',
} as const satisfies Record<UpgradeWorkshopError | AtSeaError, string>

const WAREHOUSE_ERROR_TEXT = {
  'already-owned': 'Склад у цьому порту в тебе вже є.',
  'no-warehouse': 'Спершу купи склад у цьому порту.',
  'max-level': 'Склад уже найбільший.',
  'not-enough-gold': 'Не вистачає дукатів.',
  'at-sea': 'Склад купують лише в порту.',
} as const satisfies Record<WarehouseError | AtSeaError, string>

const STORAGE_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'no-warehouse': 'У цьому порту в тебе немає складу.',
  'not-enough-cargo': 'У трюмі немає стільки товару.',
  'not-enough-warehouse-space': 'На складі немає стільки місця.',
  'not-enough-stored': 'На складі немає стільки товару.',
  'not-enough-hold-space': 'У трюмі немає стільки місця.',
  'at-sea': 'Склад доступний лише в порту.',
} as const satisfies Record<StorageError | AtSeaError, string>

const DEPOT_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'not-enough-gold': 'Не вистачає грошей (разом із платою носіям).',
  'not-enough-stock': 'У порту немає стільки товару.',
  'no-warehouse': 'У цьому порту в тебе немає складу.',
  'not-enough-warehouse-space': 'На складі немає стільки місця.',
  'not-enough-stored': 'На складі немає стільки товару.',
  'at-sea': 'Торгувати можна лише в порту.',
} as const satisfies Record<DepotError | AtSeaError, string>

/** «Винокурня зробила 10 од. бренді», or undefined when nothing was made. */
export const describeProduction = (made: ProductionReport): string | undefined => {
  const parts = WORKSHOP_IDS.flatMap((workshopId) => {
    const units = made[workshopId]
    if (!units) return []
    const workshop = WORKSHOPS[workshopId]
    return [`${workshop.name} зробила ${formatAmount(units)} од. «${GOODS[workshop.output].name}»`]
  })
  return parts.length > 0 ? parts.join('; ') : undefined
}

const buyNotice = (goodId: GoodId, quantity: number, total: number): Notice => ({
  tone: 'info',
  text: `Куплено: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)}.`,
})

const sellNotice = (goodId: GoodId, quantity: number, total: number, profit: number): Notice => ({
  tone: profit >= 0 ? 'profit' : 'loss',
  text: `Продано: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)}. ${
    profit >= 0 ? 'Прибуток' : 'Збиток'
  }: ${formatSignedDucats(Math.round(profit))}.`,
})

export const randomSeed = (): number => Math.floor(Math.random() * 2 ** 32)

/**
 * Real time per day at normal speed: the old hoy takes 7 days (about a minute)
 * from Lisbon to Madeira and 13 days (under two minutes) to Antwerp, near what
 * merchantmen of 1600 made.
 */
export const MS_PER_DAY = 8000

/**
 * Share of today at which the ship reaches her destination, or 1 when she
 * sails the whole day. The day ends then, so she docks the moment she
 * arrives. A chase keeps whole days: its quarry moves on.
 */
export const arrivalFraction = (state: GameState): number => {
  const miles = milesToday(state)
  if (!state.voyage || state.chase || miles <= 0) return 1
  return Math.min(1, milesLeft(state.voyage.course) / miles)
}

/** What a closed port's guard boat shouts. */
export const PLAGUE_TEXT = 'Чума: порт на карантині, жоден корабель не заходить.'

const ATTACK_ERROR_TEXT = {
  'unknown-ship': 'Цього корабля вже не видно.',
  'in-harbour': 'Корабель у порту, там на нього не напасти.',
  busy: 'Спершу розберися з тим, хто вже поруч.',
  'already-there': 'Ти вже поруч із ним.',
  'no-sea-path': 'Морем до нього не дістатися.',
  'port-closed': 'Порт закритий.',
  'short-handed': 'Замало матросів, щоб гнатися за кимось.',
  drifting: 'Корабель дрейфує, кермувати нема кому.',
} as const satisfies Record<AttackError, string>

const CHASE_END_TEXT = {
  harbour: 'Здобич сховалася в порту. Погоню скінчено.',
  tired: 'Команда втомилася від погоні, здобич пішла.',
  gone: 'Здобичі більше немає: її пустили на дно інші. Погоню скінчено.',
} as const satisfies Record<ChaseEnd, string>

export const SAIL_SPEEDS = [1, 2, 4, 8] as const
export type SailSpeed = (typeof SAIL_SPEEDS)[number]

/** The fastest speed, kept for the open ocean: near any coast the days run at most this fast. */
export const OCEAN_SPEED = 8
export const COASTAL_TOP_SPEED = 4

/** Speeds the player may pick: the ocean one only far out at sea. */
export const speedsFor = (isOpenOcean: boolean): readonly SailSpeed[] =>
  isOpenOcean ? SAIL_SPEEDS : SAIL_SPEEDS.filter((speed) => speed !== OCEAN_SPEED)

const COURSE_ERROR_TEXT = {
  'already-there': 'Корабель уже тут.',
  'no-sea-path': 'Туди морем не дістатись.',
  'port-closed': PLAGUE_TEXT,
  'short-handed': 'Замало матросів, щоб вийти в море. Найми їх у таверні.',
  drifting: 'Корабель дрейфує до найближчого порту: кермувати нема кому.',
} as const satisfies Record<SetCourseError, string>

/** What the town tells of a battle in its harbour. */
const isBattleNews = ({ kind }: IslandEvent): boolean =>
  kind === 'held' ||
  kind === 'raid' ||
  kind === 'answer' ||
  kind === 'pieter' ||
  kind === 'fallen' ||
  kind === 'dawn'

/** Word from the island at sea: pirates have come, a raid is on its way, or it is over. */
const raidNews = (before: GameState, after: GameState): Notice | undefined => {
  const then = raidersNow(before)
  const now = raidersNow(after)
  if (!now) return undefined
  if (now.raidOn !== undefined && then?.raidOn === undefined)
    return {
      tone: 'loss',
      text: `Крук готує набіг на острів. Лишилося ${formatDays(now.raidOn - after.day)}.`,
    }
  if (now.lastRaid && now.lastRaid.day !== then?.lastRaid?.day)
    return { tone: 'loss', text: 'Крук пограбував склади на острові. Усі люди живі.' }
  if (now.isWaiting && !then?.isWaiting)
    return { tone: 'info', text: 'Біля острова став піратський фрегат. Його капітан чекає на розмову.' }
  return undefined
}

/** The drift has begun: too few hands, and where the sea is carrying the ship. */
const driftNotice = (state: GameState): Notice => {
  const destination = state.voyage?.destination
  const short = SHIP_TYPES[state.ship.type].crew.min - state.crew.sailors
  const where = destination?.kind === 'port' ? ` ${portTo(destination.portId)}` : ''
  return {
    tone: 'error',
    text: `Бракує матросів (ще ${short}), кермувати нема кому. Корабель дрейфує${where}.`,
  }
}

/** The Kraken has shown itself and the captain has something to decide, fight or read. */
const isKrakenNear = ({ wonders }: GameState): boolean =>
  wonders?.kraken !== undefined && !(wonders.kraken.stage === 'omen' && wonders.kraken.held)

/** Something rare is before the captain, and time waits. */
const isWonderNear = (game: GameState): boolean =>
  isKrakenNear(game) ||
  game.wonders?.whale !== undefined ||
  isDutchmanNear(game.wonders?.dutchman)

const hasNewMast = (before: GameState, after: GameState): boolean =>
  before.ship.brokenMast === true && !after.ship.brokenMast

/** Days and workshop output since the ship last left a port or changed course. */
type Passage = { days: number; made: ProductionReport; spoiled: Spoiled }

const NO_PASSAGE: Passage = { days: 0, made: {}, spoiled: {} }

/** "зерно 12 од., риба 5 од." — what went bad in the hold. */
const listSpoiled = (spoiled: Spoiled): string =>
  (Object.entries(spoiled) as [GoodId, number][])
    .map(([goodId, units]) => `${GOODS[goodId].name.toLowerCase()} ${formatAmount(units)} од.`)
    .join(', ')

const describeSpoiled = (spoiled: Spoiled | undefined): string =>
  hasSpoiled(spoiled) ? ` У дорозі зіпсувалося: ${listSpoiled(spoiled)}.` : ''

/** The world's clock never starts a day afresh: setting sail mid-day counts the hours gone. */
const NO_RESET = 'world'

/** «Лісабон», «Острів Святого Брендана», or «відкрите море» for any other point at sea. */
export const placeName = (location: Location): string => {
  if (location.kind === 'port') return PORTS[location.portId].name
  if (isIslandPoint(location.at)) return 'Острів Святого Брендана'
  return isWreckPoint(location.at) ? 'Затонулий галеон' : 'відкрите море'
}

/** A race is written in the regatta's own book, so the captain's voyage at home stays as it was. */
const keep = (game: GameState): boolean =>
  game.regatta ? saveRace(browserStorage(), game) : saveGame(browserStorage(), game)

/** Plays one game from `initial`, a new one or one loaded from the save, and saves every change. */
export const useGame = (initial: GameState) => {
  // What an older save already has to show is credited at once, without a card for each.
  const [game, setGameRaw] = useState<GameState>(() =>
    initial.regatta ? initial : noteAchievements(initial).state,
  )
  /** Achievements just earned, each waiting to show its card. */
  const [achievementsEarned, setAchievementsEarned] = useState<readonly AchievementId[]>([])
  /** The window of achievements is open over the map or the port; time waits. */
  const [isAchievementsShown, setAchievementsShown] = useState(false)
  // A visit lasts until departure, including trips back to the map while still docked.
  const [smugglingConfirmed, setSmugglingConfirmed] = useState(false)
  const { asRaceAction, current: raceAction } = useRaceCommands()
  /**
   * Every change of state goes through here, so the account book never misses
   * a ducat: known parts get their own lines, the rest goes under `label`.
   */
  const setGame = (outcome: GameState, label = 'Інше', parts: readonly Part[] = []) => {
    // In a race only its own commands count, each written down; anything else changes nothing.
    const command = raceAction()
    if (game.regatta && !command) return
    const reached = game.regatta && command ? noteRaceAction(game, outcome, command) : outcome
    const { state: next, earned } = game.regatta
      ? { state: reached, earned: [] }
      : noteAchievements(reached)
    if (earned.length > 0) setAchievementsEarned((waiting) => [...waiting, ...earned])
    if (dockedPort(game) !== dockedPort(next)) setSmugglingConfirmed(false)
    let ledger = next.ledger ?? []
    let rest = next.player.gold - game.player.gold
    for (const [partLabel, amount] of parts) {
      ledger = record(ledger, next.day, partLabel, amount)
      rest -= amount
    }
    setGameRaw({ ...next, ledger: record(ledger, next.day, label, rest) })
    const report = errandReport(game, next)
    if (report) setErrandReports((waiting) => [...waiting, report])
    if (next.wonders?.map && !game.wonders?.map) setMapFound(true)
    const clink = coinsHeard(label, next.player.gold - game.player.gold, parts)
    if (clink) music.playCoins(clink)
  }
  /** Errands just done or failed, each waiting for the player to read its pop-up. */
  const [errandReports, setErrandReports] = useState<ErrandReport[]>([])
  /** A treasure map just come by, waiting for the player to look at it. */
  const [isMapFound, setMapFound] = useState(false)
  /** The map and the relics are laid out over the chart; time waits. */
  const [findsShown, setFindsShown] = useState<'all' | 'relics' | undefined>(undefined)
  const [notice, setNotice] = useState<Notice | undefined>(undefined)
  const level = levelOf(game.career)
  const lastLevel = useRef(level)
  /** Levels gained and not yet celebrated; the new-level card shows while this is above 0. */
  const [levelsGained, setLevelsGained] = useState(0)
  useEffect(() => {
    if (level <= lastLevel.current) return
    const gained = level - lastLevel.current
    lastLevel.current = level
    setLevelsGained((waiting) => waiting + gained)
  }, [level])
  const [speed, setSpeed] = useState<SailSpeed>(1)
  /** A game loaded mid-voyage waits paused, so the player can look around before the days run. */
  const [isPaused, setPaused] = useState(initial.voyage !== undefined)
  const [saveFailed, setSaveFailed] = useState(false)
  const retrySave = useCallback(() => {
    setSaveFailed(!keep(game))
  }, [game])
  useEffect(() => {
    // Only persist the latest committed state if React replaces it in the same turn.
    let current = true
    queueMicrotask(() => {
      if (current) retrySave()
    })
    return () => {
      current = false
    }
  }, [retrySave])
  /** Something that just happened at sea; the clock waits until the player has read it. */
  const [seaEvent, setSeaEvent] = useState<SeaEvent | undefined>(undefined)
  /** Good luck shown in passing; the clock keeps running under it. */
  const [luckyEvent, setLuckyEvent] = useState<{ event: SeaEvent; seq: number } | undefined>(
    undefined,
  )
  /** Set while the map has a card open over it (a ship picked out), so time waits. */
  const [isHeld, setHeld] = useState(false)
  /** The encyclopedia is open: the world waits while the player reads. */
  const [isReading, setReading] = useState(false)
  /** Set on the day the ship reaches a port, until the player goes ashore or sails on. */
  const [justArrived, setJustArrived] = useState(false)
  /** The harbour scene is open over the map; the world waits while the player is ashore. */
  const [isPortOpen, setPortOpen] = useState(() => matchHere(initial) !== undefined)
  const passage = useRef<Passage>(NO_PASSAGE)
  /** The captain is ashore on the island, with the news told at the landing. */
  const [islandNews, setIslandNews] = useState<readonly IslandEvent[] | undefined>(undefined)

  /** Goes ashore from `from`, the state just set: the landing itself costs no ducats. */
  const goAshore = (from: GameState) => {
    setIslandNews(landOnIsland(from).news)
    setGameRaw((now) => landOnIsland(now).state)
  }

  const finishTrade = (next: GameState, label: string, receipt: Notice) => {
    setGame(next, label)
    const here = dockedPort(game)
    if (here && tradeRightHere(game, here) === 'smuggling') {
      setSmugglingConfirmed(true)
      setNotice({ ...receipt, warning: smugglingReceipt(game.reputation, next.reputation) })
    } else {
      setNotice(receipt)
    }
  }

  const applyTrade = (
    outcome: TradeOutcome,
    describe: (o: { total: number; profit: number }) => Notice,
    label: string,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: TRADE_ERROR_TEXT[outcome.error] })
      return
    }
    finishTrade(outcome.state, label, describe(outcome))
  }

  const buy = (goodId: GoodId, quantity: number) =>
    applyTrade(
      buyGoods(game, goodId, quantity),
      ({ total }) => buyNotice(goodId, quantity, total),
      `Купівля: ${GOODS[goodId].name.toLowerCase()}`,
    )

  const sell = (goodId: GoodId, quantity: number) =>
    applyTrade(
      sellGoods(game, goodId, quantity),
      ({ total, profit }) => sellNotice(goodId, quantity, total, profit),
      `Продаж: ${GOODS[goodId].name.toLowerCase()}`,
    )

  const applyDepot = (
    outcome: DepotOutcome,
    describe: (o: { total: number; fee: number; profit: number }) => Notice,
    label: string,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: DEPOT_ERROR_TEXT[outcome.error] })
      return
    }
    finishTrade(outcome.state, label, describe(outcome))
  }

  const buyToStore = (goodId: GoodId, quantity: number) =>
    applyDepot(
      buyGoodsToStore(game, goodId, quantity),
      ({ total, fee }) => ({
        tone: 'info',
        text: `На склад: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)} (носіям ${formatDucats(fee)}).`,
      }),
      `Купівля на склад: ${GOODS[goodId].name.toLowerCase()}`,
    )

  const sellFromStore = (goodId: GoodId, quantity: number) =>
    applyDepot(
      sellGoodsFromStore(game, goodId, quantity),
      ({ total, fee, profit }) => ({
        tone: profit >= 0 ? 'profit' : 'loss',
        text: `Продано зі складу: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)} (носіям ${formatDucats(fee)}). ${
          profit >= 0 ? 'Прибуток' : 'Збиток'
        }: ${formatSignedDucats(Math.round(profit))}.`,
      }),
      `Продаж зі складу: ${GOODS[goodId].name.toLowerCase()}`,
    )

  const applyEstate = <E extends string>(
    outcome: EstateOutcome<E>,
    errorText: Record<E | AtSeaError, string>,
    success: string,
    label?: string,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: errorText[outcome.error] })
      return
    }
    setGame(outcome.state, label)
    setNotice({ tone: 'info', text: success })
  }

  const buyWorkshop = (workshopId: WorkshopId) =>
    applyEstate(
      buyWorkshopHere(game, workshopId),
      BUY_WORKSHOP_ERROR_TEXT,
      `${WORKSHOPS[workshopId].name} тепер твоя, і склад у цьому порту теж. Вивантаж сировину на склад.`,
      `Майстерня: ${WORKSHOPS[workshopId].name.toLowerCase()}`,
    )

  const hearRumourAbout = (about: PortId) =>
    applyEstate(
      hearRumour(game, about),
      RUMOUR_ERROR_TEXT,
      `Моряки ${PORT_FROM[about]} розповіли, почому там товари. Ціни записано, їх видно й на мапі.`,
      'Таверна: пригостив моряків',
    )

  const takeBarDeal = () => {
    const outcome = takeBarOffer(game)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: BAR_ERROR_TEXT[outcome.error] })
      return
    }
    const { offer, received } = outcome
    setGame(outcome.state, `Таверна: ${BAR_DEAL_LABELS[offer.kind]}`)
    setNotice({
      tone: offer.kind === 'lot' && offer.isDamp ? 'loss' : 'info',
      text: dealNotice(offer, received),
    })
  }

  const takeWagerPrize = () => {
    const wager = wagerWonHere(game)
    if (!wager) return
    setGame(collectWager(game), 'Таверна: виграний заклад')
    setNotice({ tone: 'profit', text: `Господар віддав ${formatDucats(wager.win)} за заклад.` })
  }

  const tavernGame: TavernGameActions = {
    sitDown: (stake, lead) => {
      const outcome = sitDownHere(game, stake, lead)
      if (!outcome.ok) {
        setNotice({ tone: 'error', text: SIT_DOWN_ERROR_TEXT[outcome.error] })
        return
      }
      setGame(outcome.state, GAME_LABEL)
      setNotice(undefined)
    },
    play: (from, to) => setGame(playHere(game, from, to), GAME_LABEL),
    shoot: (shot) => setGame(shootHere(game, shot), GAME_LABEL),
    toss: (pace) => setGame(tossHere(game, pace), GAME_LABEL),
    grab: (grab) => setGame(grabHere(game, grab), GAME_LABEL),
    move: (move) => setGame(moveHere(game, move), GAME_LABEL),
    rivalPlays: () => setGame(rivalPlaysHere(game), GAME_LABEL),
    takeFavour: (favour) => setGame(takeFavourHere(game, favour), GAME_LABEL),
    leave: () => setGame(leaveTableHere(game), GAME_LABEL),
  }

  const boardPassengers = (id: string) => {
    const outcome = boardPassengersHere(game, id)
    const passage = outcome.ok
      ? outcome.state.player.passengers?.find((each) => each.id === id)
      : undefined
    applyEstate(
      outcome,
      PASSAGE_ERROR_TEXT,
      passage
        ? `На борту ${formatPeople(passage.count)} ${portTo(passage.to)}. Заплатять ${formatDucats(passage.fare)}, якщо встигнеш до дня ${passage.dueDay}.`
        : '',
    )
  }

  const takeErrand = (id: string) => {
    const outcome = takeErrandHere(game, id)
    const errand = outcome.ok
      ? outcome.state.player.errands?.find((each) => each.id === id)
      : undefined
    applyEstate(
      outcome,
      ERRAND_ERROR_TEXT,
      errand ? `Доручення взято: ${errandName(errand)}. Строк до дня ${errand.dueDay}.` : '',
    )
  }

  const supplyErrand = (id: string) => {
    const outcome = supplyErrandHere(game, id)
    applyEstate(
      outcome,
      ERRAND_ERROR_TEXT,
      outcome.ok ? describeDelivered(outcome.results).trim() : '',
      'Доручення: винагорода',
    )
  }

  const learnSkill = (skill: SkillId) => {
    const outcome = learnSkillHere(game, skill)
    if (outcome.ok) setGame(outcome.state)
  }

  /** Achievements: the window, the cards of those just earned, and taking the rewards. */
  const achievements = {
    isShown: isAchievementsShown,
    setShown: setAchievementsShown,
    earned: achievementsEarned[0],
    dismissEarned: () => setAchievementsEarned((waiting) => waiting.slice(1)),
    claim: (id: AchievementId) => setGame(claimReward(game, id), 'Досягнення'),
    claimAll: () => setGame(claimAllRewards(game), 'Досягнення'),
  }

  const upgradeWorkshop = (workshopId: WorkshopId) => {
    const outcome = upgradeWorkshopHere(game, workshopId)
    const done = outcome.ok ? rebuildDoneDay(outcome.state.estate, workshopId) : undefined
    applyEstate(
      outcome,
      UPGRADE_ERROR_TEXT,
      `Будівельники взялися до роботи: ${WORKSHOPS[workshopId].name.toLowerCase()} буде більшою на день ${done ?? ''}. Тим часом вона працює.`,
      `Майстерня: перебудова`,
    )
  }

  const buyHouse = () =>
    applyEstate(
      buyHouseHere(game),
      PROPERTY_ERROR_TEXT,
      'Дім твій. Орендарі платитимуть щодня, гроші чекатимуть тебе в місті.',
      'Нерухомість: дім',
    )

  const buyManor = () => {
    const portId = dockedPort(game)
    applyEstate(
      buyManorHere(game),
      PROPERTY_ERROR_TEXT,
      portId
        ? `${MANORS[portId].name} твій. Щодня на склад: ${GOODS[MANORS[portId].good].name.toLowerCase()}, ${formatAmount(manorYield(portId))} од.`
        : '',
      'Нерухомість: маєток',
    )
  }

  const buyLicence = () => {
    const outcome = buyLicenceHere(game)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: LICENCE_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, 'Ліцензія: купівля')
    setNotice({
      tone: 'info',
      text: `Ліцензія за ${formatDucats(game.player.gold - outcome.state.player.gold)} чинна до ${(outcome.state.licenceUntil ?? 0) - 1}-го дня включно.`,
    })
  }

  const makeAmends = () => {
    const outcome = makeAmendsHere(game)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: AMENDS_ERROR_TEXT[outcome.error] })
      return
    }
    const paid = game.player.gold - outcome.state.player.gold
    setGame(outcome.state, 'Канцелярія: викуп репутації')
    setNotice({
      tone: 'info',
      text: `Канцелярія взяла ${formatDucats(paid)}. Старі гріхи забуто: репутація тут знову нейтральна.`,
    })
  }

  const buyPardon = () => {
    const outcome = buyPardonHere(game)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: AMENDS_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, 'Канцелярія: помилування')
    setNotice({
      tone: 'info',
      text: `Королівське помилування за ${formatDucats(PARDON_PRICE)}: військові кораблі більше не полюють на тебе.`,
    })
  }

  const collectRent = () => {
    const outcome = collectRentHere(game)
    if (!outcome.ok) return
    setGame(outcome.state, 'Оренда: плата')
    setNotice({ tone: 'profit', text: `Орендна плата: ${formatDucats(outcome.collected)}.` })
  }

  const buyWarehouse = () =>
    applyEstate(
      buyWarehouseHere(game),
      WAREHOUSE_ERROR_TEXT,
      `Склад на ${formatAmount(WAREHOUSE_LEVELS[0].capacity)} місць тепер твій. Вивантажуй сюди товар.`,
      'Склад: купівля',
    )

  const upgradeWarehouse = () => {
    const outcome = upgradeWarehouseHere(game)
    const portId = dockedPort(game)
    const capacity = outcome.ok && portId ? warehouseCapacityIn(outcome.state.estate, portId) : 0
    applyEstate(
      outcome,
      WAREHOUSE_ERROR_TEXT,
      `Склад розширено: тепер ${formatAmount(capacity)} місць.`,
      'Склад: розширення',
    )
  }

  const store = (goodId: GoodId, quantity: number) =>
    applyEstate(
      storeGoodsHere(game, goodId, quantity),
      STORAGE_ERROR_TEXT,
      `На склад: ${GOODS[goodId].name}, ${formatAmount(quantity)} од.`,
    )

  const take = (goodId: GoodId, quantity: number) =>
    applyEstate(
      takeGoodsHere(game, goodId, quantity),
      STORAGE_ERROR_TEXT,
      `У трюм зі складу: ${GOODS[goodId].name}, ${formatAmount(quantity)} од.`,
    )

  const applyShipyard = (
    outcome: ShipyardOutcome,
    success: (state: GameState) => string,
    label = 'Верф',
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: SHIPYARD_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, label)
    setNotice({ tone: 'info', text: success(outcome.state) })
  }

  const workInDock = <E extends CannonError | RepairError>(
    outcome: RefitOutcome<E>,
    label = 'Верф',
  ) =>
    outcome.ok
      ? setGame(outcome.state, label)
      : setNotice({ tone: 'error', text: REFIT_ERROR_TEXT[outcome.error] })

  const applyStores = (outcome: StoresOutcome) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: STORES_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, 'Припаси')
    setNotice({
      tone: 'info',
      text: `Припаси за ${formatDucats(outcome.total)}. Їжі на ${formatDays(foodDays(outcome.state.stores, outcome.state.crew, rationFactorOf(outcome.state.career)))}, ліків ${formatAmount(medicineOf(outcome.state.stores))} скр., зарядів ${formatAmount(chargesOf(outcome.state.stores, outcome.state.ship.cannons))}.`,
    })
  }

  /** At the counter the goods leaving it are the receipt: a notice would shift them under the finger. */
  const takeFromCounter = (outcome: StoresOutcome) =>
    outcome.ok ? setGame(outcome.state, 'Припаси') : applyStores(outcome)

  const supplies = {
    buyProvisions: asRaceAction(
      (quantity: number) => ({ kind: 'provisions', quantity }),
      (barrels) => takeFromCounter(buyProvisionsHere(game, barrels)),
    ),
    buyMedicine: asRaceAction(
      (quantity: number) => ({ kind: 'medicine', quantity }),
      (chests) => takeFromCounter(buyMedicineHere(game, chests)),
    ),
    buyCharges: asRaceAction(
      (quantity: number) => ({ kind: 'charges', quantity }),
      (charges) => takeFromCounter(buyChargesHere(game, charges)),
    ),
    fill: asRaceAction(
      () => ({ kind: 'fill-stores' }),
      () => applyStores(fillStoresHere(game)),
    ),
  }

  const shipyard = {
    // The gun in its port and the new plank are the receipt: a notice would shift them.
    buyCannons: (quantity: number) => workInDock(buyCannonsHere(game, quantity)),
    sellCannons: (quantity: number) =>
      workInDock(sellCannonsHere(game, quantity), 'Верф: продаж гармат'),
    repair: asRaceAction(
      (points?: number) => ({ kind: 'repair', ...(points !== undefined && { points }) }),
      (points) => workInDock(repairHere(game, points), 'Верф: ремонт'),
    ),
    buy: (type: ShipTypeId) =>
      applyShipyard(
        buyShipHere(game, type),
        () => `${SHIP_TYPES[type].name} тепер твоя. Старий корабель пішов у залік.`,
        'Верф: новий корабель',
      ),
    order: (type: ShipTypeId) =>
      applyShipyard(
        orderShipHere(game, type),
        (state) =>
          `Замовлено: ${SHIP_TYPES[type].name}. Буде готова на день ${state.order?.readyDay ?? ''}.`,
        'Верф: завдаток за замовлення',
      ),
    collect: () =>
      applyShipyard(
        collectShipHere(game),
        (state) => `${SHIP_TYPES[state.ship.type].name} спущена на воду й тепер твоя.`,
        'Верф: доплата за корабель',
      ),
  }

  const applyCrew = (outcome: CrewOutcome, success: (state: GameState) => string) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: CREW_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, 'Таверна: наймання команди')
    setNotice({ tone: 'info', text: success(outcome.state) })
  }

  const crew = {
    hireSailors: asRaceAction(
      (quantity: number) => ({ kind: 'hire-sailors', quantity }),
      (quantity) =>
        applyCrew(
          hireSailorsHere(game, quantity),
          (state) => `Найнято ${formatAmount(quantity)}. Матросів на борту: ${state.crew.sailors}.`,
        ),
    ),
    dismissSailors: asRaceAction(
      (quantity: number) => ({ kind: 'dismiss-sailors', quantity }),
      (quantity) =>
        applyCrew(
          dismissSailorsHere(game, quantity),
          (state) => `Списано на берег. Матросів на борту: ${state.crew.sailors}.`,
        ),
    ),
    hireOfficer: asRaceAction(
      (role: OfficerRole) => ({ kind: 'hire', role }),
      (role) =>
        applyCrew(hireOfficerHere(game, role), ({ crew }) => {
          const joined = `${OFFICERS[role].title} ${crew[role]?.name ?? ''} тепер у твоїй команді.`
          return isFullTeam(crew)
            ? `${joined} Команда повна: користь від кожного помічника зросла на ${TEAM_BONUS}%.`
            : joined
        }),
    ),
    dismissOfficer: asRaceAction(
      (role: OfficerRole) => ({ kind: 'dismiss', role }),
      (role) =>
        applyCrew(dismissOfficerHere(game, role), () => `${OFFICERS[role].title} зійшов на берег.`),
    ),
  }

  const nextDay = () => {
    const {
      state,
      made,
      seized,
      lapsed,
      rebuilt,
      stewardsQuit,
      townChanges,
      convoyIncome,
      convoyRaids,
      convoysSold,
      convoysDismissed,
      convoysPromoted,
      convoyDeliveries,
      banking,
    } = passDay(game)
    setGame(state, DAY_COSTS, dayParts({ seized, lapsed, convoyIncome }))
    if (seized) {
      setNotice({ tone: 'loss', text: describeSeizure(seized) })
      return
    }
    if (lapsed) {
      setNotice({ tone: 'loss', text: describeLapsed(lapsed).trim() })
      return
    }
    if (stewardsQuit) {
      const towns = stewardsQuit.map((id) => PORTS[id].name).join(', ')
      setNotice({ tone: 'loss', text: `Управитель пішов, бо нічим було платити: ${towns}.` })
      return
    }
    if (rebuilt) {
      const names = rebuilt.map((id) => WORKSHOPS[id].name).join(', ')
      setNotice({ tone: 'profit', text: `Будівельники закінчили: ${names} тепер більша.` })
      return
    }
    if (convoyRaids) {
      setNotice(raidNotice(state, convoyRaids))
      return
    }
    if (convoysSold || convoysDismissed) {
      setNotice(fleetNotice(game, convoysSold, convoysDismissed))
      return
    }
    if (convoysPromoted) {
      setNotice(promotionNotice(convoysPromoted))
      return
    }
    if (convoyDeliveries) {
      setNotice(deliveryNotice(convoyDeliveries))
      return
    }
    const banked = banking && bankingNotice(banking)
    if (banked) {
      setNotice(banked)
      return
    }
    if (townChanges) {
      setNotice({ tone: 'info', text: describeTownChanges(townChanges) })
      return
    }
    const production = describeProduction(made)
    setNotice(production ? { tone: 'info', text: `За день: ${production}.` } : undefined)
  }

  const applyBank = (
    outcome: BankOutcome,
    success: (state: GameState) => string,
    label: string,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: BANK_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, label)
    setNotice({ tone: 'info', text: success(outcome.state) })
  }

  const steward = {
    hire: () => {
      const outcome = hireStewardHere(game)
      if (!outcome.ok) {
        setNotice({ tone: 'error', text: STEWARD_ERROR_TEXT[outcome.error] })
        return
      }
      setGame(outcome.state, 'Управитель: аванс')
      setNotice({
        tone: 'info',
        text: 'Управитель узявся до справ. Накази йому — у «Господарстві». Почне з завтрашнього дня.',
      })
    },
    dismiss: () => {
      setGame(manageHere(game, dismissSteward))
      setNotice({ tone: 'info', text: 'Управителя звільнено.' })
    },
    setOrder: (goodId: GoodId, order: StandingOrder | undefined) =>
      setGame(
        manageHere(game, (estate, portId) => setStandingOrder(estate, portId, goodId, order)),
      ),
    setToBank: (toBank: boolean) =>
      setGame(manageHere(game, (estate, portId) => setSendToBank(estate, portId, toBank))),
  }

  const applyConvoy = (outcome: ConvoyOutcome, success: string, label: string) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: CONVOY_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state, label)
    setNotice({ tone: 'info', text: success })
  }

  const convoy = {
    buyShip: (type: ShipTypeId) =>
      applyConvoy(
        buyConvoyShipHere(game, type, ''),
        `${SHIP_TYPES[type].name} чекає в гавані. Найми їй капітана в таверні.`,
        'Верф: корабель для конвою',
      ),
    collectOrder: () =>
      applyConvoy(
        collectOrderForConvoyHere(game),
        'Замовлений корабель став у твій флот і чекає в гавані. Найми їй капітана в таверні.',
        'Верф: доплата за корабель у флот',
      ),
    hire: () =>
      applyConvoy(
        hireConvoyCaptainHere(game),
        'Капітан прийняв корабель. Дай йому маршрут: значок конвоїв угорі на мапі.',
        'Конвой: аванс капітану',
      ),
    setRoute: (id: string, route: ConvoyRoute | undefined) => {
      setGame(setConvoyRouteFor(game, id, route))
      setNotice({ tone: 'info', text: 'Наказ відіслано капітанові.' })
    },
    supply: (id: string, port: PortId) => {
      setGame(setConvoySupplyFor(game, id, port))
      const name = game.convoys?.find((each) => each.id === id)?.name ?? 'корабель'
      setNotice({
        tone: 'info',
        text: `Наказ відіслано: «${name}» возитиме припаси на острів ${PORT_FROM[port]}. Час іде, лише коли ти в морі.`,
      })
    },
    order: (id: string, order: ConvoyOrder) => {
      setGame(setConvoyOrderFor(game, id, order))
      const name = game.convoys?.find((each) => each.id === id)?.name ?? 'корабель'
      setNotice({
        tone: 'info',
        text: `Наказ відіслано: «${name}» іде ${portTo(order.port)}. Час іде, лише коли ти в морі.`,
      })
    },
    settle: (id: string, kind: 'sell' | 'dismiss') => {
      const outcome = settleConvoyShipHere(game, id, kind)
      if (!outcome.ok) {
        setNotice({ tone: 'error', text: CONVOY_ERROR_TEXT[outcome.error] })
        return
      }
      const name = game.convoys?.find((each) => each.id === id)?.name ?? 'корабель'
      const cargo = outcome.cargo > 0 ? ` Вантаж продано за ${formatDucats(outcome.cargo)}.` : ''
      setGame(outcome.state, kind === 'sell' ? 'Верф: продаж корабля' : 'Конвой: розпуск команди')
      setNotice({
        tone: kind === 'sell' ? 'profit' : 'info',
        text:
          kind === 'sell'
            ? `«${name}» продано верфі за ${formatDucats(outcome.ship)}.${cargo}`
            : `Команду «${name}» розпущено, корабель стоїть у порту.${cargo}`,
      })
    },
    arm: (id: string) =>
      applyConvoy(armConvoyHere(game, id, 1), 'Гармату поставлено.', 'Верф: гармата для конвою'),
  }

  const bank = {
    deposit: (amount: number) =>
      applyBank(
        depositHere(game, amount),
        (state) =>
          `Покладено на зберігання ${formatDucats(amount)}. Разом: ${formatDucats(Math.floor(state.bank.deposit))}.`,
        'Банк: на зберігання',
      ),
    withdraw: (amount: number) =>
      applyBank(
        withdrawHere(game, amount),
        (state) => {
          const got = state.player.gold - game.player.gold
          return `Знято ${formatDucats(amount)}${got < amount ? `, після збору в руки ${formatDucats(got)}` : ''}.`
        },
        'Банк: зі зберігання',
      ),
    signDeposit: (amount: number, days: number) =>
      applyBank(
        signDepositHere(game, amount, days),
        (state) => {
          const contract = state.bank.contracts.at(-1)
          return contract?.kind === 'deposit'
            ? `Договір підписано: ${formatDucats(amount)} під ${formatRate(contract.rate)} на рік. День ${contract.ends} — ${formatDucats(payoutOf(contract))}.`
            : 'Договір підписано.'
        },
        'Банк: договір вкладу',
      ),
    borrow: (amount: number, days: number) =>
      applyBank(
        borrowHere(game, amount, days),
        (state) => {
          const contract = state.bank.contracts.at(-1)
          return contract?.kind === 'loan'
            ? `Позичено ${formatDucats(amount)} під ${formatRate(contract.rate)} на рік. Повернути до дня ${contract.ends}.`
            : `Позичено ${formatDucats(amount)}.`
        },
        'Банк: позика',
      ),
    repay: (id: number, amount: number) =>
      applyBank(
        repayHere(game, id, amount),
        (state) => {
          const left = loansOf(state.bank).find((loan) => loan.id === id)
          return left
            ? `Повернуто частину. Лишилось винен: ${formatDucats(owedOn(left))}.`
            : 'Позику повернуто сповна. Клерк ставить у книзі печатку.'
        },
        'Банк: повернення боргу',
      ),
  }

  const reportArrival = (
    arrived: Location,
    made: ProductionReport,
    days: number,
    state: GameState,
    seized: Seizure | undefined,
    fares: readonly FarePaid[] | undefined,
    errands: {
      delivered?: ErrandResult[]
      lapsed?: ErrandResult[]
      prizesSold?: readonly PrizeSale[]
      dues?: number
      spoiled?: Spoiled
      /** The mast the Kraken broke has been replaced. */
      newMast?: boolean
    } = {},
  ) => {
    const production = describeProduction(made)
    const reached =
      arrived.kind === 'port'
        ? `Прибули: ${placeName(arrived)}.`
        : isIslandPoint(arrived.at)
          ? 'Стали на якір біля острова.'
          : 'Стали на якір у відкритому морі.'
    if (seized) {
      setNotice({
        tone: 'loss',
        text: `${reached}${describeFares(fares)}${describeDelivered(errands.delivered)} ${describeSeizure(seized)}`,
      })
    } else {
      setNotice({
        tone: errands.lapsed ? 'loss' : 'info',
        text: `${reached} ${formatDays(days)} у морі.${errands.dues ? ` Портовий збір: ${formatDucats(errands.dues)}.` : ''}${errands.newMast ? ' Теслі поставили нову щоглу.' : ''}${describeSpoiled(errands.spoiled)}${describePrizeSales(errands.prizesSold)}${describeFares(fares)}${describeDelivered(errands.delivered)}${describeLapsed(errands.lapsed)}${
          production ? ` Поки ти плавав: ${production}.` : ''
        }${loanReminder(state)}`,
      })
    }
    setJustArrived(arrived.kind === 'port')
    if (arrived.kind === 'sea' && isIslandPoint(arrived.at) && canLandOnIsland(state))
      goAshore(state)
  }

  /** In harbour: the scene opens over the map when the player goes ashore or has just arrived. */
  const isPortShown = game.location.kind === 'port' && (isPortOpen || justArrived)

  /** One day for the world, called by the clock; under way the ship sails it too. */
  const passUnderWay = () => {
    if (!game.voyage) {
      const day = passDay(game)
      setGame(day.state, DAY_COSTS, dayParts(day))
      if (day.deserted > 0) setNotice(desertionNotice(day.deserted))
      return
    }
    const {
      state,
      made,
      arrived,
      deserted,
      starved,
      event,
      salvaged,
      chaseEnded,
      seized,
      fares,
      delivered,
      lapsed,
      convoyIncome,
      convoyRaids,
      convoysSold,
      convoysDismissed,
      convoysPromoted,
      convoyDeliveries,
      prizesSold,
      dues,
      spoiled,
      banking,
    } = sailDay(game, { stormWaits: !game.regatta })
    const banked = banking && bankingNotice(banking)
    if (banked) setNotice(banked)
    if (lapsed && !arrived) setNotice({ tone: 'loss', text: describeLapsed(lapsed).trim() })
    if (convoyDeliveries) setNotice(deliveryNotice(convoyDeliveries))
    if (convoysPromoted) setNotice(promotionNotice(convoysPromoted))
    if (convoysSold || convoysDismissed) setNotice(fleetNotice(game, convoysSold, convoysDismissed))
    if (convoyRaids) setNotice(raidNotice(state, convoyRaids))
    // The first rot in the hold is worth a word: the captain may still make for a nearer port.
    if (spoiled && !arrived && !hasSpoiled(passage.current.spoiled))
      setNotice({ tone: 'loss', text: `Вантаж у трюмі почав псуватися: ${listSpoiled(spoiled)}.` })
    const found = salvaged?.[0]
    if (event && !isLuckyEvent(event)) setSeaEvent(event)
    const lucky: SeaEvent | undefined = found ? { kind: 'wreck', spoils: found } : event
    if (lucky && isLuckyEvent(lucky))
      setLuckyEvent((last) => ({ event: lucky, seq: (last?.seq ?? 0) + 1 }))
    if (game.wonders?.kraken && !state.wonders?.kraken && !arrived)
      setNotice({ tone: 'info', text: 'Темна вода лишилася осторонь.' })
    if (chaseEnded) setNotice({ tone: 'info', text: CHASE_END_TEXT[chaseEnded] })
    if (state.encounter?.ourAttack) setNotice(undefined)
    const lookout = project(shipPosition(state))
    const seen = state.seaBattles.find(({ at }) =>
      isInSight(project(at), lookout, sightRadiusFor(state.career, lookout)),
    )
    if (seen && !chaseEnded && deserted === 0) setNotice({ tone: 'info', text: battleNews(seen) })
    if (deserted > 0) setNotice(desertionNotice(deserted))
    if (starved) setNotice(hungerNotice(starved))
    else if (isFoodRunningOut(game, state))
      setNotice({
        tone: 'loss',
        text: `Провізії лишилось на ${formatDays(foodDays(state.stores, state.crew, rationFactorOf(state.career)))}. Без їжі матроси почнуть гинути.`,
      })
    if (state.voyage?.drifting && !game.voyage?.drifting) setNotice(driftNotice(state))
    const threat = raidNews(game, state)
    if (threat) setNotice(threat)
    const sofar = passage.current
    passage.current = {
      days: sofar.days + 1,
      made: addReports(sofar.made, made),
      spoiled: spoiled ? addSpoiled(sofar.spoiled, spoiled) : sofar.spoiled,
    }
    setGame(
      state,
      DAY_COSTS,
      dayParts({ seized, fares, delivered, lapsed, convoyIncome, salvaged, prizesSold, dues }),
    )
    if (!arrived) return
    reportArrival(arrived, passage.current.made, passage.current.days, state, seized, fares, {
      ...(dues && { dues }),
      newMast: hasNewMast(game, state),
      ...(hasSpoiled(passage.current.spoiled) && { spoiled: passage.current.spoiled }),
      ...(delivered && { delivered }),
      ...(lapsed && { lapsed }),
      ...(prizesSold && { prizesSold }),
    })
    passage.current = NO_PASSAGE
  }
  const sailOneDay = () => asRaceAction(() => ({ kind: 'sail' }), passUnderWay)()

  /** Time passes only under way: in port and at anchor the world waits for the player. */
  const isUnderWay = game.voyage !== undefined && !game.regatta?.isOver
  const isFarOut = game.location.kind === 'sea' && isOpenOcean(game.location.at)
  /** Back near a coast the ocean speed drops to the coastal top, and returns once out again. */
  const pace: SailSpeed = speed === OCEAN_SPEED && !isFarOut ? COASTAL_TOP_SPEED : speed
  const dayFraction = useSeaClock(
    isUnderWay &&
      !isPaused &&
      !isPortShown &&
      !seaEvent &&
      !isHeld &&
      !isReading &&
      !game.encounter &&
      errandReports.length === 0 &&
      !isMapFound &&
      !isWonderNear(game) &&
      !game.storm &&
      findsShown === undefined &&
      !isAchievementsShown &&
      levelsGained === 0,
    MS_PER_DAY / pace,
    sailOneDay,
    NO_RESET,
    arrivalFraction(game),
  )

  /**
   * On a chase the ship looks again at her quarry several times a day and
   * turns after her, or runs her down there and then.
   */
  const chaseStep =
    game.chase && game.voyage && !game.encounter
      ? Math.floor(dayFraction * CHASE_STEPS_PER_DAY)
      : undefined
  const chaseRef = useRef({ game, dayFraction })
  useEffect(() => {
    chaseRef.current = { game, dayFraction }
  })
  useEffect(() => {
    if (chaseStep === undefined) return
    const { game: now, dayFraction: fraction } = chaseRef.current
    const next = closeOnQuarry(now, fraction)
    if (next === now) return
    setGameRaw(next)
    if (next.encounter?.ourAttack) setNotice(undefined)
  }, [chaseStep])

  /** Heads for a port or a point at sea; from a port this is setting sail. */
  const sailFor = (destination: Location, midDay?: MidDay) => {
    const departure = { at: shipPosition(game), milesToday: dayFraction * milesToday(game) }
    const from = game.regatta ? raceMidDay(game, dayFraction) : (midDay ?? departure)
    const outcome = setCourse(game, destination, from)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: COURSE_ERROR_TEXT[outcome.error] })
      return
    }
    if (game.location.kind === 'port') passage.current = NO_PASSAGE
    setGame(outcome.state)
    setNotice(undefined)
    setJustArrived(false)
    setPaused(false)
  }

  const steer = (destination: Location, midDay?: MidDay) =>
    asRaceAction(
      () => ({ kind: 'steer', destination, hour: dayFraction }),
      () => sailFor(destination, midDay),
    )()

  /** Gives chase to another ship, to fight her when she is run down. */
  const attack = (target: NpcId, midDay?: MidDay) => {
    const departure = { at: shipPosition(game), milesToday: dayFraction * milesToday(game) }
    const outcome = attackShip(game, target, midDay ?? departure, dayFraction)
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: ATTACK_ERROR_TEXT[outcome.error] })
      return
    }
    if (game.location.kind === 'port') passage.current = NO_PASSAGE
    setGame(outcome.state)
    setNotice({ tone: 'info', text: `Женемося за: ${NPCS[target].name}.` })
    setJustArrived(false)
    setPaused(false)
  }

  /** Stops where the ship is and lies at anchor. */
  const anchor = asRaceAction(
    (_midDay?: MidDay) => ({ kind: 'anchor', hour: dayFraction }),
    (midDay?: MidDay) => {
      if (!game.voyage || game.voyage.drifting) return
      setGame(dropAnchor(game, game.regatta ? raceMidDay(game, dayFraction) : midDay))
      setNotice({ tone: 'info', text: 'Кинули якір у відкритому морі.' })
    },
  )

  /** Sails the rest of the way at once. */
  const skip = () => {
    const destination = game.voyage?.destination
    if (!destination) return
    const outcome = sailTo(dropAnchor(game), destination)
    if (!outcome.ok) return
    const total = addReports(passage.current.made, outcome.made)
    const days = passage.current.days + outcome.state.day - game.day
    const spoiled = outcome.spoiled
      ? addSpoiled(passage.current.spoiled, outcome.spoiled)
      : passage.current.spoiled
    setGame(outcome.state, DAY_COSTS, dayParts(outcome))
    const found = outcome.salvaged?.[0]
    if (found)
      setLuckyEvent((last) => ({
        event: { kind: 'wreck', spoils: found },
        seq: (last?.seq ?? 0) + 1,
      }))
    if (outcome.state.encounter || (outcome.state.voyage && isWonderNear(outcome.state))) {
      passage.current = { days, made: total, spoiled }
      return
    }
    reportArrival(destination, total, days, outcome.state, outcome.seized, outcome.fares, {
      ...(outcome.dues && { dues: outcome.dues }),
      newMast: hasNewMast(game, outcome.state),
      ...(hasSpoiled(spoiled) && { spoiled }),
      ...(outcome.delivered && { delivered: outcome.delivered }),
      ...(outcome.lapsed && { lapsed: outcome.lapsed }),
      ...(outcome.prizesSold && { prizesSold: outcome.prizesSold }),
    })
    passage.current = NO_PASSAGE
  }

  const applyEncounter = (outcome: EncounterOutcome, success?: string, label?: string) => {
    if (!outcome.ok) return
    const won = outcome.state.player.gold >= game.player.gold
    setGame(
      outcome.state,
      label ?? (won ? 'Бій: здобич' : 'Бій: втрати'),
      outcome.hunted ? [['Доручення: полювання', sumOf(outcome.hunted)]] : [],
    )
    if (success) setNotice({ tone: 'info', text: success })
    if (outcome.hunted) setNotice({ tone: 'info', text: describeDelivered(outcome.hunted).trim() })
  }

  const pirates = {
    flee: () => {
      const outcome = fleeEncounter(game)
      applyEncounter(
        outcome,
        outcome.ok && outcome.escaped ? 'Вдалося відірватися від погоні.' : undefined,
      )
    },
    payOff: () => {
      if (game.encounter?.inspection) {
        const seized = contrabandAboard(game)
          .map((goodId) => GOODS[goodId].name.toLowerCase())
          .join(', ')
        applyEncounter(
          payOffEncounter(game),
          `Варта забрала контрабанду: ${seized}.`,
          'Конфіскація',
        )
        return
      }
      const due = tributeFor(game)
      const paid =
        due > game.player.gold
          ? `${formatDucats(game.player.gold)} і частину вантажу`
          : formatDucats(due)
      const isFine = game.encounter && NPCS[game.encounter.foe].kind === 'navy'
      applyEncounter(
        payOffEncounter(game),
        isFine
          ? `Сплатили штраф: ${paid}. Військові більше не полюють.`
          : `Відкупилися від піратів: ${paid}.`,
        isFine ? 'Штраф військовому флоту' : 'Відкуп піратам',
      )
    },
    fight: () => applyEncounter(fightEncounter(game)),
    surrender: () => {
      const outcome = surrenderEncounter(game)
      if (outcome.ok) setGame(outcome.state, 'Арешт: конфіскація')
    },
    finish: (outcome: LiveOutcome) => applyEncounter(finishLiveBattle(game, outcome)),
    close: (towed?: readonly number[]) => {
      const next = closeEncounter(game, towed)
      setGame(next, game.encounter?.arrested ? 'Арешт: конфіскація' : 'Бій')
      const { island: held } = next
      // Back on the quay, the town tells what came of the battle.
      if (game.encounter?.harbour && held)
        setIslandNews(newsOf({ ...held, visitedOn: game.day - 1 }).filter(isBattleNews))
    },
    /** Kruk's ships are left alone after all: the captain goes back to the quay. */
    standDown: () => applyEncounter(fleeEncounter(game)),
    repair: () => {
      const outcome = repairWithTrophies(game)
      if (outcome.ok) setGame(outcome.state, 'Ремонт з трофеїв')
    },
  }

  const treasure = {
    findsShown,
    setFindsShown,
    isMapFound,
    dismissFound: () => setMapFound(false),
    payPilot: () => {
      const outcome = payPilotHere(game)
      if (!outcome.ok) {
        if (outcome.error === 'not-enough-gold')
          setNotice({ tone: 'error', text: 'Бракує дукатів для лоцмана.' })
        return
      }
      setGame(outcome.state, 'Таверна: старий лоцман')
      if (game.wonders?.map && outcome.state.wonders?.map)
        setNotice({
          tone: 'info',
          text: `Лоцман упізнав берег: ${whereabouts(outcome.state.wonders.map)}.`,
        })
    },
    drop: () => setGame(dropMap(game)),
    sellRelic: (relic: RelicId) => {
      const outcome = sellRelicHere(game, relic)
      if (!outcome.ok) return
      setGame(outcome.state, 'Антиквар: реліквія')
      setNotice({
        tone: 'profit',
        text: `Антиквар забрав зайву реліквію «${RELICS[relic].name}» за ${formatDucats(outcome.price)}.`,
      })
    },
    /** Drops anchor off the marked shore, if under way, and sends the boats in. */
    land: (party: PartyId, midDay?: MidDay) => {
      setGame(landHere(game.voyage ? dropAnchor(game, midDay) : game, party))
      setNotice(undefined)
    },
    dig: () => {
      const day = digHere(game)
      if (!day) return
      setGame(day.state, DAY_COSTS, dayParts(day))
      if (day.lapsed) setNotice({ tone: 'loss', text: describeLapsed(day.lapsed).trim() })
      if (day.starved) setNotice(hungerNotice(day.starved))
    },
    board: () => {
      const dig = game.wonders?.dig
      setGame(boardHere(game), 'Скарб')
      if (dig?.gold)
        setNotice({ tone: 'profit', text: `Скарб на борту: ${formatDucats(dig.gold)}.` })
    },
  }

  const kraken = {
    hold: () => {
      setGame(holdCourse(game))
      setNotice({ tone: 'info', text: 'Тримаємо курс у темну воду. До завтра ще можна звернути.' })
    },
    turn: () => {
      setGame(turnFromKraken(game))
      setNotice({ tone: 'info', text: 'Обійшли темну воду стороною.' })
    },
    finish: (outcome: KrakenOutcome) => {
      setGame(finishKraken(game, outcome), 'Кракен: здобич')
      setNotice(undefined)
    },
    leave: () => setGame(leaveKraken(game)),
  }

  const galleon = {
    payDiver: () => {
      const outcome = payDiverHere(game)
      if (!outcome.ok) {
        if (outcome.error === 'not-enough-gold')
          setNotice({ tone: 'error', text: 'Бракує дукатів для нирця.' })
        return
      }
      setGame(outcome.state, 'Таверна: старий нирець')
      const site = outcome.state.wonders?.galleon?.site
      if (site)
        setNotice({
          tone: 'info',
          text: `Галеон лежить ${WRECK_SITES[site].where}. Місце позначено на карті.`,
        })
    },
    drop: () => setGame(dropGalleon(game)),
    /** Drops anchor over the wreck, if under way, and gets the bell ready. */
    moor: (midDay?: MidDay) => {
      setGame(moorHere(game.voyage ? dropAnchor(game, midDay) : game))
      setNotice(undefined)
    },
    dive: () => {
      const day = diveHere(game)
      if (!day) return
      setGame(day.state, DAY_COSTS, dayParts(day))
      if (day.lapsed) setNotice({ tone: 'loss', text: describeLapsed(day.lapsed).trim() })
      if (day.starved) setNotice(hungerNotice(day.starved))
    },
    finish: (outcome: DiveOutcome) => setGame(finishDive(game, outcome)),
    leave: () => {
      const next = leaveGalleon(game)
      const gold = next.player.gold - game.player.gold
      setGame(next, 'Затонулий галеон')
      if (gold > 0) setNotice({ tone: 'profit', text: `З галеона піднято: ${formatDucats(gold)}.` })
    },
  }

  /** The storm is over: the ship as it left her, and the card that tells of it. */
  const weather = (weathered: Weathered | undefined) => {
    if (!weathered) return
    setGame(weathered.state)
    setSeaEvent(weathered.event)
    if (weathered.state.voyage?.drifting && !game.voyage?.drifting)
      setNotice(driftNotice(weathered.state))
  }

  const storm = {
    takeHelm: () => setGame(takeHelm(game)),
    trustCrew: () => weather(trustCrew(game)),
    finish: (run: StormRun) => weather(finishStorm(game, run)),
  }

  const whale = {
    land: () => setGame(landOnWhale(game)),
    pass: () => {
      setGame(passWhale(game))
      setNotice({ tone: 'info', text: 'Дивний острів лишився за кормою.' })
    },
    finish: (landing: Landing) => setGame(finishLanding(game, landing)),
    close: () => setGame(endWhale(game)),
    sellAmbergris: () => {
      const outcome = sellAmbergrisHere(game)
      if (!outcome.ok) return
      setGame(outcome.state, 'Аптекар: амбра')
      setNotice({
        tone: 'profit',
        text: `Аптекар забрав ${formatAmount(outcome.pounds)} фунтів амбри за ${formatDucats(outcome.total)}.`,
      })
    },
  }

  const dutchman = {
    board: () => setGame(boardDutchman(game)),
    pass: () => {
      setGame(passDutchman(game))
      setNotice({ tone: 'info', text: 'Корабель без вогнів розтанув у тумані.' })
    },
    finish: (boarding: Boarding) => setGame(finishBoarding(game, boarding)),
    stow: () => {
      const next = stowLetters(game)
      setGame(next)
      const letters = next.wonders?.dutchman
      if (letters)
        setNotice({ tone: 'info', text: `Листи мертвих у каюті. Їх треба довезти ${portTo(letters.port)}.` })
    },
    keepSeals: () => {
      setGame(keepSeals(game))
      setNotice({
        tone: 'info',
        text: 'До ранку шепіт стих. Зверху лежав чистий аркуш із твоїм ім’ям і завтрашньою датою.',
      })
    },
    breakSeal: () => {
      const next = breakSeal(game)
      const gold = next.player.gold - game.player.gold
      setGame(next, 'Листи з «Летючого голландця»')
      setNotice(
        gold > 0
          ? { tone: 'profit', text: `Під печаткою був старий вексель: ${formatDucats(gold)}.` }
          : { tone: 'loss', text: 'Під печаткою був порох. Частина листів розсипалася.' },
      )
    },
    deliver: () => {
      const next = deliverLetters(game)
      const gold = next.player.gold - game.player.gold
      setGame(next, 'Листи з «Летючого голландця»')
      setNotice({ tone: 'profit', text: `За листи родини віддячили: ${formatDucats(gold)}.` })
    },
    drop: () => setGame(dropLetters(game)),
  }

  const island = {
    /** Ashore; a ship that has moved off is not. */
    isShown: islandNews !== undefined && !game.voyage && canLandOnIsland(game),
    news: islandNews ?? [],
    /** Drops anchor off the beach, if under way, and takes the boat in. */
    land: (midDay?: MidDay) => {
      const lying = game.voyage ? dropAnchor(game, midDay) : game
      if (!canLandOnIsland(lying)) return
      setGame(lying)
      goAshore(lying)
      setNotice(undefined)
    },
    leave: () => setIslandNews(undefined),
    giveGrain: () => setGame(giveGrain(game)),
    build: (id: BuildingId) => setGame(giveToBuilding(game, id)),
    takeWood: () => setGame(takeWreckWood(game)),
    readLetter: () => setGame(readLetter(game)),
    /** The chancery of this port puts its seal under the council's letter. */
    getSeal: () => setGame(getSeal(game), 'Дарунок до листа ради'),
    village: {
      found: (name: string) => {
        setGame(foundVillage(game, name))
        setIslandNews([{ kind: 'founding', day: game.day, name: tidyName(name) }])
      },
      grow: () => {
        const { village } = game.island ?? {}
        if (!village) return
        setGame(foundTown(game))
        setIslandNews([{ kind: 'town', day: game.day, name: village.name }])
      },
      openPort: () => {
        const { village } = game.island ?? {}
        if (!village) return
        setGame(foundPort(game))
        setIslandNews([{ kind: 'port', day: game.day, name: village.name }])
      },
      freeCity: () => {
        const { village } = game.island ?? {}
        if (!village) return
        setGame(foundCity(game))
        setIslandNews([{ kind: 'city', day: game.day, name: village.name }])
      },
      writeToCrown: (crown: CrownId) => setGame(writeToCrown(game, crown)),
      strikeBell: () => setGame(strikeBell(game)),
      burnLetter: () => setGame(burnKingsLetter(game)),
      signLetter: () => {
        setGame(signKingsLetter(game), 'Платня від короля')
        setIslandNews([{ kind: 'ending', day: game.day, ending: 'governor' }])
      },
      raiseFlag: (kind: TowerEndingId) => {
        setGame(raiseFlag(game, kind))
        setIslandNews([{ kind: 'ending', day: game.day, ending: kind }])
      },
      takeTomeShip: () => {
        setGame(takeTomeShip(game))
        setIslandNews([])
      },
      sellToDealer: (goodId: GoodId) => setGame(sellToDealer(game, goodId), 'Скупник на острові'),
      raiseSeals: () => {
        setGame(raiseSeals(game))
        setIslandNews([{ kind: 'dawn', day: game.day, way: 'seals' }])
      },
      lightLights: (lights: readonly number[]) => {
        const next = lightFalseLights(game, lights)
        setGame(next)
        const held = next.island?.village?.town?.port?.city?.held
        setIslandNews(held ? [{ kind: 'dawn', ...held }] : [])
      },
      meetSquadron: () => {
        setGame(meetSquadron(game))
        setIslandNews([])
      },
      moveSavings: (amount: number) => setGame(moveSavings(game, amount), 'Банк на острові'),
      buyChests: () => setGame(buyHospitalChests(game), 'Ліки'),
      repair: () => setGame(repairInTown(game), 'Ремонт'),
      meetRequest: () => {
        const index = game.island?.village?.requests.length ?? 0
        setGame(meetRequest(game))
        setIslandNews([{ kind: 'request', day: game.day, index }])
      },
      sell: (goodId: MarketGoodId) => setGame(sellInVillage(game, goodId), 'Ринок на острові'),
      buyCatch: () => setGame(buyCatch(game), 'Ринок на острові'),
      signSailors: () => setGame(signSailors(game), 'Найм матросів'),
      loadBarrels: () => setGame(loadBarrels(game), 'Провізія'),
      mendHull: () => setGame(mendHull(game)),
      buyRare: (berth: Berth) => setGame(buyFromMerchant(game, berth), 'Чужий купець'),
      buyPlunder: () => setGame(buyPlunder(game), 'Здобич Крука'),
      payPieter: () => {
        setGame(payPieter(game))
        setIslandNews([{ kind: 'pieter', day: game.day, state: 'repaid' }])
      },
      answerKruk: (choice: KrukAnswer) => {
        setGame(answerKruk(game, choice), 'Відкуп Крукові')
        // A refusal is told of after the battle.
        setIslandNews(choice === 'refused' ? [] : [{ kind: 'answer', day: game.day, choice }])
      },
      layFalseTrail: (id: FalseTrailId) => setGame(layFalseTrail(game, id), 'Хибний слід'),
      expelSpy: () => setGame(expelSpy(game)),
      clearHouse: (place: QuarterPlaceId) => setGame(giveQuarterWood(game, place)),
      takePage: (place: QuarterPlaceId) => setGame(takePage(game, place)),
      takeFind: (place: QuarterPlaceId) => setGame(takeFind(game, place), 'Скринька засновника'),
      readPage: (page: JournalPageId) => setGame(readPage(game, page)),
      decideLamp: (lamp: Lamp) => {
        setGame(decideLamp(game, lamp))
        setIslandNews([{ kind: 'lamp', day: game.day, state: lamp }])
      },
      decideBoat: (choice: BoatChoice) => {
        setGame(decideBoat(game, choice), 'Срібло за мовчання')
        setIslandNews([{ kind: 'boat', day: game.day, choice }])
      },
    },
    boardSettlers: () => setGame(boardSettlers(game)),
    tellTale: () => setGame(tellTale(game), 'Чутка в таверні'),
    answerSaldana: (answer: SaldanaAnswer) => setGame(answerSaldana(game, answer)),
  }

  /** Out of gaol: buys the old hoy at the gate. */
  const leavePrison = () => {
    const outcome = buyOldHoy(game)
    if (!outcome.ok) return
    setGame(outcome.state, 'Старий хой')
    setNotice({ tone: 'info', text: 'Ти знову капітан, хоч і старого хоя.' })
  }

  /** Ends a race before its last day, with what the captain has now. */
  const finishRace = asRaceAction(
    () => ({ kind: 'finish' }),
    () => setGame(game),
  )

  const openPort = () => {
    setPortOpen(true)
    setJustArrived(false)
  }

  const closePort = useCallback(() => {
    setPortOpen(false)
    setJustArrived(false)
  }, [])

  return {
    game,
    notice,
    saveFailed,
    retrySave,
    leavePrison,
    finishRace,
    buy: asRaceAction((goodId: GoodId, quantity: number) => ({ kind: 'buy', goodId, quantity }), buy),
    sell: asRaceAction(
      (goodId: GoodId, quantity: number) => ({ kind: 'sell', goodId, quantity }),
      sell,
    ),
    buyToStore,
    sellFromStore,
    smugglingConfirmed,
    buyWorkshop,
    buyWarehouse,
    upgradeWarehouse,
    upgradeWorkshop,
    buyHouse,
    buyManor,
    collectRent,
    buyLicence,
    makeAmends,
    buyPardon,
    hearRumour: asRaceAction((about: PortId) => ({ kind: 'rumour', about }), hearRumourAbout),
    takeBarDeal,
    takeWagerPrize,
    tavernGame,
    boardPassengers,
    takeErrand,
    supplyErrand,
    store,
    take,
    nextDay: asRaceAction(() => ({ kind: 'wait' }), nextDay),
    shipyard,
    supplies,
    crew,
    bank,
    steward,
    convoy,
    learnSkill,
    achievements,
    treasure,
    kraken,
    galleon,
    whale,
    dutchman,
    island,
    errandReport: errandReports[0],
    dismissErrandReport: () => setErrandReports((waiting) => waiting.slice(1)),
    levelsGained,
    dismissLevelUp: () => setLevelsGained(0),
    isReading,
    setReading,
    storm,
    sea: {
      dayFraction,
      speed: pace,
      speeds: speedsFor(isFarOut),
      setSpeed,
      isPaused,
      togglePause: () => setPaused((paused) => !paused),
      justArrived,
      event: seaEvent,
      isInTrouble: seaEvent !== undefined || game.storm !== undefined,
      pirates,
      dismissEvent: () => setSeaEvent(undefined),
      luckyEvent,
      dismissLuckyEvent: () => setLuckyEvent(undefined),
      holdClock: setHeld,
      steer,
      attack,
      anchor,
      skip,
      cutTow: () => {
        setGame(cutTow(game))
        setNotice({
          tone: 'info',
          text: 'Буксир кинуто: трофеї лишилися дрейфувати, ми йдемо своїм ходом.',
        })
      },
      isPortShown,
      openPort,
      closePort,
    },
  }
}

/** «Венеція тепер велике місто.» for towns that changed class today. */
const describeTownChanges = (changes: readonly TownChange[]): string =>
  changes
    .map(({ portId, to }) => `${PORTS[portId].name} тепер ${TOWN_CLASS_NAMES[to].toLowerCase()}.`)
    .join(' ')

/** «Капітан продав «Чайку» в Генуї за 1 200 дукатів.» for orders carried out today. */
const fleetNotice = (
  before: GameState,
  sold: readonly SoldConvoyShip[] = [],
  dismissed: readonly string[] = [],
): Notice => ({
  tone: sold.length > 0 ? 'profit' : 'info',
  text: [
    ...sold.map(
      ({ name, port, ducats }) =>
        `Капітан продав «${name}» в порту ${PORTS[port].name} за ${formatDucats(ducats)}.`,
    ),
    ...dismissed.map((id) => {
      const convoy = before.convoys?.find((each) => each.id === id)
      return `Команду «${convoy?.name ?? 'корабля'}» розпущено, корабель стоїть у порту.`
    }),
  ].join(' '),
})

/** «Капітан Нуну Велью («Чайка») досяг рівня 9.» for each hired captain promoted today. */
const promotionNotice = (promoted: readonly Promotion[]): Notice => ({
  tone: 'profit',
  text: promoted
    .map(({ captain, ship, level }) => `Капітан ${captain} («${ship}») досяг рівня ${level}.`)
    .join(' '),
})

/** «Чайка» вивантажила на острові: 60 зерна, 20 дерева. */
const deliveryNotice = (deliveries: readonly ConvoyDelivery[]): Notice => ({
  tone: 'profit',
  text: deliveries
    .map(({ name, given }) =>
      given.length > 0
        ? `«${name}», острів: вивантажено ${listGoods(given)}.`
        : `«${name}», острів: усього вдосталь, вантаж лишився в трюмі.`,
    )
    .join(' '),
})

const RAID_TEXT = {
  escaped: 'утекла',
  'beat-pirates': 'відбилася',
  robbed: 'програла бій і втратила вантаж',
} as const satisfies Record<ConvoyRaid['outcome'], string>

/** «На «Чайку» напали корсари: утекла.» for the day's raids on convoys. */
const raidNotice = (state: GameState, raids: readonly ConvoyRaid[]): Notice => ({
  tone: raids.some(({ outcome }) => outcome === 'robbed') ? 'loss' : 'info',
  text: raids
    .map(({ id, pirate, outcome }) => {
      const name = state.convoys?.find((convoy) => convoy.id === id)?.name ?? 'конвой'
      return `На «${name}» напав ${NPCS[pirate].name}: ${RAID_TEXT[outcome]}.`
    })
    .join(' '),
})
