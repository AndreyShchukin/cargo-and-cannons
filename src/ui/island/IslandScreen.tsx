import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BUILDINGS,
  BUILDING_IDS,
  CITY_BUILDING_IDS,
  EPOCHS,
  FREE_PORT_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  WRECK_WOOD,
  type BuildingId,
  type BuildingSpec,
  type CityBuildingId,
  type FreePortBuildingId,
  type TownBuildingId,
  type VillageBuildingId,
} from '../../data/island.ts'
import type { TowerEndingId } from '../../data/endings.ts'
import type { CrownId } from '../../data/freeCity.ts'
import type { GoodId } from '../../data/goods.ts'
import {
  JOURNAL_PAGE_IDS,
  QUARTER_PLACE_IDS,
  type JournalPageId,
  type QuarterPlaceId,
} from '../../data/oldQuarter.ts'
import type { FalseTrailId } from '../../data/saldana.ts'
import { type BoatChoice, type MarketGoodId } from '../../data/village.ts'
import {
  ageOf,
  buildingsNow,
  builtCount,
  givenTo,
  grainDays,
  grainRoom,
  isCampComplete,
  isGoodWinter,
  isBuilt,
  journalOf,
  peopleOf,
  siteOf,
  winterEnd,
  type Island,
  type IslandEvent,
} from '../../engine/island.ts'
import { isUnexplored } from '../../engine/oldQuarter.ts'
import { areGoalsMet, endingOf, goalsMet, goalsOf, homesOf } from '../../engine/village.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import { canRaiseFlag } from '../../state/endings.ts'
import { endingNow, type GameState } from '../../state/game.ts'
import { goodsToGive, grainToGive } from '../../state/island.ts'
import { NO_RAIDERS, type KrukAnswer } from '../../engine/raiders.ts'
import { merchantsOf, type Berth, type Lamp } from '../../engine/secrecy.ts'
import { canStrikeBell, nightNow } from '../../state/bellNight.ts'
import { cityNow, isCityAhead } from '../../state/freeCity.ts'
import { isPieterAsking, raidersNow } from '../../state/raiders.ts'
import { hasPage, pagesToRead, quarterNow } from '../../state/oldQuarter.ts'
import { saldanaNow, spyBerth } from '../../state/saldana.ts'
import { isLampOutForGood, isLampUndecided, secrecyNow } from '../../state/secrecy.ts'
import {
  canFoundCity,
  canFoundPort,
  canFoundTown,
  canFoundVillage,
  isBoatHere,
  requestHere,
} from '../../state/village.ts'
import { formatDays, humanName } from '../format.ts'
import { Figure } from '../people/Person.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import campArt from './art/camp.svg?url'
import { Story } from '../story/Story.tsx'
import { BUILDING_ART, CITY_ART, PORT_ART, TOWN_ART, VILLAGE_ART } from './islandArt.ts'
import { ILSE_LOOK, RESIDENT_LOOKS } from './islandLooks.ts'
import { EndingChip } from './ending/EndingChip.tsx'
import { HARBOUR_NAME } from './ending/endingText.ts'
import { Epilogue } from './ending/Epilogue.tsx'
import { FlagTower } from './ending/FlagTower.tsx'
import { useIsGone } from './whoIsLeft.ts'
import {
  BoatCard,
  CouncilView,
  GrowingView,
  HospitalView,
  isPortAhead,
  isTownAhead,
  MarketView,
  NamingView,
  ShipyardView,
  TavernView,
  TownAhead,
  VillageAhead,
  WorkshopView,
} from './VillageViews.tsx'
import { BellMark, Chip, EpochTrack, Panel, Quote, SupplyBar, TentMark } from './IslandParts.tsx'
import { BankView, FortView, MerchantsView, PortAhead, PortFoundingView } from './PortViews.tsx'
import {
  CityAhead,
  CityFoundingView,
  GuardshipView,
  MintView,
} from './CityViews.tsx'
import { BellTower } from './night/BellTower.tsx'
import { FalseLights } from './night/FalseLights.tsx'
import { KingsTable } from './night/KingsTable.tsx'
import { NightHarbour } from './night/NightHarbour.tsx'
import { SealsDawn } from './night/SealsDawn.tsx'
import { TownHall } from './TownHall.tsx'
import { LanternRoom } from './LanternRoom.tsx'
import { QuarterView } from './OldQuarter.tsx'
import { SchoolView } from './SchoolView.tsx'
import { SaldanaLetters } from './SaldanaLetters.tsx'
import { SaldanaMap } from './SaldanaMap.tsx'
import { KrukView } from './RaiderViews.tsx'
import { KRUK_NOTE, moodOf } from './raiderText.ts'
import { LighthouseView, SecrecyChip, SecrecyView } from './SecrecyViews.tsx'
import { IslandScene, type IslandSpot } from './IslandScene.tsx'
import {
  BUILDING_TEXT,
  campLine,
  eventNews,
  EVENT_TITLE,
  ISLAND_NAME,
  listGoods,
  siteStatus,
} from './islandText.ts'

/** Buildings with a door of their own on the quay. */
type QuayBuildingId = VillageBuildingId | TownBuildingId | FreePortBuildingId | CityBuildingId

type PlaceId =
  | 'camp'
  | 'houses'
  | 'wreck'
  | 'ship'
  | 'council'
  | 'kruk'
  | 'merchants'
  | 'quarter'
  | 'bell'
  | 'night'
  | 'flag'
  | QuayBuildingId

type View =
  | 'harbour'
  | 'camp'
  | 'build'
  | 'wreck'
  | 'journal'
  | 'naming'
  | 'growing'
  | 'opening'
  | 'freeing'
  | 'council'
  | 'secrecy'
  | 'kruk'
  | 'merchants'
  | 'map'
  | 'letters'
  | 'quarter'
  | 'bell'
  | 'night'
  | 'lights'
  | 'seals'
  | 'flag'
  | 'epilogue'
  | QuayBuildingId

type IslandScreenProps = {
  game: GameState
  island: Island
  /** What happened since the last landing, told once on coming ashore. */
  news: readonly IslandEvent[]
  onGiveGrain: () => void
  onBuild: (id: BuildingId) => void
  onTakeWood: () => void
  village: VillageActions
  onLeave: () => void
}

/** What the captain can do once the camp is a village, or about to be one. */
export type VillageActions = {
  found: (name: string) => void
  grow: () => void
  openPort: () => void
  freeCity: () => void
  writeToCrown: (crown: CrownId) => void
  strikeBell: () => void
  burnLetter: () => void
  signLetter: () => void
  raiseFlag: (kind: TowerEndingId) => void
  takeTomeShip: () => void
  sellToDealer: (goodId: GoodId) => void
  raiseSeals: () => void
  lightLights: (lights: readonly number[]) => void
  meetSquadron: () => void
  moveSavings: (amount: number) => void
  buyChests: () => void
  repair: () => void
  meetRequest: () => void
  sell: (goodId: MarketGoodId) => void
  buyCatch: () => void
  signSailors: () => void
  loadBarrels: () => void
  mendHull: () => void
  decideBoat: (choice: BoatChoice) => void
  decideLamp: (lamp: Lamp) => void
  buyRare: (berth: Berth) => void
  buyPlunder: () => void
  payPieter: () => void
  answerKruk: (choice: KrukAnswer) => void
  layFalseTrail: (id: FalseTrailId) => void
  expelSpy: () => void
  clearHouse: (place: QuarterPlaceId) => void
  takePage: (place: QuarterPlaceId) => void
  takeFind: (place: QuarterPlaceId) => void
  readPage: (page: JournalPageId) => void
}

type Place = IslandSpot<PlaceId> & { note: string }

const VILLAGE_PLACES: readonly Place[] = [
  {
    id: 'council',
    label: 'Рада',
    note: 'Прохання людей',
    at: { x: 452, y: 236 },
    box: { x: 416, y: 218, w: 74, h: 208 },
  },
  {
    id: 'market',
    label: 'Ринок',
    note: 'Продати й купити',
    at: { x: 326, y: 318 },
    box: { x: 256, y: 300, w: 146, h: 126 },
  },
  {
    id: 'tavern',
    label: 'Таверна',
    note: 'Матроси та їжа',
    at: { x: 184, y: 262 },
    box: { x: 116, y: 244, w: 138, h: 182 },
  },
  {
    id: 'workshop',
    label: 'Майстерня',
    note: 'Ремонт корабля',
    at: { x: 695, y: 262 },
    box: { x: 632, y: 244, w: 128, h: 182 },
  },
  {
    id: 'camp',
    label: 'Люди',
    note: 'Хати і припаси',
    at: { x: 58, y: 296 },
    box: { x: 4, y: 278, w: 110, h: 148 },
  },
]

const TOWN_PLACES: readonly Place[] = [
  {
    id: 'council',
    label: 'Рада',
    note: 'Прохання',
    at: { x: 462, y: 250 },
    box: { x: 426, y: 232, w: 70, h: 194 },
  },
  {
    id: 'market',
    label: 'Ринок',
    note: 'Торгівля',
    at: { x: 326, y: 284 },
    box: { x: 228, y: 266, w: 194, h: 160 },
  },
  {
    id: 'tavern',
    label: 'Таверна',
    note: 'Матроси',
    at: { x: 114, y: 262 },
    box: { x: 4, y: 244, w: 220, h: 182 },
  },
  {
    id: 'hospital',
    label: 'Лікарня',
    note: 'Ліки',
    at: { x: 558, y: 264 },
    box: { x: 498, y: 246, w: 124, h: 180 },
  },
  {
    id: 'camp',
    label: 'Склад',
    note: 'Люди, хліб',
    at: { x: 698, y: 248 },
    box: { x: 628, y: 230, w: 138, h: 196 },
  },
  {
    id: 'workshop',
    label: 'Майстерня',
    note: 'Латки',
    at: { x: 818, y: 298 },
    box: { x: 768, y: 280, w: 96, h: 146 },
  },
  {
    id: 'shipyard',
    label: 'Верф',
    note: 'Ремонт',
    at: { x: 990, y: 268 },
    box: { x: 868, y: 250, w: 240, h: 194 },
  },
  {
    id: 'lighthouse',
    label: 'Маяк',
    note: 'Темний',
    at: { x: 188, y: 160 },
    box: { x: 60, y: 92, w: 84, h: 106 },
  },
]

/** The port's quay; the hospital and the workshop have moved into the narrow houses by the slipway. */
const PORT_PLACES: readonly Place[] = [
  {
    id: 'lighthouse',
    label: 'Маяк',
    note: 'Темний',
    at: { x: 180, y: 138 },
    box: { x: 50, y: 92, w: 84, h: 104 },
  },
  {
    id: 'tavern',
    label: 'Таверна',
    note: 'Матроси',
    at: { x: 104, y: 238 },
    box: { x: 0, y: 200, w: 160, h: 226 },
  },
  {
    id: 'school',
    label: 'Школа',
    note: 'Журнал міста',
    at: { x: 212, y: 184 },
    box: { x: 162, y: 156, w: 76, h: 270 },
  },
  {
    id: 'market',
    label: 'Ринок',
    note: 'Торгівля',
    at: { x: 326, y: 232 },
    box: { x: 240, y: 216, w: 170, h: 210 },
  },
  {
    id: 'council',
    label: 'Рада',
    note: 'Прохання',
    at: { x: 438, y: 284 },
    box: { x: 412, y: 266, w: 56, h: 160 },
  },
  {
    id: 'bank',
    label: 'Банк',
    note: 'Скриня',
    at: { x: 531, y: 190 },
    box: { x: 470, y: 174, w: 126, h: 252 },
  },
  {
    id: 'camp',
    label: 'Склад',
    note: 'Люди, хліб',
    at: { x: 678, y: 190 },
    box: { x: 610, y: 174, w: 134, h: 252 },
  },
  {
    id: 'hospital',
    label: 'Лікарня',
    note: 'Ліки',
    at: { x: 790, y: 236 },
    box: { x: 746, y: 218, w: 57, h: 208 },
  },
  {
    id: 'workshop',
    label: 'Майстерня',
    note: 'Латки',
    at: { x: 838, y: 290 },
    box: { x: 804, y: 272, w: 62, h: 154 },
  },
  {
    id: 'quarter',
    label: 'Старий квартал',
    note: 'Перше місто',
    at: { x: 862, y: 172 },
    box: { x: 804, y: 188, w: 114, h: 82 },
  },
  {
    id: 'fort',
    label: 'Форт',
    note: 'Гармати',
    at: { x: 1040, y: 176 },
    box: { x: 920, y: 160, w: 160, h: 98 },
  },
  {
    id: 'shipyard',
    label: 'Верф',
    note: 'Ремонт',
    at: { x: 1000, y: 284 },
    box: { x: 868, y: 266, w: 240, h: 178 },
  },
]

/** Where the city's quay differs from the port's: the hall, the mint and Tomé's ship want room. */
const CITY_SPOTS: Partial<Record<PlaceId, Pick<Place, 'at' | 'box'>>> = {
  tavern: { at: { x: 56, y: 250 }, box: { x: 0, y: 216, w: 80, h: 210 } },
  bank: { at: { x: 122, y: 204 }, box: { x: 82, y: 186, w: 78, h: 240 } },
  school: { at: { x: 210, y: 166 }, box: { x: 162, y: 148, w: 76, h: 278 } },
  market: { at: { x: 283, y: 262 }, box: { x: 240, y: 244, w: 86, h: 182 } },
  lighthouse: { at: { x: 184, y: 116 }, box: { x: 50, y: 88, w: 84, h: 98 } },
}

const HALL_PLACE: Place = {
  id: 'hall',
  label: 'Ратуша',
  note: 'Рада й листи',
  at: { x: 512, y: 232 },
  box: { x: 414, y: 96, w: 196, h: 330 },
}

/** Until the hall is built the council still meets under the old bell beside its walls. */
const HALL_SITE_PLACE: Place = {
  ...HALL_PLACE,
  at: { x: 540, y: 246 },
  box: { x: 474, y: 228, w: 136, h: 198 },
}
const BELL_PLACE: Place = {
  id: 'council',
  label: 'Рада',
  note: 'Прохання',
  at: { x: 440, y: 290 },
  box: { x: 412, y: 262, w: 60, h: 164 },
}

/** The bell in the tower, once it can be struck; by night it leads back to the squadron. */
const TOWER_BOX: Pick<Place, 'at' | 'box'> = {
  at: { x: 512, y: 128 },
  box: { x: 450, y: 60, w: 124, h: 100 },
}
const STRIKE_PLACE: Place = {
  id: 'bell',
  label: 'Вдарити в дзвін',
  note: 'Усе готове',
  isCalling: true,
  ...TOWER_BOX,
}
const NIGHT_PLACE: Place = {
  id: 'night',
  label: 'Ніч дзвону',
  note: 'Ескадра чекає',
  isCalling: true,
  ...TOWER_BOX,
}

const FLAG_PLACE: Place = {
  id: 'flag',
  label: 'Підняти прапор',
  note: 'Вирішуй',
  isCalling: true,
  ...TOWER_BOX,
}

const bellPlaces = (game: GameState): readonly Place[] => {
  if (canRaiseFlag(game)) return [FLAG_PLACE]
  if (nightNow(game)) return [NIGHT_PLACE]
  return canStrikeBell(game) ? [STRIKE_PLACE] : []
}

const MINT_PLACE: Place = {
  id: 'mint',
  label: 'Монетний двір',
  note: 'Монета з дзвоном',
  at: { x: 366, y: 186 },
  box: { x: 328, y: 168, w: 84, h: 258 },
}

const GUARDSHIP_PLACE: Place = {
  id: 'guardship',
  label: 'Корабель Томе',
  note: 'На варті',
  at: { x: 82, y: 524 },
  box: { x: 12, y: 430, w: 142, h: 116 },
}

/** On the stocks she takes the slip, and the yard's own sign moves to the crane. */
const GUARDSHIP_SITE_PLACE: Place = {
  ...GUARDSHIP_PLACE,
  at: { x: 1016, y: 304 },
  box: { x: 940, y: 272, w: 168, h: 172 },
}
const YARD_BY_THE_CRANE: Pick<Place, 'at' | 'box'> = {
  at: { x: 906, y: 350 },
  box: { x: 868, y: 306, w: 72, h: 120 },
}

/** Tome's ship has left with the captain, or the king's own galleon lies in her place. */
const isGuardshipGone = ({ village }: Island): boolean => {
  const ending = village && endingOf(village)
  return ending?.kind === 'governor' || ending?.shipOn !== undefined
}

/** The free city's quay: the port's, with the council's three works in it. */
const cityPlaces = (island: Island): readonly Place[] => {
  const isAfloat = isBuilt(island, 'guardship')
  const kept = PORT_PLACES.filter(({ id }) => id !== 'council').map((place) => ({
    ...place,
    ...CITY_SPOTS[place.id],
    ...(place.id === 'shipyard' && !isAfloat && YARD_BY_THE_CRANE),
  }))
  return [
    ...kept,
    MINT_PLACE,
    ...(isBuilt(island, 'hall') ? [HALL_PLACE] : [HALL_SITE_PLACE, BELL_PLACE]),
    ...(isGuardshipGone(island) ? [] : [isAfloat ? GUARDSHIP_PLACE : GUARDSHIP_SITE_PLACE]),
  ]
}

const PORT_SHIP_PLACE: Place = {
  id: 'ship',
  label: 'Твій корабель',
  note: 'У море',
  at: { x: 262, y: 524 },
  box: { x: 160, y: 430, w: 190, h: 116 },
}

/** The strangers' berths, while anybody lies there. */
const MERCHANTS_PLACE: Place = {
  id: 'merchants',
  label: 'Чужі купці',
  note: 'Торгують',
  at: { x: 694, y: 524 },
  box: { x: 570, y: 432, w: 256, h: 112 },
}

const SHIP_PLACE: Place = {
  id: 'ship',
  label: 'Корабель',
  note: 'У море',
  at: { x: 262, y: 520 },
  box: { x: 180, y: 430, w: 170, h: 112 },
}

/** Kruk's anchorage, once he has come. */
const KRUK_PLACE: Place = {
  id: 'kruk',
  label: 'Крук',
  note: 'Чекає',
  at: { x: 690, y: 520 },
  box: { x: 590, y: 436, w: 200, h: 106 },
}

/** What stands beside a place's name today. */
const noteOf = (island: Island, { id, note }: Place): string => {
  if (isQuayBuilding(id) && !isBuilt(island, id)) return siteStatus(siteOf(island, id), id)
  const { lamp, merchant } = island.village?.town?.secrecy ?? {}
  if (id === 'market' && merchant) return 'Чужинець'
  if (id === 'lighthouse') return lamp === undefined ? 'Вирішуй' : LAMP_NOTE[lamp.state]
  return note
}

const LAMP_NOTE = { lit: 'Світить', dark: 'Темний' } as const

const krukPlace = ({ village }: Island, day: number): readonly Place[] => {
  const raiders = village?.town?.raiders
  // After the end Kruk stays only where there is something left to talk about.
  const ending = village && endingOf(village)?.kind
  if (raiders?.cameOn === undefined || (ending !== undefined && ending !== 'free')) return []
  const place = { ...KRUK_PLACE, note: KRUK_NOTE[moodOf(raiders, day)] }
  return [
    village?.town?.port
      ? { ...place, at: { x: 936, y: 524 }, box: { x: 840, y: 446, w: 190, h: 104 } }
      : place,
  ]
}

/** Where somebody waits for the captain's word or goods, in a port. */
const callingPlaces = (game: GameState): readonly PlaceId[] => [
  ...(requestHere(game) ? (['council', 'hall'] as const) : []),
  ...(isLampUndecided(game) ? (['lighthouse'] as const) : []),
  ...(isPieterAsking(game) ? (['tavern'] as const) : []),
  ...(raidersNow(game)?.isWaiting ? (['kruk'] as const) : []),
  ...(spyBerth(game) ? (['merchants'] as const) : []),
  ...(hasUnexplored(game) ? (['quarter'] as const) : []),
  ...(pagesToRead(game).length > 0 ? (['school'] as const) : []),
]

/** A house of the first town stands open, and something in it has not been found. */
const hasUnexplored = (game: GameState): boolean => {
  const quarter = quarterNow(game)
  return quarter !== undefined && QUARTER_PLACE_IDS.some((place) => isUnexplored(quarter, place))
}

const portPlaces = (game: GameState, island: Island): readonly Place[] => {
  const calling = callingPlaces(game)
  const secrecy = secrecyNow(game)
  const hasMerchants = secrecy !== undefined && merchantsOf(secrecy).length > 0
  return [
    ...(cityNow(game) ? cityPlaces(island) : PORT_PLACES),
    ...(hasMerchants ? [MERCHANTS_PLACE] : []),
    ...krukPlace(island, game.day),
    ...bellPlaces(game),
    PORT_SHIP_PLACE,
  ].map((place) => ({
    ...place,
    note: noteOf(island, place),
    // Under the hall's roof somebody can wait only once there is a roof.
    isCalling:
      place.isCalling === true ||
      (calling.includes(place.id) && (!isQuayBuilding(place.id) || isBuilt(island, place.id))),
  }))
}

const placesOf = (island: Island, day: number): readonly Place[] => [
  ...(island.village
    ? (island.village.town ? TOWN_PLACES : VILLAGE_PLACES).map((place) => ({
        ...place,
        note: noteOf(island, place),
      }))
    : CAMP_PLACES),
  ...krukPlace(island, day),
  SHIP_PLACE,
]

const QUAY_BUILDING_IDS: readonly string[] = [
  ...VILLAGE_BUILDING_IDS,
  ...TOWN_BUILDING_IDS,
  ...FREE_PORT_BUILDING_IDS,
  ...CITY_BUILDING_IDS,
]

const isQuayBuilding = (id: string): id is QuayBuildingId => QUAY_BUILDING_IDS.includes(id)

const CAMP_PLACES: readonly Place[] = [
  {
    id: 'camp',
    label: 'Табір',
    note: 'Люди і припаси',
    at: { x: 150, y: 318 },
    box: { x: 10, y: 300, w: 390, h: 126 },
  },
  {
    id: 'houses',
    label: 'Старі будинки',
    note: 'Будівництво',
    at: { x: 650, y: 272 },
    box: { x: 430, y: 256, w: 430, h: 170 },
  },
  {
    id: 'wreck',
    label: 'Уламки',
    note: 'Дошки з розбитого корабля',
    at: { x: 990, y: 330 },
    box: { x: 880, y: 312, w: 226, h: 136 },
  },
]

const SITE_SPOTS: readonly IslandSpot<BuildingId>[] = [
  { id: 'well', label: 'Криниця', at: { x: 404, y: 336 }, box: { x: 340, y: 318, w: 128, h: 100 } },
  { id: 'store', label: 'Склад', at: { x: 562, y: 270 }, box: { x: 500, y: 252, w: 126, h: 166 } },
  {
    id: 'garden',
    label: 'Городи',
    at: { x: 890, y: 270 },
    box: { x: 830, y: 252, w: 250, h: 100 },
  },
]

const VILLAGE_SPOTS: readonly IslandSpot<BuildingId>[] = VILLAGE_PLACES.flatMap(
  ({ id, label, at, box }) => (isQuayBuilding(id) ? [{ id, label, at, box }] : []),
)

/** Only what the present age still builds: the older houses have nothing to show there. */
const spotsOf = (
  places: readonly Place[],
  ids: readonly BuildingId[],
): readonly IslandSpot<BuildingId>[] =>
  places.flatMap(({ id, label, at, box }) =>
    isQuayBuilding(id) && ids.includes(id) ? [{ id, label, at, box }] : [],
  )

const PORT_SPOTS = spotsOf(PORT_PLACES, FREE_PORT_BUILDING_IDS)

const CITY_SITE_SPOTS = spotsOf(
  [MINT_PLACE, HALL_SITE_PLACE, GUARDSHIP_SITE_PLACE],
  CITY_BUILDING_IDS,
)

const SPOTS_OF_AGE = [
  SITE_SPOTS,
  VILLAGE_SPOTS,
  spotsOf(TOWN_PLACES, TOWN_BUILDING_IDS),
  PORT_SPOTS,
  CITY_SITE_SPOTS,
] as const

/** The camp on the island: the harbour view, and the windows that open from it. */
export const IslandScreen = ({
  game,
  island,
  news,
  onGiveGrain,
  onBuild,
  onTakeWood,
  village: actions,
  onLeave,
}: IslandScreenProps) => {
  // Ashore in the middle of the night of the bell, the captain finds the night first.
  const [view, setView] = useState<View>(() => (nightNow(game) ? 'night' : 'harbour'))
  const [readNews, setReadNews] = useState<readonly IslandEvent[]>()
  /** The house of the first town the captain is in, and the one looked at last. */
  const [room, setRoom] = useState<QuarterPlaceId>()
  const [lastRoom, setLastRoom] = useState<QuarterPlaceId>()
  const [building, setBuilding] = useState<BuildingId>(() => firstOpen(island))
  /** The story from before the game, told again from the journal. */
  const [isRetelling, setRetelling] = useState(false)
  const endRetelling = useCallback(() => setRetelling(false), [])
  const dialog = useRef<HTMLDivElement>(null)
  const isNight = nightNow(game) !== undefined
  const isInNight = view === 'lights' || view === 'seals'
  useEffect(() => dialog.current?.focus(), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isRetelling) return
      event.preventDefault()
      if (view === 'harbour') onLeave()
      else if (room) setRoom(undefined)
      else setView(isInNight && isNight ? 'night' : 'harbour')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, room, onLeave, isRetelling, isInNight, isNight])

  const { village } = island
  const secrecy = secrecyNow(game)
  const raiders = raidersNow(game) ?? NO_RAIDERS
  const saldana = saldanaNow(game)
  const quarter = quarterNow(game)
  const isInside = view === 'quarter' && room !== undefined
  const goBack = () => {
    if (isInside) setRoom(undefined)
    else setView(isInNight && isNight ? 'night' : 'harbour')
  }
  const backLabel = isInside
    ? 'До кварталу'
    : isInNight && isNight
      ? 'Інший шлях'
      : view === 'night'
        ? 'Справи міста'
        : 'До гавані'
  const canFound = canFoundVillage(game)
  const canGrow = canFoundTown(game)
  const canOpen = canFoundPort(game)
  const canFree = canFoundCity(game)
  const city = cityNow(game)
  const ending = endingNow(game)?.kind
  const isPort = village?.town?.port !== undefined
  const places = isPort ? portPlaces(game, island) : placesOf(island, game.day)
  const next = canFound
    ? 'naming'
    : canGrow
      ? 'growing'
      : canOpen
        ? 'opening'
        : canFree
          ? 'freeing'
          : isNight
            ? 'night'
            : canRaiseFlag(game)
              ? 'flag'
              : canStrikeBell(game)
                ? 'bell'
                : 'build'
  const pick = (place: PlaceId) => {
    if (place === 'ship') onLeave()
    else if (isQuayBuilding(place) && !isBuilt(island, place)) {
      setBuilding(place)
      setView('build')
    } else {
      setRoom(undefined)
      setView(place === 'houses' ? 'build' : place)
    }
  }

  const harbourButtons = (
    <>
      <button
        type="button"
        onClick={() => setView('journal')}
        className={`${INK_BUTTON} min-h-11 flex-1 px-5! short:px-3! sm:flex-none short:flex-1`}
      >
        Журнал
      </button>
      {saldana && (
        <button
          type="button"
          onClick={() => setView('map')}
          className={`${INK_BUTTON} min-h-11 flex-1 px-5! short:px-3! whitespace-nowrap sm:flex-none short:flex-1`}
        >
          Мапа<span className="max-sm:sr-only short:sr-only"> дона Енріке</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => setView(next)}
        className={`${SEAL_BUTTON} min-h-11 flex-1 px-5! short:px-3! whitespace-nowrap sm:flex-none short:flex-1`}
      >
        {NEXT_LABEL[next]}
      </button>
    </>
  )

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/55 backdrop-blur-[1px] sm:safe-p-3 short:p-0!">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="island-title"
        tabIndex={-1}
        className="relative flex h-full w-full max-w-6xl flex-col border-amber-900/70 bg-[#f4e9cc] safe-px-0 font-serif text-stone-800 shadow-2xl shadow-black/60 outline-none short:safe-p-0! sm:h-auto sm:max-h-full sm:rounded-md sm:border-4 sm:border-double short:h-full! short:max-w-none! short:rounded-none! short:border-0!"
      >
        <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-900/30 px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 sm:px-5 sm:pt-2.5 short:py-1.5!">
          {village ? (
            <BellMark className="h-11 w-10 shrink-0 short:h-8 short:w-7" />
          ) : (
            <TentMark className="h-11 w-10 shrink-0 short:h-8 short:w-7" />
          )}
          <div className="mr-auto min-w-0">
            <h1
              id="island-title"
              className="text-2xl leading-tight font-bold text-stone-900 sm:text-3xl short:text-xl!"
            >
              {village?.name ?? 'Табір на острові'}
            </h1>
            <p className="font-sans text-sm text-stone-600 short:hidden">
              {village
                ? `${ending ? HARBOUR_NAME[ending] : EPOCHS[ageOf(island)]}, ${ISLAND_NAME.toLowerCase().replace('святого брендана', 'Святого Брендана')}`
                : ISLAND_NAME}
            </p>
          </div>
          {/* On a phone lying on its side the harbour's buttons need the room of the head count. */}
          <ul
            className={`flex w-full gap-1.5 font-sans text-sm sm:w-auto sm:gap-2 sm:text-base short:w-auto short:text-sm! ${
              view === 'harbour' && isPort ? 'short:[&>li:first-child]:hidden' : ''
            }`}
          >
            {quarter && view === 'quarter' ? (
              <QuarterChips game={game} />
            ) : (
              <>
                <Chip>
                  <b>{peopleOf(island)}</b> {humanName(peopleOf(island))}
                </Chip>
                <Chip>
                  <b className={grainDays(island) < 5 ? LOSS_TEXT : ''}>
                    {grainDays(island) === 0
                      ? 'Хліба немає'
                      : `Їжі на ${formatDays(grainDays(island))}`}
                  </b>
                </Chip>
                {ending ? (
                  <EndingChip
                    ending={ending}
                    isOpen={view === 'epilogue'}
                    onOpen={() => setView('epilogue')}
                  />
                ) : secrecy ? (
                  <SecrecyChip
                    secrecy={secrecy}
                    isOpen={view === 'secrecy'}
                    onOpen={() => setView('secrecy')}
                  />
                ) : (
                  <Chip>
                    {village ? 'До містечка' : 'До села'}:{' '}
                    <b>
                      {village
                        ? `${goalsMet(village)} з ${goalsOf(village).length}`
                        : `${builtCount(island)} з ${BUILDING_IDS.length}`}
                    </b>
                  </Chip>
                )}
              </>
            )}
          </ul>
          {view !== 'harbour' && (
            <button
              type="button"
              onClick={goBack}
              className={`${INK_BUTTON} hidden min-h-11 whitespace-nowrap font-sans short:block`}
            >
              {backLabel}
            </button>
          )}
          {view === 'harbour' && isPort && (
            <div className="hidden gap-2 font-sans short:flex">{harbourButtons}</div>
          )}
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 short:px-3! short:py-2!">
          {view === 'harbour' && isPort && (
            <PortHarbour
              game={game}
              island={island}
              news={news}
              places={places}
              onPick={pick}
              isRead={readNews === news}
              onRead={() => setReadNews(news)}
            />
          )}
          {view === 'harbour' && !isPort && (
            <Harbour
              game={game}
              island={island}
              news={news}
              places={places}
              onPick={pick}
              buttons={harbourButtons}
            />
          )}
          {view === 'build' && (
            <BuildView
              game={game}
              island={island}
              building={building}
              onPick={setBuilding}
              onGive={() => onBuild(building)}
            />
          )}
          {view === 'camp' && <CampView game={game} island={island} onGive={onGiveGrain} />}
          {view === 'wreck' && <WreckView game={game} island={island} onTake={onTakeWood} />}
          {view === 'naming' && canFound && (
            <NamingView
              onFound={(name) => {
                actions.found(name)
                setBuilding('market')
                setView('harbour')
              }}
            />
          )}
          {village && view === 'growing' && canGrow && (
            <GrowingView
              village={village}
              onGrow={() => {
                actions.grow()
                setBuilding('hospital')
                setView('harbour')
              }}
            />
          )}
          {village && view === 'opening' && canOpen && (
            <PortFoundingView
              village={village}
              onFound={() => {
                actions.openPort()
                setBuilding('school')
                setView('harbour')
              }}
            />
          )}
          {village && view === 'freeing' && canFree && (
            <CityFoundingView
              village={village}
              onFound={() => {
                actions.freeCity()
                setBuilding('hall')
                setView('harbour')
              }}
            />
          )}
          {city && view === 'hall' && (
            <TownHall
              game={game}
              city={city}
              onWrite={actions.writeToCrown}
              onCouncil={() => setView('council')}
              onTower={() => setView(ending ? 'epilogue' : 'flag')}
            />
          )}
          {city && view === 'bell' && (
            <BellTower game={game} onStrike={actions.strikeBell} onRung={() => setView('night')} />
          )}
          {city?.night && view === 'night' && !city.night.isRefused && (
            <KingsTable
              game={game}
              onBurn={actions.burnLetter}
              onSign={() => {
                actions.signLetter()
                setView('epilogue')
              }}
            />
          )}
          {city?.night?.isRefused && view === 'night' && (
            <NightHarbour
              game={game}
              island={island}
              onWay={(way) => (way === 'battle' ? actions.meetSquadron() : setView(way))}
            />
          )}
          {city && view === 'lights' && (
            <FalseLights
              game={game}
              onLight={actions.lightLights}
              onDone={() => setView(nightNow(game) ? 'night' : 'harbour')}
            />
          )}
          {city?.night && view === 'seals' && (
            <SealsDawn
              game={game}
              onRaised={() => {
                actions.raiseSeals()
                setView('harbour')
              }}
            />
          )}
          {view === 'flag' && canRaiseFlag(game) && (
            <FlagTower
              game={game}
              onRaise={(kind) => {
                actions.raiseFlag(kind)
                setView('epilogue')
              }}
            />
          )}
          {ending && view === 'epilogue' && (
            <Epilogue island={island} ending={ending} onDone={() => setView('harbour')} />
          )}
          {view === 'mint' && <MintView />}
          {view === 'guardship' && (
            <GuardshipView
              game={game}
              onTake={() => {
                actions.takeTomeShip()
                setView('harbour')
              }}
            />
          )}
          {saldana && secrecy && view === 'map' && (
            <SaldanaMap
              saldana={saldana}
              secrecy={secrecy}
              day={game.day}
              gold={game.player.gold}
              onLay={actions.layFalseTrail}
              onLetters={() => setView('letters')}
            />
          )}
          {saldana && view === 'letters' && (
            <SaldanaLetters saldana={saldana} onBack={() => setView('map')} />
          )}
          {quarter && view === 'quarter' && !room && (
            <QuarterView
              game={game}
              quarter={quarter}
              from={lastRoom}
              onGive={actions.clearHouse}
              onEnter={(place) => {
                setRoom(place)
                setLastRoom(place)
              }}
            />
          )}
          {quarter && view === 'quarter' && room && (
            <LanternRoom
              place={room}
              quarter={quarter}
              onTakePage={() => actions.takePage(room)}
              onTakeFind={() => actions.takeFind(room)}
            />
          )}
          {view === 'school' && (
            <SchoolView
              game={game}
              onRead={actions.readPage}
              onQuarter={() => setView('quarter')}
            />
          )}
          {view === 'bank' && <BankView game={game} onMove={actions.moveSavings} />}
          {view === 'fort' && <FortView />}
          {view === 'merchants' && (
            <MerchantsView game={game} onBuy={actions.buyRare} onExpel={actions.expelSpy} />
          )}
          {view === 'hospital' && <HospitalView game={game} onBuy={actions.buyChests} />}
          {view === 'shipyard' && <ShipyardView game={game} onRepair={actions.repair} />}
          {secrecy && view === 'lighthouse' && (
            <LighthouseView
              secrecy={secrecy}
              isOutForGood={isLampOutForGood(game)}
              onDecide={(lamp) => {
                actions.decideLamp(lamp)
                setView('harbour')
              }}
            />
          )}
          {view === 'kruk' && raiders.cameOn !== undefined && (
            <KrukView
              game={game}
              raiders={raiders}
              onAnswer={(choice) => {
                actions.answerKruk(choice)
                setView('harbour')
              }}
            />
          )}
          {secrecy && view === 'secrecy' && (
            <SecrecyView
              game={game}
              island={island}
              secrecy={secrecy}
              onLighthouse={() => setView('lighthouse')}
            />
          )}
          {village && view === 'council' && (
            <CouncilView game={game} village={village} onMeet={actions.meetRequest} />
          )}
          {village && view === 'market' && (
            <MarketView
              game={game}
              village={village}
              onSell={actions.sell}
              onBuyCatch={actions.buyCatch}
              onBuyRare={actions.buyRare}
              onBuyPlunder={actions.buyPlunder}
              onDeal={actions.sellToDealer}
            />
          )}
          {village && view === 'tavern' && (
            <TavernView
              game={game}
              village={village}
              onSign={actions.signSailors}
              onLoad={actions.loadBarrels}
              onPayPieter={actions.payPieter}
            />
          )}
          {village && view === 'workshop' && <WorkshopView game={game} onMend={actions.mendHull} />}
          {view === 'journal' && (
            <JournalView island={island} onRetell={() => setRetelling(true)} />
          )}
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-amber-900/30 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] font-sans sm:px-5 short:hidden">
          {view === 'harbour' ? (
            harbourButtons
          ) : (
            <button
              type="button"
              onClick={goBack}
              className={`${INK_BUTTON} min-h-11 flex-1 px-5! sm:flex-none`}
            >
              {view === 'kruk' && raiders.isWaiting ? 'Відповісти пізніше' : backLabel}
            </button>
          )}
        </footer>
      </div>
      {isRetelling && <Story lastLabel="До журналу" isRetold onDone={endRetelling} />}
      {isBoatHere(game) && <BoatCard game={game} onDecide={actions.decideBoat} />}
    </div>
  )
}

/** In the first town the head of the screen counts what has been found there. */
const QuarterChips = ({ game }: { game: GameState }) => (
  <>
    <Chip>
      Сторінок{' '}
      <b>
        {JOURNAL_PAGE_IDS.filter((page) => hasPage(game, page)).length} з {JOURNAL_PAGE_IDS.length}
      </b>
    </Chip>
    <Chip>
      Знахідок{' '}
      <b>
        {Object.keys(quarterNow(game)?.finds ?? {}).length} з {QUARTER_PLACE_IDS.length}
      </b>
    </Chip>
  </>
)

/** The button by the journal, by what it leads to. */
const NEXT_LABEL = {
  naming: 'Дати назву',
  growing: 'Стати містечком',
  opening: 'Стати портом',
  freeing: 'Стати вільним',
  bell: 'Вдарити в дзвін',
  night: 'Ніч дзвону',
  flag: 'Підняти прапор',
  epilogue: 'Хто де тепер',
  build: 'Будувати',
} as const

/** The first building not yet standing, to open its card. */
const firstOpen = (island: Island): BuildingId =>
  buildingsNow(island).find((id) => !isBuilt(island, id)) ?? buildingsNow(island)[0] ?? 'well'

/** Kruk's frigate lies in the bay while he waits for an answer or has leave to stay. */
const arePiratesIn = (game: GameState): boolean => {
  const mood = moodOf(raidersNow(game) ?? NO_RAIDERS, game.day)
  return mood === 'offer' || mood === 'harbour'
}

type HarbourProps = {
  game: GameState
  island: Island
  news: readonly IslandEvent[]
  places: ReturnType<typeof placesOf>
  onPick: (place: PlaceId) => void
  /** On a phone held sideways these stand under the list: there is no room for a footer. */
  buttons: ReactNode
}

const Harbour = ({ game, island, news, places, onPick, buttons }: HarbourProps) => (
  <div className="flex flex-col gap-3 short:min-h-0 short:flex-1 short:flex-row">
    <div className="flex min-w-0 flex-col gap-3 short:w-[58%] short:gap-2">
      <div className="mx-auto w-full max-w-[calc((100dvh-20rem)*2)] max-sm:max-w-none short:max-w-[calc((100dvh-8.5rem)*2)]!">
        <IslandScene
          island={island}
          label="Острів: куди піти"
          shipType={game.ship.type}
          hasStranger={isBoatHere(game)}
          merchants={merchantsIn(game)}
          hasPirates={arePiratesIn(game)}
          spots={places}
          onPick={onPick}
        />
      </div>
      {news.length === 0 && !island.village && isCampComplete(island) && !canFoundVillage(game) ? (
        <VillageAhead game={game} island={island} />
      ) : news.length === 0 && isTownAhead(game) ? (
        <TownAhead game={game} />
      ) : news.length === 0 && isPortAhead(game) ? (
        <PortAhead game={game} />
      ) : (
        <Hearsay island={island} news={news} />
      )}
      <EpochTrack now={ageOf(island)} className="short:hidden" />
    </div>
    <ul
      className={`gap-1.5 font-sans sm:hidden short:flex-1 ${
        island.village?.town
          ? 'grid grid-cols-2 short:grid! short:grid-cols-3 short:content-between'
          : island.village
            ? 'flex flex-col short:grid! short:grid-cols-2 short:content-between'
            : 'flex flex-col short:flex!'
      }`}
    >
      {places.map(({ id, label, note }) => (
        <li
          key={id}
          className={`min-w-0 ${id === 'ship' && places.length % 2 === 1 && island.village?.town ? 'col-span-2 short:col-span-1' : ''}`}
        >
          <button
            type="button"
            onClick={() => onPick(id)}
            className={`flex min-h-12 w-full items-center justify-between gap-3 rounded border border-amber-900/40 bg-[#efe1bd] px-3 py-1.5 text-left shadow-sm active:scale-[0.98] short:min-h-11 ${
              island.village
                ? 'short:min-h-14 short:px-2.5 short:flex-col short:items-start short:justify-center short:gap-0'
                : ''
            }`}
          >
            <span className="font-semibold whitespace-nowrap text-stone-900">{label}</span>
            <span className="truncate text-sm text-stone-600">{note}</span>
          </button>
        </li>
      ))}
      <li className="col-span-full mt-auto hidden gap-2 short:flex">{buttons}</li>
    </ul>
  </div>
)

const merchantsIn = (game: GameState): number => {
  const secrecy = secrecyNow(game)
  return secrecy ? merchantsOf(secrecy).length : 0
}

type PortHarbourProps = Omit<HarbourProps, 'buttons'> & { isRead: boolean; onRead: () => void }

/** The port's harbour is all to touch: on a phone the painting slides under the finger, with no list beside it. */
const PortHarbour = ({ game, island, news, places, onPick, isRead, onRead }: PortHarbourProps) => (
  <div className="-mx-3 -my-3 flex min-h-0 flex-1 flex-col gap-2.5 pb-3 sm:-mx-5 sm:-my-4 sm:gap-3 sm:pb-4 short:-mx-3! short:-my-2! short:gap-0! short:pb-0!">
    <IslandScene
      island={island}
      label={island.village?.town?.port?.city ? 'Місто: куди піти' : 'Порт: куди піти'}
      shipType={game.ship.type}
      hasStranger={isBoatHere(game)}
      merchants={merchantsIn(game)}
      hasPirates={arePiratesIn(game)}
      spots={places}
      onPick={onPick}
      wideClass="min-h-72 w-full flex-1 border-b-2 border-amber-900/50 sm:aspect-[1112/552] sm:max-h-[calc(100dvh-23rem)] sm:flex-none short:aspect-auto! short:max-h-none! short:min-h-48! short:flex-1!"
    />
    <div className="max-h-40 shrink-0 overflow-y-auto px-3 sm:px-5 short:hidden">
      {news.length === 0 && isCityAhead(game) ? (
        <CityAhead game={game} />
      ) : (
        <Hearsay island={island} news={news} />
      )}
    </div>
    {/* Lying on its side the phone has room for the painting alone: the news lies over it until read. */}
    {news.length > 0 && !isRead && (
      <button
        type="button"
        aria-label="Прочитано, сховати новини"
        onClick={onRead}
        className="absolute inset-x-16 bottom-2 hidden max-h-[60%] items-start gap-3 overflow-y-auto rounded text-left shadow-lg short:flex"
      >
        <Hearsay island={island} news={news} />
        <span className="absolute top-1.5 right-2.5 text-xl leading-none text-stone-600">×</span>
      </button>
    )}
    {!endingNow(game) && <EpochTrack now={ageOf(island)} className="shrink-0 px-2 short:hidden" />}
  </div>
)

/** The news on coming ashore, or, with none, a word from someone in the camp. */
const Hearsay = ({ island, news }: { island: Island; news: readonly IslandEvent[] }) =>
  news.length > 0 ? (
    <ul
      role="status"
      className="flex flex-col gap-1.5 rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-2.5 text-base text-stone-800 sm:text-lg short:text-sm!"
    >
      {[...new Set(news.map(eventNews))].map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  ) : (
    <Quote line={campLine(island)} className="text-center max-sm:text-left" />
  )

type BuildViewProps = {
  game: GameState
  island: Island
  building: BuildingId
  onPick: (id: BuildingId) => void
  onGive: () => void
}

const BuildView = ({ game, island, building, onPick, onGive }: BuildViewProps) => (
  <div className="flex flex-1 shrink-0 flex-col gap-3 lg:grid lg:grid-cols-[1.32fr_1fr] lg:gap-4 short:flex! short:flex-row">
    <div className="flex flex-col gap-3 short:w-44 short:shrink-0">
      <div className="hidden lg:block short:hidden!">
        <IslandScene
          island={island}
          label="Острів: що будувати"
          shipType={game.ship.type}
          spots={SPOTS_OF_AGE[ageOf(island)] ?? CITY_SITE_SPOTS}
          picked={building}
          onPick={onPick}
        />
      </div>
      <EpochTrack now={ageOf(island)} className="hidden lg:grid short:hidden!" />
      <ul className="grid grid-cols-3 gap-2 font-sans short:grid-cols-1 short:gap-1.5">
        {buildingsNow(island).map((id) => (
          <li key={id} className="min-w-0">
            <button
              type="button"
              aria-pressed={building === id}
              onClick={() => onPick(id)}
              className={`flex h-full w-full flex-col items-center gap-1 rounded border-2 p-1.5 text-center sm:flex-row sm:gap-2.5 sm:text-left short:flex-row! short:gap-2! short:text-left! ${
                building === id
                  ? 'border-[#5a3a20] bg-[#ecdcb6]'
                  : 'border-amber-900/25 bg-[#fbf5e4] hover:bg-[#f7ecd0]'
              }`}
            >
              <img
                src={BUILDING_ART[id]}
                alt=""
                className="h-12 w-full rounded object-cover sm:w-16 short:h-10! short:w-12!"
              />
              <span className="min-w-0">
                <span className="block font-semibold text-stone-900">{BUILDINGS[id].name}</span>
                <span className="block text-xs text-stone-600 sm:text-sm short:text-xs!">
                  {siteStatus(siteOf(island, id), id)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
    <BuildingPanel key={building} game={game} island={island} id={building} onGive={onGive} />
  </div>
)

type BuildingPanelProps = { game: GameState; island: Island; id: BuildingId; onGive: () => void }

const BuildingPanel = ({ game, island, id, onGive }: BuildingPanelProps) => {
  const spec: BuildingSpec = BUILDINGS[id]
  const text = BUILDING_TEXT[id]
  const site = siteOf(island, id)
  const goods = goodsToGive(game, id)
  const isGathering = site.builtOn === undefined && site.daysLeft === undefined
  return (
    <Panel
      title={spec.name}
      picture={<img src={BUILDING_ART[id]} alt="" className="h-full w-full object-cover" />}
    >
      {isGathering && (
        <>
          <p className="text-[15px] leading-snug sm:text-base short:text-sm!">{text.why}</p>
          {spec.needs.map(({ goodId, units }) => (
            <SupplyBar
              key={goodId}
              goodId={goodId}
              have={givenTo(island, id, goodId)}
              total={units}
              aboard={game.player.cargo[goodId].quantity}
            />
          ))}
        </>
      )}
      {site.daysLeft !== undefined && (
        <div>
          <p className="mb-1.5 flex justify-between gap-2 font-semibold text-stone-900">
            Будівництво йде
            <span className="font-normal text-stone-600">ще {formatDays(site.daysLeft)}</span>
          </p>
          <div
            aria-hidden="true"
            className="h-3 overflow-hidden rounded-full border border-[#b89a6a] bg-[#e4d3a8]"
          >
            <div
              className="h-full bg-[#6f7a45]"
              style={{ width: `${(1 - site.daysLeft / spec.days) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-sm text-stone-600">
            {grainDays(island) === 0
              ? 'Без хліба робота стоїть. Привези зерна.'
              : 'Повертайся в море, тут впораються без тебе.'}
          </p>
        </div>
      )}
      {site.builtOn !== undefined && (
        <p className="font-semibold text-[#4f6b2a]">Збудовано, день {site.builtOn}</p>
      )}
      <p className="border-t border-dashed border-[#cdb88e] pt-2.5 text-[15px] leading-snug short:pt-1.5 short:text-sm!">
        <b>{site.builtOn === undefined ? 'Що дасть:' : 'Дає:'}</b> {text.gives}
      </p>
      <Quote
        line={text.line}
        className={
          isGathering && spec.needs.length > 2 ? 'hidden sm:block short:hidden' : 'short:hidden'
        }
      />
      {isGathering && (
        <button
          type="button"
          onClick={onGive}
          disabled={goods.length === 0}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
        >
          {goods.length > 0 ? `Передати ${listGoods(goods)}` : 'У трюмі цього немає'}
        </button>
      )}
    </Panel>
  )
}

type CampViewProps = { game: GameState; island: Island; onGive: () => void }

const CampView = ({ game, island, onGive }: CampViewProps) => {
  const units = grainToGive(game)
  const aboard = game.player.cargo.grain.quantity
  const isFull = island.grain > grainRoom(island) - 1
  const isIlseGone = useIsGone('ilse')
  return (
    <Panel
      title="Люди і припаси"
      picture={
        <div
          className="relative h-full w-full overflow-hidden bg-[length:330%_auto] bg-[position:2%_72%] sm:bg-[length:180%_auto] short:bg-[length:480%_auto]!"
          style={{
            backgroundImage: `url("${[campArt, VILLAGE_ART, TOWN_ART, PORT_ART, CITY_ART][ageOf(island)]}")`,
          }}
        >
          <Figure
            look={isIlseGone ? RESIDENT_LOOKS.tome : ILSE_LOOK}
            className="absolute top-2 left-1/2 w-32 -translate-x-1/2 sm:w-56 short:w-64!"
          />
        </div>
      }
    >
      <Quote line={campLine(island)} />
      <SupplyBar
        goodId="grain"
        name={['Зерно в таборі', 'Зерно в селі'][ageOf(island)] ?? 'Зерно на складі'}
        have={island.grain}
        total={grainRoom(island)}
        aboard={aboard}
      />
      <p className="text-[15px] leading-snug short:text-sm!">
        {island.village
          ? `Людей ${peopleOf(island)}, місця вистачить для ${homesOf(island.village)}. Запасу стане на ${formatDays(grainDays(island))}. Нових людей клич у тавернах, у кутку «Доручення».`
          : island.sites.garden.builtOn === undefined
            ? 'Сорок людей з’їдають 1 од. зерна на день.'
            : 'Городи годують половину табору, тож 1 од. зерна вистачає на 2 дні.'}{' '}
        Без зерна всі живі, але будівництво стоїть.
      </p>
      {!island.village && <WinterNote island={island} day={game.day} />}
      <button
        type="button"
        onClick={onGive}
        disabled={units === 0}
        className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
      >
        {units > 0
          ? `Передати ${units} зерна`
          : isFull
            ? 'Місця для зерна немає'
            : 'У трюмі немає зерна'}
      </button>
    </Panel>
  )
}

const WinterNote = ({ island, day }: { island: Island; day: number }) => {
  const end = winterEnd(island)
  const { winter } = island
  return (
    <p className="border-t border-dashed border-[#cdb88e] pt-2.5 text-[15px] leading-snug short:pt-1.5 short:text-sm!">
      <b>Перша зима:</b>{' '}
      {winter
        ? isGoodWinter(winter)
          ? 'позаду, хліба вистачило.'
          : `позаду, без хліба було ${formatDays(winter.hungryDays)}.`
        : `ще ${formatDays(Math.max(0, (end ?? day) - day))}. ${
            island.hungryDays > 0
              ? `Без хліба вже було ${formatDays(island.hungryDays)}.`
              : 'Голодних днів не було.'
          }`}
    </p>
  )
}

type WreckViewProps = { game: GameState; island: Island; onTake: () => void }

const WreckView = ({ game, island, onTake }: WreckViewProps) => {
  const hasRoom = freeHoldSpace(game.player) >= WRECK_WOOD
  return (
    <Panel
      title="Уламки"
      picture={
        <div
          className="h-full w-full bg-[length:330%_auto] bg-[position:96%_82%]"
          style={{ backgroundImage: `url("${campArt}")` }}
        />
      }
    >
      <p className="text-[15px] leading-snug sm:text-base short:text-sm!">
        На цьому кораблі всі вони пливли через океан. Шторм зламав щогли, а течія винесла корпус на
        пісок.
      </p>
      <Quote
        line={{
          text: island.wreckTaken
            ? 'Решта дощок гнила. Хай стоїть, дітям є де гратися.'
            : 'Обшивка з правого борту ще добра. На криницю вистачить.',
          who: 'Томе, корабельний тесля',
        }}
      />
      {!island.wreckTaken && (
        <button
          type="button"
          onClick={onTake}
          disabled={!hasRoom}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
        >
          {hasRoom ? `Забрати ${WRECK_WOOD} дерева` : `У трюмі треба ${WRECK_WOOD} місця`}
        </button>
      )}
    </Panel>
  )
}

const JournalView = ({ island, onRetell }: { island: Island; onRetell: () => void }) => (
  <article className="mx-auto flex w-full max-w-2xl flex-col gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-2xl font-bold text-stone-900">Журнал</h2>
      <button
        type="button"
        onClick={onRetell}
        className={`${INK_BUTTON} min-h-11 font-sans whitespace-nowrap`}
      >
        Передісторія
      </button>
    </div>
    <ol className="flex flex-col gap-3">
      <Entry when="Осінь 1599 року" title="Тисяча дукатів">
        Сорок людей віддали все, що мали, і лишилися чекати на березі.
      </Entry>
      {journalOf(island).map((event) => (
        <Entry
          key={`${event.kind}-${event.day}-${EVENT_TITLE(event)}`}
          when={`День ${event.day}`}
          title={EVENT_TITLE(event)}
        >
          {eventNews(event)}
        </Entry>
      ))}
    </ol>
    {(island.village ? areGoalsMet(island.village) : isCampComplete(island)) && (
      <p className="border-t border-dashed border-[#cdb88e] pt-3 text-stone-700 italic">
        {island.village?.town?.port?.city
          ? 'Місто готове. Дзвін на вежі ще мовчить.'
          : island.village?.town?.port
            ? 'Порт гуде, як ціле місто. Вільне місто ще попереду.'
            : island.village?.town
              ? 'Містечко гуде, як порт. Порт ще попереду.'
              : island.village
                ? 'Село вже затісне. Містечко ще попереду.'
                : 'Табір став на ноги. Село ще попереду.'}
      </p>
    )}
  </article>
)

const Entry = ({ when, title, children }: { when: string; title: string; children: string }) => (
  <li className="border-l-2 border-[#b89a6a] pl-3.5">
    <p className="font-sans text-sm text-stone-600">{when}</p>
    <p className="text-lg leading-tight font-bold text-stone-900">{title}</p>
    <p className="text-base leading-snug text-stone-800">{children}</p>
  </li>
)
