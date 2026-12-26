import { portDues } from '../engine/dues.ts'
import {
  loansSettled,
  noteBattle,
  noteBought,
  noteIslandDay,
  noteSold,
  seriousDeposits,
  tallied,
  type Deeds,
} from '../engine/deeds.ts'
import { GREAT_HOLD } from '../data/achievements.ts'
import { ISLAND_POSITION } from '../data/island.ts'
import { BRIG_SIGHT, FALSE_COURSE_STANDING, NOTICED_WOOD } from '../data/saldana.ts'
import { LIGHT_RANGE, LIGHT_SPEED, SIGHTED_NEAR, SIGHTED_RANGE } from '../data/secrecy.ts'
import { NIGHT_XP } from '../data/bellNight.ts'
import { GHOST_RANGE } from '../data/endings.ts'
import type { Ending } from '../engine/endings.ts'
import { DEFENCE_XP, PROWL_RANGE } from '../data/raiders.ts'
import {
  advanceIsland,
  createIsland,
  isIslandPoint,
  burnCity,
  sackIsland,
  type Island,
} from '../engine/island.ts'
import { isBlameDay, prowlChance, withBattle, withXebecBeaten } from '../engine/raiders.ts'
import { brigAt, isLieFoundOut } from '../engine/saldana.ts'
import type { Witness } from '../engine/secrecy.ts'
import {
  hasFind,
  cityOf,
  endingOf,
  raidersOf,
  raidWarningOf,
  saldanaOf,
  secrecyOf,
  withClueLeft,
  withRaiders,
  withDawn,
} from '../engine/village.ts'
import { isOpenOcean } from '../engine/openSea.ts'
import { addSpoiled, hasSpoiled, spoilCargo, type Spoiled } from '../engine/spoilage.ts'
import {
  buyConvoyShip,
  convoysAllowed,
  collectOrderForConvoy,
  freshShipName,
  hireConvoyCaptain,
  runConvoys,
  setConvoyOrder,
  setConvoyRoute,
  setConvoySupply,
  settleConvoyHere,
  type ConvoyDelivery,
  type ConvoyError,
  type ConvoyOrder,
  type ConvoyRaid,
  type Promotion,
  type SoldConvoyShip,
  armConvoy,
  type ConvoyRoute,
  type Convoys,
} from '../engine/convoys.ts'
import {
  advanceTowns,
  createTowns,
  marketTarget,
  type TownChange,
  type Towns,
} from '../engine/towns.ts'
import type { TavernGames } from '../engine/games/tavernTable.ts'
import { hireSteward, runStewards, type StewardError } from '../engine/stewards.ts'
import {
  buyHouse,
  buyManor,
  collectRent,
  tendHoldings,
  type PropertyError,
} from '../engine/realEstate.ts'
import {
  callAt,
  cargoLossFactorOf,
  contractFactorOf,
  duesFactorOf,
  nightSpeedFactorOf,
  oceanSpeedFactorOf,
  rationFactorOf,
  repairFactorOf,
  rumourFactorOf,
  wageFactorOf,
  hasSkill,
  impactFactorOf,
  levelOf,
  createCareer,
  craftBonusOf,
  dealOf,
  gainXp,
  haggleOf,
  lookoutFactorOf,
  learnSkill,
  loanShareOf,
  profitXp,
  prowessOf,
  dreadOf,
  rankOf,
  RECRUITER_CUT,
  sicknessFactorOf,
  speedFactor,
  stormFactorOf,
  estatePerksOf,
  huntBonusOf,
  seaLuckOf,
  standingFactorOf,
  wantedFactorOf,
  cannonPriceFactorOf,
  upkeepFactorOf,
  tributeFactorOf,
  type Career,
  type LearnError,
} from '../engine/career.ts'
import { BATTLE_XP, WRECK_XP, type SkillId } from '../data/skills.ts'
import { commandBar, type CommandError } from '../engine/titles.ts'
import { RESCUE_GOLD_BELOW, SAILOR_HIRE_PRICE } from '../data/crew.ts'
import type { LedgerEntry } from '../engine/ledger.ts'
import {
  contractIn,
  deliverErrands,
  errandIn,
  huntDone,
  lapseErrands,
  voidHunts,
  supplyErrand,
  takeErrand,
  type ErrandError,
  type ErrandResult,
} from '../engine/errands.ts'
import {
  amendsPrice,
  ATTACK_PENALTY,
  boostGains,
  changeStanding,
  FRIEND_DISCOUNT,
  isFriendly,
  isHostile,
  standingWith,
  madeAmends,
  type Reputation,
  fadedGoodName,
} from '../engine/reputation.ts'
import { PARDON_PRICE } from '../data/pardon.ts'
import {
  afterSmuggling,
  buyLicence,
  confiscate,
  smugglersTerms,
  tradeRightIn,
  type LicenceError,
  type TradeRight,
} from '../engine/licences.ts'
import {
  boardPassengers,
  creditFares,
  landPassengers,
  passengersIn,
  type FarePaid,
  type PassageError,
} from '../engine/passengers.ts'
import type { BarBook } from '../engine/bar.ts'
import { RUMOUR_PRICE, sailorsIn, type RumourError } from '../engine/rumours.ts'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORT_IDS, PORTS, isPortOpen, type PortId } from '../data/ports.ts'
import { cleanName, DEFAULT_CAPTAIN, type Captain } from '../data/captain.ts'
import { hasBank, type BankPortId } from '../data/bank.ts'
import {
  advanceBank,
  createBank,
  isInDefault,
  noteRates,
  putIn,
  repay,
  signDeposit,
  signLoan,
  takeOut,
  type Bank,
  type BankDay,
  type BankError,
  type BankResult,
  type Customer,
} from '../engine/bank.ts'
import { collectDebt, loanLimit, type Seizure } from '../engine/debt.ts'
import { HOME_WATERS_RANGE, SIGHT_RANGE } from '../data/player.ts'
import type { OfficerRole } from '../data/crew.ts'
import {
  createCrew,
  dismissOfficer,
  dismissSailors,
  fitCrew,
  helpOf,
  hireOfficer,
  officersAboard,
  withHelpers,
  hireSailors,
  isShortHanded,
  payWages,
  recoverAll,
  recoverDay,
  shipSpeedWith,
  tradeTerms,
  type Crew,
  type CrewError,
  type CrewResult,
  rescueBroke,
  withDrill,
} from '../engine/crew.ts'
import type { Drill } from '../engine/deckBattle.ts'
import { createFog, revealAlong, revealAround, type FogMask } from '../engine/fog.ts'
import {
  advanceMarketDay,
  createMarket,
  type MarketState,
  type PortStocks,
} from '../engine/market.ts'
import { withRng, type Rng, type RngState } from '../engine/rng.ts'
import {
  prizeValue,
  repairFromPrizes,
  squadronPrizeMoney,
  towFactor,
  trophiesOf,
  type Prize,
} from '../engine/prizes.ts'
import { PRIZE_REPAIR_SHARE, TOW_LIMIT } from '../data/prizes.ts'
import {
  advanceFleet,
  createFleet,
  isGone,
  isInPort,
  isOutOfSight,
  sinkShip,
  positionAt,
  type Fleet,
  type NpcShip,
} from '../engine/fleet.ts'
import { npcSpeedFactor, victor } from '../engine/npcCaptains.ts'
import {
  advanceYards,
  buyCannons,
  buyReadyShip,
  holdFor,
  payUpkeep,
  repairShip,
  sellCannons,
  type CannonError,
  type RepairError,
  collectOrder,
  createShip,
  createYards,
  placeOrder,
  type OwnedShip,
  type ShipDeal,
  type ShipOrder,
  type ShipyardError,
  type Yards,
} from '../engine/shipyard.ts'
import { CANNON_PRICE, SHIP_TYPES, STARTING_SHIP_TYPE, type ShipTypeId } from '../data/ships.ts'
import {
  addReports,
  buyWorkshop,
  buyWarehouse,
  createEstate,
  payWarehouseUpkeep,
  upgradeWarehouse,
  type WarehouseError,
  produceDay,
  finishRebuilding,
  upgradeWorkshop,
  type UpgradeWorkshopError,
  storeGoods,
  takeGoods,
  type BuyWorkshopError,
  type Estate,
  type EstateResult,
  type ProductionReport,
  type StorageError,
  warehouseCapacityIn,
  warehouseIn,
} from '../engine/production.ts'
import { buyToDepot, sellFromDepot, type DepotError } from '../engine/depot.ts'
import {
  buy,
  createPlayer,
  emptyCargo,
  sell,
  freeHoldSpace,
  type Player,
  type TradeError,
  fairTerms,
  type TradeTerms,
} from '../engine/trade.ts'
import type { WorkshopId } from '../data/workshops.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { findSeaPath, type SeaPath } from '../engine/navigation.ts'
import { patrol, type SeaBattle } from '../engine/patrol.ts'
import { distanceBetween, travelDays } from '../engine/travel.ts'
import { marketSeed, weatherSeed } from '../engine/regatta.ts'
import type { Race } from './regatta.ts'
import { applySeaEvent, rollSeaEvent, runAfter, type SeaEvent } from '../engine/events.ts'
import { carryLetters, isDutchmanNear, watchForDutchman } from '../engine/dutchman.ts'
import { watchForWhale } from '../engine/whale.ts'
import { afloatWrecks, isPassedBy, maybeSpawnWreck, type Wrecks } from '../engine/wrecks.ts'
import {
  battleSpoils,
  fightRound,
  fleeChance,
  payTribute,
  tribute,
  callOffChases,
  kindOf,
  stowSpoils,
  pursuePlayer,
  type PursuitOutcome,
  settleBattle,
  startBattle,
  type Spoils,
  type BattleEnd,
  type Prowess,
  type Encounter,
  type EscortFate,
  type Order,
  type RoundResult,
  type Side,
} from '../engine/battle.ts'
import {
  ARREST_FINE_DAYS,
  CATCH_RANGE,
  NEWCOMER_QUIET_DAYS,
  PIRATE_IDS,
  type PirateId,
  QUIET_DAYS,
  WANTED_DAYS,
} from '../data/battle.ts'
import { NPCS, escortsOf, isSquadronShip, navyStateOf, type Escort, type NpcId } from '../data/fleet.ts'
import {
  ARREST_GOLD_SHARE,
  OLD_HOY_FOOD_DAYS,
  OLD_HOY_HULL,
  OLD_HOY_PRICE,
  PRISON_DAYS,
  STANDING_AFTER_PRISON,
} from '../data/prison.ts'
import { mastFactor, reachLair, watchForKraken } from '../engine/krakenMeeting.ts'
import {
  NO_WONDERS,
  wonderDay,
  wonderSeed,
  wonderSpoils,
  type Wonders,
} from '../engine/treasure.ts'
import type { RelicId } from '../data/relics.ts'
import { PORT_STATE, type StateId } from '../data/states.ts'
import {
  barrelPrice,
  CHARGE_PRICE,
  CHARGES_PER_CANNON,
  MEDICINE_PRICE,
  RESCUE_FOOD_DAYS,
  STARTING_FOOD_DAYS,
  STARTING_MEDICINE,
} from '../data/supplies.ts'
import {
  affordableBarrels,
  atLeastFood,
  affordableChests,
  barrelsToTopUp,
  buyCharges,
  buyMedicine,
  buyProvisions,
  chargesOf,
  chargesToFill,
  chestsToFill,
  withCharges,
  eatDay,
  fitStores,
  medicineOf,
  treatSick,
  storesFor,
  type Stores,
  type StoresError,
} from '../engine/supplies.ts'
import {
  courseFix,
  fixAlong,
  isCourseDone,
  milesLeft,
  sailCourse,
  startCourse,
  stretchOf,
  type Course,
} from '../engine/voyage.ts'

/** Bump when the shape of GameState changes, so old saves can be detected. */
export const GAME_STATE_VERSION = 40

export const STARTING_PORT: PortId = 'lisbon'

/** The whole game as one plain, JSON-serializable object. */
export type GameState = {
  version: typeof GAME_STATE_VERSION
  /** The captain's name and the ship's, chosen at the start; a new ship keeps the old name. */
  captain: Captain
  day: number
  /** How each country's authorities think of the player. */
  reputation: Reputation
  /** Day the player's licence to trade in Spain's colonies runs out; absent until one is bought. */
  licenceUntil?: number
  /** The captain's experience and skills. */
  career: Career
  /** The purse's account book, newest last; absent in saves from before it was kept. */
  ledger?: readonly LedgerEntry[]
  /** The player's account, good in every bank: deposit and loan. */
  bank: Bank
  /** In harbour, or somewhere at sea. */
  location: Location
  /** Where the ship is sailing; undefined in port or lying at anchor at sea. */
  voyage?: Voyage
  market: MarketState
  /** How big each town has grown; absent in saves from before towns grew (all size 1). */
  towns?: Towns
  player: Player
  /** The player's other ships, sailing routes under hired captains; absent until the first. */
  convoys?: Convoys
  /** Workshops and warehouses the player owns in ports. */
  estate: Estate
  /** The player's ship; her speed and hold are copied into `shipSpeed` and the player's hold. */
  ship: OwnedShip
  /** Nautical miles per day at sea, for this ship with this crew. */
  shipSpeed: number
  /** Sailors and officers aboard. */
  crew: Crew
  /** Food for the crew, kept in the ship's store room, not the hold. */
  stores: Stores
  /** Days since the ship last left a port; long voyages breed sickness. */
  daysAtSea: number
  /** Share of a day's run she makes today: less after a storm, more with a fair wind. */
  run: number
  /** A pirate alongside, and the fight if there is one; the clock waits while it lasts. */
  encounter?: Encounter
  /** No pirate attacks before this day: the seas stay quiet for a while after a meeting. */
  quietUntil: number
  /** Until this day the navies hunt the player for attacking a merchant or a warship. */
  wantedUntil: number
  /** Until this day no squadron comes to detain her for bad standing: she paid its fine. */
  arrestFreeUntil?: number
  /** Set from her arrest until she buys a ship at the gaol gate. */
  prison?: Prison
  /** Ships taken from a beaten squadron, in tow to be sold in the next port. */
  prizes?: readonly Prize[]
  /** The ship the player is chasing to attack; her course is re-aimed at it every dusk. */
  chase?: PlayerChase
  /** Ships ready for sale at each port's yard. */
  yards: Yards
  /** A ship being built for the player, if any. */
  order?: ShipOrder
  /**
   * What the player last saw in each port they left: stocks on the day of
   * departure. Prices elsewhere are known only from these, never live.
   */
  seenMarkets: Partial<Record<PortId, MarketSighting>>
  /** The parts of the map the player has seen; the rest is under fog. */
  explored: FogMask
  /** Merchants, pirates and warships sailing the same seas. */
  fleet: Fleet
  /** Fights between warships and pirates at the end of the last day. */
  seaBattles: readonly SeaBattle[]
  /** Wreckage drifting at sea, seen only within the lookout's sight. */
  wrecks: Wrecks
  /** Where each pirate the player hunts was last seen: by the lookout, or in the magistrate's report. */
  sightings?: Sightings
  /** Boards won at tavern tables, and the match being played; absent until the first one. */
  games?: TavernGames
  /** The rare adventures: a treasure map in hand, the digging, the quiet between them; absent until the first voyage. */
  wonders?: Wonders
  /** Dealings with the guests of taverns' bars; absent until the first. */
  bar?: BarBook
  /** A storm that has come down on the ship and waits for the captain to choose how to meet it. */
  storm?: Storm
  /** Second and further copies of relics, kept only to be sold. */
  spareRelics?: readonly RelicId[]
  /** Pounds of ambergris in the captain's cabin, to be sold ashore; absent while there is none. */
  ambergris?: number
  /** The camp on the island no chart shows; absent in older saves until its letter is read. */
  island?: Island
  /** What the captain has done towards the achievements, and those earned; absent until the first deed. */
  deeds?: Deeds
  /** Set in a race of the weekly regatta: the world then runs by the week's shared calendar. */
  regatta?: Race
  rngState: RngState
}

/** A storm not yet weathered: `event` is what it does if the crew is left to deal with it. */
export type Storm = {
  stage: 'sighted' | 'helm'
  /** Its waves, the same however often the game is loaded. */
  seed: number
  event: Extract<SeaEvent, { kind: 'storm' }>
}

/** A pirate seen at sea: where, and on which day. */
export type Sighting = { at: GeoPoint; day: number }

export type Sightings = Partial<Record<PirateId, Sighting>>

export type MarketSighting = { day: number; stocks: PortStocks }

/** Where a ship is, or where it is going: a port, or any point at sea. */
export type Location = { kind: 'port'; portId: PortId } | { kind: 'sea'; at: GeoPoint }

/** Under way to a destination; `drifting` when too few hands to steer and the sea carries her to the nearest port. */
export type Voyage = { destination: Location; course: Course; drifting?: true }

/** A way to a destination before setting sail, for the map. */
export type VoyagePlan = { destination: Location; path: SeaPath; days: number }

/**
 * Where a ship under way is partway through a day, as the player sees it,
 * and how many miles it has sailed since dawn.
 */
export type MidDay = { at: GeoPoint; milesToday: number }

export type SetCourseError =
  | 'already-there'
  | 'no-sea-path'
  | 'short-handed'
  | 'drifting'
  | 'port-closed'

export type SetCourseOutcome = { ok: true; state: GameState } | { ok: false; error: SetCourseError }

export type SailDayOutcome = {
  state: GameState
  /** What the player's workshops made that day. */
  made: ProductionReport
  /** Set on the day the ship reaches its destination. */
  arrived: Location | undefined
  /** Sailors who walked off unpaid that day. */
  deserted: number
  /** Sailors lost to hunger that day, the food having run out. */
  starved?: number
  /** What happened at sea at the end of the day, if anything. */
  event: SeaEvent | undefined
  /** Wreckage the ship passed through that day, and what of it was taken aboard. */
  salvaged?: Spoils[]
  /** Set on the day the player's own chase ended without a fight, and why. */
  chaseEnded?: ChaseEnd
  /** Set on the day the bank's men took what it was owed. */
  seized?: Seizure
  /** Prizes towed in and sold to the prize court on arrival, and what each fetched. */
  prizesSold?: readonly PrizeSale[]
  /** Fares paid by travellers who went ashore on arrival. */
  fares?: FarePaid[]
  /** Errands handed over on arrival. */
  delivered?: ErrandResult[]
  /** Port dues paid on arrival. */
  dues?: number
  /** Perishable cargo that went bad that day. */
  spoiled?: Spoiled
  /** Errands given up that day for being late. */
  lapsed?: ErrandResult[]
  /** What the convoys brought into the purse that day, less their wages and upkeep. */
  convoyIncome?: number
  /** Pirates who went after the player's convoy ships that day. */
  convoyRaids?: ConvoyRaid[]
  /** Convoy ships the captains sold on the player's order that day. */
  convoysSold?: SoldConvoyShip[]
  /** Convoy ships whose captain was paid off on the player's order that day. */
  convoysDismissed?: string[]
  /** Hired captains who rose a level that day. */
  convoysPromoted?: Promotion[]
  /** Ships of the fleet that unloaded supplies on the island that day. */
  convoyDeliveries?: ConvoyDelivery[]
  /** What happened in the banks that day: contracts paid out, held back, gone late. */
  banking?: Omit<BankDay, 'bank'>
}

/** The ship the player hunts, and how many days the chase has lasted. */
export type PlayerChase = { target: NpcId; days: number }

/** Why a chase ended without a fight: the quarry reached harbour, or the crew tired of it. */
export type ChaseEnd = 'harbour' | 'tired' | 'gone'

/** Days the player keeps after a ship before the crew gives it up. */
export const PLAYER_CHASE_DAYS = 10

export type SailOutcome =
  | {
      ok: true
      state: GameState
      plan: VoyagePlan
      /** What the player's workshops made while the ship was at sea. */
      made: ProductionReport
      /** Set when the bank's men met the ship in port. */
      seized?: Seizure
      /** Prizes towed in and sold on arrival. */
      prizesSold?: readonly PrizeSale[]
      /** Fares paid by travellers who went ashore on arrival. */
      fares?: FarePaid[]
      /** Errands handed over on arrival. */
      delivered?: ErrandResult[]
      /** Errands given up on the way for being late. */
      lapsed?: ErrandResult[]
      /** Wreckage taken aboard on the way. */
      salvaged?: Spoils[]
      /** Port dues paid on arrival. */
      dues?: number
      /** Perishable cargo that went bad on the way. */
      spoiled?: Spoiled
    }
  | { ok: false; error: SetCourseError }

/** Trading and the estate work only in harbour. */
export type AtSeaError = 'at-sea'

export type TradeOutcome =
  | { ok: true; state: GameState; total: number; profit: number }
  | { ok: false; error: TradeError | AtSeaError }

export type EstateOutcome<E> = { ok: true; state: GameState } | { ok: false; error: E | AtSeaError }

export type DayOutcome = {
  state: GameState
  made: ProductionReport
  /** Sailors who walked off unpaid that day. */
  deserted: number
  /** Set on the day the bank's men took what it was owed. */
  seized?: Seizure
  /** Errands given up that day for being late. */
  lapsed?: ErrandResult[]
  /** Workshops whose rebuilding was finished that day. */
  rebuilt?: WorkshopId[]
  /** Towns whose steward walked out unpaid that day. */
  stewardsQuit?: PortId[]
  /** Towns that grew into, or fell to, another class that day. */
  townChanges?: TownChange[]
  /** Towns where a shortage began that day. */
  shortages?: PortId[]
  /** Convoy ships whose captain walked off unpaid that day. */
  convoysQuit?: string[]
  /** What the convoys brought into the purse that day, less their wages and upkeep. */
  convoyIncome?: number
  /** Pirates who went after the player's convoy ships that day. */
  convoyRaids?: ConvoyRaid[]
  /** Convoy ships the captains sold on the player's order that day. */
  convoysSold?: SoldConvoyShip[]
  /** Convoy ships whose captain was paid off on the player's order that day. */
  convoysDismissed?: string[]
  /** Hired captains who rose a level that day. */
  convoysPromoted?: Promotion[]
  /** Ships of the fleet that unloaded supplies on the island that day. */
  convoyDeliveries?: ConvoyDelivery[]
  /** What happened in the banks that day: contracts paid out, held back, gone late. */
  banking?: Omit<BankDay, 'bank'>
}

/** What the player chooses before the first voyage; anything left out takes the default. */
export type GameSetup = { captainName?: string; shipName?: string; startPort?: PortId }

/** Ports a new game can start in: every European one; the far ports are reached by sea. */
export const START_PORTS: readonly PortId[] = OPEN_PORT_IDS.filter(
  (portId) => PORTS[portId].region === 'europe',
)

const captainFrom = (setup: GameSetup): Captain => ({
  name: cleanName(setup.captainName ?? '') || DEFAULT_CAPTAIN.name,
  shipName: cleanName(setup.shipName ?? '') || DEFAULT_CAPTAIN.shipName,
})

export const createGame = (seed: number, setup: GameSetup = {}): GameState => {
  const home = setup.startPort ?? STARTING_PORT
  const [{ fleet, yards }, rngState] = withRng(seed >>> 0, (rng) => ({
    fleet: createFleet(rng),
    yards: createYards(1, rng),
  }))
  const ship = createShip()
  const crew = createCrew(ship.type)
  return {
    version: GAME_STATE_VERSION,
    captain: captainFrom(setup),
    day: 1,
    reputation: {},
    career: { ...createCareer(), ports: [home] },
    bank: createBank(),
    location: { kind: 'port', portId: home },
    wrecks: [],
    market: createMarket(),
    towns: createTowns(),
    player: createPlayer(),
    estate: createEstate(),
    ship,
    shipSpeed: shipSpeedWith(crew, ship.type),
    crew,
    stores: {
      ...storesFor(crew, ship.type, STARTING_FOOD_DAYS),
      medicine: STARTING_MEDICINE,
      charges: ship.cannons * CHARGES_PER_CANNON,
    },
    daysAtSea: 0,
    run: 1,
    quietUntil: NEWCOMER_QUIET_DAYS,
    wantedUntil: 0,
    yards,
    seenMarkets: {},
    explored: revealAround(createFog(), PORT_POSITIONS[home], HOME_WATERS_RANGE),
    fleet,
    seaBattles: [],
    island: createIsland(),
    rngState,
  }
}

/** The port the ship lies in, or undefined at sea. */
export const dockedPort = (state: GameState): PortId | undefined =>
  state.location.kind === 'port' ? state.location.portId : undefined

const positionOf = (location: Location): GeoPoint =>
  location.kind === 'port' ? PORT_POSITIONS[location.portId] : location.at

/** Where the ship is now, in port or at sea. */
export const shipPosition = (state: GameState): GeoPoint => positionOf(state.location)

const trade =
  (execute: typeof buy) =>
  (state: GameState, goodId: GoodId, quantity: number): TradeOutcome => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    const { market, player } = state
    const terms = termsIn(state, portId)
    const result = execute({ market, player, portId, goodId, quantity, terms })
    if (!result.ok) return result
    const career = execute === sell ? gainXp(state.career, profitXp(result.profit)) : state.career
    const reputation = reputationAfterDeal(state, portId)
    const deeds =
      execute === sell
        ? noteSold(state.deeds, goodId, result.profit)
        : noteBought(state.deeds, goodId)
    return {
      ok: true,
      state: { ...state, market: result.market, player: result.player, career, reputation, deeds },
      total: result.total,
      profit: result.profit,
    }
  }

/** A great deal of wood bought at once is talked of in the port, and don Enrique's men listen. */
const withWoodNoticed = (
  state: GameState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
): GameState => {
  const { island, day } = state
  if (!island?.village || goodId !== 'wood' || quantity < NOTICED_WOOD) return state
  const village = withClueLeft(island.village, { day, kind: 'wood', portId })
  return { ...state, island: { ...island, village } }
}

/** Buy in the port the player is in now. */
export const buyGoods: ReturnType<typeof trade> = (state, goodId, quantity) => {
  const portId = dockedPort(state)
  const result = trade(buy)(state, goodId, quantity)
  return result.ok && portId
    ? { ...result, state: withWoodNoticed(result.state, portId, goodId, quantity) }
    : result
}

/** Goods bought from smugglers that are still aboard. */
export const contrabandAboard = (state: GameState): GoodId[] =>
  GOOD_IDS.filter((id) => (state.player.cargo[id].smuggled ?? 0) > 0)

/** Sell in the port the player is in now. */
export const sellGoods = trade(sell)

export type DepotOutcome =
  | { ok: true; state: GameState; total: number; fee: number; profit: number }
  | { ok: false; error: DepotError | AtSeaError }

const depotTrade =
  (execute: typeof buyToDepot) =>
  (state: GameState, goodId: GoodId, quantity: number): DepotOutcome => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    const warehouse = warehouseIn(state.estate, portId)
    if (!warehouse) return { ok: false, error: 'no-warehouse' }
    const { market, player, estate } = state
    const result = execute({
      market,
      player,
      warehouse,
      capacity: warehouseCapacityIn(estate, portId),
      portId,
      goodId,
      quantity,
      terms: termsIn(state, portId),
    })
    if (!result.ok) return result
    const career =
      execute === sellFromDepot ? gainXp(state.career, profitXp(result.profit)) : state.career
    return {
      ok: true,
      state: {
        ...state,
        market: result.market,
        player: result.player,
        estate: { ...estate, warehouses: { ...estate.warehouses, [portId]: result.warehouse } },
        career,
        reputation: reputationAfterDeal(state, portId),
        deeds:
          execute === sellFromDepot
            ? noteSold(state.deeds, goodId, result.profit)
            : noteBought(state.deeds, goodId),
      },
      total: result.total,
      fee: result.fee,
      profit: result.profit,
    }
  }

/** Buy in this port and have the porters carry it straight into the player's warehouse. */
export const buyGoodsToStore: ReturnType<typeof depotTrade> = (state, goodId, quantity) => {
  const portId = dockedPort(state)
  const result = depotTrade(buyToDepot)(state, goodId, quantity)
  return result.ok && portId
    ? { ...result, state: withWoodNoticed(result.state, portId, goodId, quantity) }
    : result
}

/** Sell from the player's warehouse in this port without loading it aboard. */
export const sellGoodsFromStore = depotTrade(sellFromDepot)

const patrolled = (fleet: Fleet, rng: Rng): { fleet: Fleet; seaBattles: SeaBattle[] } => {
  const outcome = patrol(fleet, rng)
  return { fleet: outcome.fleet, seaBattles: outcome.battles }
}

/** One day passes for the whole world: markets recover, workshops work, other ships sail. */
const isBlamedToday = ({ island }: GameState, day: number): boolean => {
  const raiders = island?.village && raidersOf(island.village)
  // After the end every country has had its say already.
  if (island?.village && endingOf(island.village)) return false
  return raiders !== undefined && isBlameDay(raiders, day)
}

/** Spain learns today that the course its cartographer was told leads nowhere. */
const afterLie = (
  reputation: Reputation,
  before: Island | undefined,
  after: Island | undefined,
): Reputation => {
  const was = before?.village && saldanaOf(before.village)
  const is = after?.village && saldanaOf(after.village)
  return was && is && isLieFoundOut(was, is)
    ? changeStanding(reputation, 'spain', FALSE_COURSE_STANDING)
    : reputation
}

export const passDay = (state: GameState): DayOutcome => {
  const day = state.day + 1
  const grown = advanceTowns(state.towns, state.market, day)
  const { towns } = grown
  const { regatta } = state
  // In a race the prices of the day are the same for every captain, whatever each has done.
  const marketStream = regatta ? marketSeed(regatta.week, day) : state.rngState
  const [recovered, afterMarket] = withRng(marketStream, (rng) =>
    advanceMarketDay(state.market, rng, (portId, goodId) =>
      marketTarget(towns, portId, goodId, day),
    ),
  )
  const [{ fleet, seaBattles, yards }, rngState] = withRng(regatta ? state.rngState : afterMarket, (rng) => ({
    ...patrolled(advanceFleet(state.fleet, rng, day), rng),
    yards: advanceYards(state.yards, day, rng),
  }))
  const rebuilt = finishRebuilding(state.estate, day)
  const tended = tendHoldings(rebuilt.estate, state.towns)
  const craftBonus = craftBonusOf(state.career)
  const produced = produceDay(tended.estate, craftBonus)
  const { made } = produced
  const managed = runStewards(produced.estate, recovered, state.bank, day, craftBonus)
  const upkept = payUpkeep(
    payWarehouseUpkeep(managed.estate, state.player),
    state.ship,
    upkeepFactorOf(state.career),
  )
  const { ship } = upkept
  const paid = payWages(
    upkept.player,
    state.crew,
    state.location.kind === 'port',
    wageFactorOf(state.career),
  )
  const { crew, deserted } = paid
  const sent = runConvoys(state.convoys, managed.market, paid.player, managed.estate, day, fleet, state.island)
  const { market, player, convoys, estate } = sent
  const banked = advanceBank(managed.bank, day)
  const island =
    sent.island && advanceIsland(sent.island, day, witnessNearIsland(state))
  const onIsland =
    island?.landedOn === undefined
      ? state.deeds
      : noteIslandDay(state.deeds, island.hungryDays === state.island?.hungryDays)
  const ripe = seriousDeposits(banked.matured)
  const deeds = ripe > 0 ? tallied(onIsland, 'deposits', ripe) : onIsland
  const next = {
    ...state,
    day,
    market,
    towns,
    fleet,
    seaBattles,
    yards,
    rngState,
    estate,
    player,
    ship,
    crew,
    ...(state.convoys && { convoys }),
    ...(island && { island }),
    bank: banked.bank,
    ...(deeds && { deeds }),
  }
  const lapse = lapseErrands(
    voidHunts(player, (id) => isGoneFrom(fleet, id)),
    afterLie(
      isBlamedToday(state, day) ? fadedGoodName(state.reputation) : state.reputation,
      state.island,
      island,
    ),
    day,
  )
  const settled = collectIfDue({
    ...next,
    player: lapse.player,
    reputation: lapse.reputation,
    shipSpeed: skilledSpeed(state.career, crew, ship.type),
  })
  return {
    state: noteSightings(settled.state),
    made,
    ...(rebuilt.finished.length > 0 && { rebuilt: rebuilt.finished }),
    ...(managed.quit.length > 0 && { stewardsQuit: managed.quit }),
    deserted,
    ...(settled.seized && { seized: settled.seized }),
    ...(lapse.results.length > 0 && { lapsed: lapse.results }),
    ...(grown.changes.length > 0 && { townChanges: grown.changes }),
    ...(sent.quit.length > 0 && { convoysQuit: sent.quit }),
    ...(sent.raids.length > 0 && { convoyRaids: sent.raids }),
    ...(sent.soldShips.length > 0 && { convoysSold: sent.soldShips }),
    ...(sent.dismissed.length > 0 && { convoysDismissed: sent.dismissed }),
    ...(sent.promoted.length > 0 && { convoysPromoted: sent.promoted }),
    ...(sent.deliveries.length > 0 && { convoyDeliveries: sent.deliveries }),
    ...(player.gold !== paid.player.gold && { convoyIncome: player.gold - paid.player.gold }),
    ...(grown.shortages.length > 0 && { shortages: grown.shortages }),
    ...(banked.matured.length + banked.held.length + banked.overdue.length > 0 && {
      banking: { matured: banked.matured, held: banked.held, overdue: banked.overdue },
    }),
  }
}

/**
 * Once a loan is long overdue, the bank's men wait for the ship in any port
 * and take what it is owed: never the end of the game, at worst an old hoy.
 */
const collectIfDue = (state: GameState): { state: GameState; seized?: Seizure } => {
  if (state.location.kind !== 'port' || !isInDefault(state.bank, state.day)) return { state }
  const { holdings, seizure } = collectDebt(state, state.day)
  const { bank, player, estate, ship } = holdings
  return { state: { ...withShip(state, player, ship), bank, estate }, seized: seizure }
}

export const advanceDay = (state: GameState): GameState => passDay(state).state

const applyEstate = <E>(state: GameState, result: EstateResult<E>): EstateOutcome<E> =>
  result.ok
    ? { ok: true, state: { ...state, estate: result.estate, player: result.player } }
    : result

/** Buy a workshop in the port the player is in now. */
export const buyWorkshopHere = (
  state: GameState,
  workshopId: WorkshopId,
): EstateOutcome<BuyWorkshopError> => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  return applyEstate(
    state,
    buyWorkshop({
      estate: state.estate,
      player: state.player,
      portId,
      workshopId,
      reputation: state.reputation,
      level: levelOf(state.career),
    }),
  )
}

const warehouseDeal =
  (deal: typeof buyWarehouse) =>
  (state: GameState): EstateOutcome<WarehouseError> => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    return applyEstate(state, deal({ estate: state.estate, player: state.player, portId }))
  }

/** Pay builders to rebuild one of the player's workshops in this port a level up. */
export const upgradeWorkshopHere = (
  state: GameState,
  workshopId: WorkshopId,
): EstateOutcome<UpgradeWorkshopError> => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { estate, player, day } = state
  return applyEstate(state, upgradeWorkshop({ estate, player, portId, workshopId, day }))
}

const propertyDeal =
  (deal: typeof buyHouse) =>
  (state: GameState): EstateOutcome<PropertyError> => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    const { estate, player, reputation } = state
    return applyEstate(state, deal({ estate, player, portId, reputation }))
  }

/** Buy one more rented house in this town. */
export const buyHouseHere = propertyDeal(buyHouse)

/** Buy the land near this port; its harvest goes to the warehouse here. */
export const buyManorHere = propertyDeal(buyManor)

/** Take the rent waiting in this town. */
export const collectRentHere = (
  state: GameState,
): { ok: true; state: GameState; collected: number } | { ok: false; error: AtSeaError } => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { estate, player, collected } = collectRent(state.estate, state.player, portId)
  return { ok: true, state: { ...state, estate, player }, collected }
}

export type StewardOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: StewardError | AtSeaError }

/** Hire the steward sitting in this tavern today to run the player's holdings here. */
export const hireStewardHere = (state: GameState): StewardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { estate, player, market, day } = state
  const result = hireSteward({ estate, player, market, portId, day })
  return result.ok
    ? { ok: true, state: { ...state, estate: result.estate, player: result.player } }
    : result
}

/** Change the estate here through the steward: orders, dismissal, where the money goes. */
export const manageHere = (
  state: GameState,
  change: (estate: Estate, portId: PortId) => Estate,
) => {
  const portId = dockedPort(state)
  return portId ? { ...state, estate: change(state.estate, portId) } : state
}

/** Buy a warehouse in the port the player is in now. */
export const buyWarehouseHere = warehouseDeal(buyWarehouse)

/** Extend the player's warehouse in this port by a level. */
export const upgradeWarehouseHere = warehouseDeal(upgradeWarehouse)

const storage =
  (move: typeof storeGoods) =>
  (state: GameState, goodId: GoodId, quantity: number): EstateOutcome<StorageError> => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    return applyEstate(
      state,
      move({ estate: state.estate, player: state.player, portId, goodId, quantity }),
    )
  }

export type RumourOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: RumourError | AtSeaError }

/**
 * Buy a round for sailors from another port in this tavern and hear what
 * goods cost there now. The news goes into the player's record of prices.
 */
export const hearRumour = (state: GameState, about: PortId): RumourOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  if (!sailorsIn(portId, state.day).includes(about)) return { ok: false, error: 'no-such-sailors' }
  if (state.seenMarkets[about]?.day === state.day) return { ok: false, error: 'already-known' }
  const price = rumourPriceFor(state)
  if (state.player.gold < price) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - price },
      seenMarkets: {
        ...state.seenMarkets,
        [about]: { day: state.day, stocks: state.market[about] },
      },
      // Sailors from a money town know what its bank is paying this season.
      ...(hasBank(about) && { bank: noteRates(state.bank, [about], state.day) }),
    },
  }
}

/** What the sailors' table costs this captain: less for one with a feel for prices. */
export const rumourPriceFor = (state: GameState): number =>
  Math.round(RUMOUR_PRICE * rumourFactorOf(state.career))

export type PassageOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: PassageError | AtSeaError }

/** Takes a group of travellers from this tavern aboard. */
export const boardPassengersHere = (state: GameState, id: string): PassageOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = boardPassengers(state.player, passengersIn(portId, state.day), id)
  return result.ok ? { ok: true, state: { ...state, player: result.player } } : result
}

/** The prices the player gets in a port: a merchant aboard and the country's friendship help. */
export const termsIn = (state: GameState, portId: PortId): TradeTerms => {
  const terms = tradeTerms(state.crew)
  const friend = isFriendly(state.reputation, PORT_STATE[portId]) ? FRIEND_DISCOUNT : 0
  const haggle = haggleOf(state.career)
  const deal = dealOf(state.career)
  const impact = impactFactorOf(state.career)
  const fair = fairTerms({
    buyDiscount: terms.buyDiscount + friend + haggle,
    spread: Math.max(0, terms.spread - deal),
    ...(impact < 1 && { impact }),
  })
  return isSmuggling(state, portId) ? smugglersTerms(fair) : fair
}

/** How the player may trade in this port: openly, as Spain's friend, by licence, or smuggling. */
export const tradeRightHere = (state: GameState, portId: PortId): TradeRight =>
  tradeRightIn(portId, state)

const isSmuggling = (state: GameState, portId: PortId): boolean =>
  tradeRightHere(state, portId) === 'smuggling'

/** Standing after a deal: a smuggled one costs some with Spain. */
const reputationAfterDeal = (state: GameState, portId: PortId): Reputation =>
  isSmuggling(state, portId) ? afterSmuggling(state.reputation) : state.reputation

export type LicenceTradeOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: LicenceError | AtSeaError }

/** Buys the governor's licence to trade in Spain's colonies, in one of them. */
export const buyLicenceHere = (state: GameState): LicenceTradeOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = buyLicence(portId, state.player, state)
  if (!result.ok) return result
  return { ok: true, state: { ...state, player: result.player, licenceUntil: result.licenceUntil } }
}

export type AmendsError = 'not-in-bad-standing' | 'not-wanted' | 'not-enough-gold'

export type AmendsOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: AmendsError | AtSeaError }

/** Pays the chancery of the port's country to bring a bad standing back to neutral. */
export const makeAmendsHere = (state: GameState): AmendsOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const stateId = PORT_STATE[portId]
  const price = amendsPrice(state.reputation, stateId)
  if (price === 0) return { ok: false, error: 'not-in-bad-standing' }
  if (state.player.gold < price) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - price },
      reputation: madeAmends(state.reputation, stateId),
    },
  }
}

/** Buys the king's pardon in port: the navies stop hunting at once. */
export const buyPardonHere = (state: GameState): AmendsOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  if (!isWanted(state)) return { ok: false, error: 'not-wanted' }
  if (state.player.gold < PARDON_PRICE) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - PARDON_PRICE },
      wantedUntil: state.day,
    },
  }
}

/** Ports a market-wise captain hears prices from on arrival: the nearest ones. */

/** The prices of the nearest ports, as merchants on the quay tell them. */
const withNeighbours = (
  state: GameState,
  portId: PortId,
  count: number,
): GameState['seenMarkets'] => {
  const here = PORT_POSITIONS[portId]
  const neighbours = PORT_IDS.filter((each) => each !== portId)
    .sort(
      (a, b) => distanceBetween(PORT_POSITIONS[a], here) - distanceBetween(PORT_POSITIONS[b], here),
    )
    .slice(0, count)
  const heard = Object.fromEntries(
    neighbours.map((each) => [each, { day: state.day, stocks: state.market[each] }]),
  )
  return { ...state.seenMarkets, ...heard }
}

/** Experience for fares and errand rewards, counted like trading profit. */
const earnedXp = (golds: readonly number[]): number =>
  profitXp(golds.reduce((sum, gold) => sum + Math.max(0, gold), 0))

/** An old salt's ship takes storms better, and a clean hold breeds less sickness. */
const seasoned = (career: Career, event: SeaEvent | undefined): SeaEvent | undefined => {
  if (event?.kind === 'storm') {
    const lost = event.washedOverboard
    const kept = lost && Math.round(lost.quantity * cargoLossFactorOf(career))
    const { washedOverboard: _lost, ...rest } = event
    return {
      ...rest,
      hullLost: Math.round(event.hullLost * stormFactorOf(career)),
      ...(lost && kept && kept > 0 && { washedOverboard: { ...lost, quantity: kept } }),
    }
  }
  if (event?.kind === 'sickness')
    return { ...event, sick: Math.max(1, Math.round(event.sick * sicknessFactorOf(career))) }
  return event
}

/** The ship's surgeon opens the medicine chests for the sick. */
const treated = (
  event: SeaEvent | undefined,
  { stores, crew }: Pick<GameState, 'stores' | 'crew'>,
): SeaEvent | undefined =>
  event?.kind === 'sickness'
    ? {
        ...event,
        ...treatSick(event.sick, stores, helpOf(crew, 'surgeon')),
        ...(crew.surgeon && { surgeon: true as const }),
      }
    : event

/** Medicine chests opened for the sick are gone. */
const storesAfter = (stores: Stores, event: SeaEvent): Stores =>
  event.kind === 'sickness' && event.chestsUsed
    ? { ...stores, medicine: medicineOf(stores) - event.chestsUsed }
    : stores

/** The ship's speed with this crew, quickened by what the captain knows. */
export const skilledSpeed = (career: Career, crew: Crew, type: ShipTypeId): number =>
  Math.round(shipSpeedWith(crew, type) * speedFactor(career))

/** A sailor's bounty for this captain. */
export const sailorPriceFor = (state: GameState): number =>
  SAILOR_HIRE_PRICE - rankOf(state.career, 'recruiter') * RECRUITER_CUT

export type LearnOutcome = { ok: true; state: GameState } | { ok: false; error: LearnError }

/** Spends a skill point. */
export const learnSkillHere = (state: GameState, skill: SkillId): LearnOutcome => {
  const result = learnSkill(state.career, skill)
  if (!result.ok) return result
  const { career } = result
  const shipSpeed = skilledSpeed(career, state.crew, state.ship.type)
  const player = { ...state.player, holdCapacity: holdFor(career, state.ship.type) }
  const estate = { ...state.estate, perks: estatePerksOf(career) }
  return { ok: true, state: { ...state, career, shipSpeed, player, estate } }
}

/** Standing earned with the countries, grown for a friend of the magistrates. */
const boosted = (state: GameState, reputation: Reputation): Reputation =>
  boostGains(state.reputation, reputation, standingFactorOf(state.career))

/** True when the ship is sunk or taken and no other has replaced her yet. */
const isGoneFrom = (fleet: Fleet, id: NpcId): boolean => {
  const ship = fleet.find((each) => each.id === id)
  return ship === undefined || isGone(ship)
}

/**
 * The magistrate's errand in this port today, richer for a friend of the
 * country. No bounty is offered on a pirate already sunk and not yet replaced.
 */
export const errandHere = (state: GameState, portId: PortId) =>
  errandIn(
    portId,
    state.day,
    isFriendly(state.reputation, PORT_STATE[portId]),
    huntBonusOf(state.career),
    PIRATE_IDS.filter((id) => !isGoneFrom(state.fleet, id)),
  )

/** This week's great contract in this port, if it is a big market; richer for a friend. */
export const contractHere = (state: GameState, portId: PortId) =>
  contractIn(portId, state.day, isFriendly(state.reputation, PORT_STATE[portId]))

export type ErrandOutcome =
  | { ok: true; state: GameState; results?: ErrandResult[] }
  | { ok: false; error: ErrandError | AtSeaError }

/** Takes the magistrate's errand, or the great contract, on offer in this port. */
export const takeErrandHere = (state: GameState, id: string): ErrandOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const hostile = isHostile(state.reputation, PORT_STATE[portId])
  const contract = contractHere(state, portId)
  const offer = contract?.id === id ? contract : errandHere(state, portId)
  const result = takeErrand(state.player, offer, id, hostile)
  if (!result.ok) return result
  const taken = { ...state, player: result.player }
  return { ok: true, state: offer?.kind === 'hunt' ? reportPirate(taken, offer.target) : taken }
}

/** Pirates the player has been asked to hunt. */
const huntedPirates = (state: GameState): PirateId[] => [
  ...new Set(
    (state.player.errands ?? []).flatMap((errand) =>
      errand.kind === 'hunt' ? [errand.target] : [],
    ),
  ),
]

/** How far the lookout sees, in miles: a sharp lookout half as far again. */
const lookoutMiles = (career: Career): number => SIGHT_RANGE * lookoutFactorOf(career)

/** The magistrate tells where the pirate was last reported, the day the hunt is taken. */
const reportPirate = (state: GameState, id: PirateId): GameState => {
  const pirate = state.fleet.find((ship) => ship.id === id)
  if (!pirate || isGone(pirate)) return state
  return { ...state, sightings: { ...state.sightings, [id]: { at: pirate.at, day: state.day } } }
}

/**
 * The lookout's log for the hunted pirates: one in sight now is marked where
 * she is today, the others keep their last sighting. Pirates no longer hunted,
 * or sunk, are struck off.
 */
export const noteSightings = (state: GameState): GameState => {
  const lookout = shipPosition(state)
  const reach = lookoutMiles(state.career)
  const next: Sightings = {}
  for (const id of huntedPirates(state)) {
    const pirate = state.fleet.find((ship) => ship.id === id)
    if (!pirate || isGone(pirate)) continue
    const seen = !isInPort(pirate) && distanceBetween(pirate.at, lookout) <= reach
    const last = seen ? { at: pirate.at, day: state.day } : state.sightings?.[id]
    if (last) next[id] = last
  }
  const before = state.sightings ?? {}
  const same =
    Object.keys(next).length === Object.keys(before).length &&
    Object.entries(next).every(([id, seen]) => before[id as PirateId] === seen)
  if (same) return state
  if (Object.keys(next).length === 0) {
    const { sightings: _none, ...rest } = state
    return rest
  }
  return { ...state, sightings: next }
}

/** Hands this town the goods its magistrate asked for. */
export const supplyErrandHere = (state: GameState, id: string): ErrandOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = supplyErrand(state.player, state.reputation, portId, id)
  if (!result.ok) return result
  // The merchants' guild sees its members paid a little more for a great contract.
  const guild = contractFactorOf(state.career) - 1
  const results = result.settled.results.map((each) =>
    each.errand.kind === 'contract' && guild > 0
      ? { ...each, gold: Math.round(each.gold * (1 + guild)) }
      : each,
  )
  const extra = results.reduce(
    (sum, each, i) => sum + each.gold - (result.settled.results[i]?.gold ?? each.gold),
    0,
  )
  const player = { ...result.settled.player, gold: result.settled.player.gold + extra }
  const reputation = boosted(state, result.settled.reputation)
  const career = gainXp(state.career, earnedXp(results.map(({ gold }) => gold)))
  const contracts = results.filter(({ errand }) => errand.kind === 'contract').length
  const deeds = tallied(tallied(state.deeds, 'contracts', contracts), 'errands', results.length)
  return {
    ok: true,
    state: { ...state, player, reputation, career, deeds },
    results,
  }
}

export type ShipyardOutcome =
  | { ok: true; state: GameState; deal?: ShipDeal }
  | { ok: false; error: ShipyardError | CommandError | AtSeaError }

/** Why this port's yard would not sell or build the captain this ship, if it would not. */
export const commandBarHere = (
  state: GameState,
  portId: PortId,
  type: ShipTypeId,
): CommandError | undefined => commandBar(levelOf(state.career), state.reputation, portId, type)

const withShip = (state: GameState, player: Player, ship: OwnedShip): GameState => {
  const crew = fitCrew(state.crew, ship.type)
  const fitted = fitStores(state.stores, ship.type, dockedPort(state) ?? STARTING_PORT)
  return {
    ...state,
    player: {
      ...player,
      gold: player.gold + fitted.refund,
      holdCapacity: holdFor(state.career, ship.type),
    },
    ship,
    crew,
    stores: fitted.stores,
    shipSpeed: skilledSpeed(state.career, crew, ship.type),
  }
}

export type CrewOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: CrewError | AtSeaError }

export const withCrew = (state: GameState, result: CrewResult): CrewOutcome =>
  result.ok
    ? {
        ok: true,
        state: {
          ...state,
          player: result.player,
          crew: result.crew,
          shipSpeed: skilledSpeed(state.career, result.crew, state.ship.type),
        },
      }
    : result

/** Sign on sailors from this port's tavern. */
export const hireSailorsHere = (state: GameState, quantity: number): CrewOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, crew, ship, day } = state
  const result = hireSailors({ player, crew, type: ship.type, portId, day, quantity })
  // A good recruiter gets the same men for a smaller bounty.
  const saved = Math.floor((SAILOR_HIRE_PRICE - sailorPriceFor(state)) * quantity)
  return withCrew(
    state,
    result.ok && saved > 0
      ? { ...result, player: { ...result.player, gold: result.player.gold + saved } }
      : result,
  )
}

/** Put sailors ashore in this port. */
export const dismissSailorsHere = (state: GameState, quantity: number): CrewOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  return withCrew(state, dismissSailors(state.player, state.crew, quantity))
}

/** Sign on the helper of this kind sitting in this port's tavern today. */
export const hireOfficerHere = (state: GameState, role: OfficerRole): CrewOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  return withCrew(state, hireOfficer(state.player, state.crew, portId, state.day, role))
}

/** Let an officer go in this port. */
export const dismissOfficerHere = (state: GameState, role: OfficerRole): CrewOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  return withCrew(state, dismissOfficer(state.player, state.crew, role))
}

/** Buy a ship this port's yard has ready, trading in the old one. */
export const buyShipHere = (state: GameState, type: ShipTypeId): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const bar = commandBarHere(state, portId, type)
  if (bar) return { ok: false, error: bar }
  const { player, ship } = state
  const result = buyReadyShip({
    player,
    ship,
    career: state.career,
    yard: state.yards[portId],
    portId,
    type,
  })
  if (!result.ok) return result
  const yards = { ...state.yards, [portId]: result.yard }
  return {
    ok: true,
    state: { ...withShip(state, result.player, result.ship), yards },
    deal: result.deal,
  }
}

/** Order a ship from this port's yard, paying the deposit. */
export const orderShipHere = (state: GameState, type: ShipTypeId): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const bar = commandBarHere(state, portId, type)
  if (bar) return { ok: false, error: bar }
  const { player, order, day } = state
  const result = placeOrder({ player, order, portId, type, day })
  if (!result.ok) return result
  return { ok: true, state: { ...state, player: result.player, order: result.order } }
}

export type RefitOutcome<E> = { ok: true; state: GameState } | { ok: false; error: E | AtSeaError }

const refit =
  <E>(
    run: (
      player: Player,
      ship: OwnedShip,
      quantity: number,
    ) => { ok: true; player: Player; ship: OwnedShip } | { ok: false; error: E },
  ) =>
  (state: GameState, quantity: number): RefitOutcome<E> => {
    if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
    const result = run(state.player, state.ship, quantity)
    if (!result.ok) return result
    return { ok: true, state: { ...state, player: result.player, ship: result.ship } }
  }

/** Buy cannons at this port's yard into empty gun ports. */
export const buyCannonsHere = (state: GameState, quantity: number): RefitOutcome<CannonError> =>
  refit<CannonError>((player, ship, count) =>
    buyCannons(player, ship, count, cannonPriceFor(state)),
  )(state, quantity)

/** What a cannon costs this captain at the yard. */
export const cannonPriceFor = (state: GameState): number =>
  Math.round(CANNON_PRICE * cannonPriceFactorOf(state.career))

/** The pirates' price for letting this captain pass. */
export const tributeFor = (state: GameState): number =>
  tribute(state.player, tributeFactorOf(state.career))

/** Sell cannons back to this port's yard. */
export const sellCannonsHere = refit<CannonError>(sellCannons)

/** Mend the hull at this port's yard, up to `most` points, as far as the purse allows. */
export const repairHere = (state: GameState, most?: number): RefitOutcome<RepairError> =>
  refit<RepairError>((player, ship) =>
    repairShip(player, ship, repairFactorOf(state.career), most),
  )(
    state,
    1,
  )

/** Take the ordered ship in the port that built her. */
export const collectShipHere = (state: GameState): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, ship, order, day } = state
  const result = collectOrder({ player, ship, career: state.career, order, portId, day })
  if (!result.ok) return result
  const { order: _collected, ...rest } = withShip(state, result.player, result.ship)
  return { ok: true, state: rest, deal: result.deal }
}

/** Unload from the hold into the player's warehouse in this port. */
export const storeGoodsHere = storage(storeGoods)

/** Load from the player's warehouse in this port onto the ship. */
export const takeGoodsHere = storage(takeGoods)

const isSamePlace = (a: Location, b: Location): boolean =>
  a.kind === 'port' && b.kind === 'port'
    ? a.portId === b.portId
    : positionOf(a).lat === positionOf(b).lat && positionOf(a).lon === positionOf(b).lon

/**
 * The way by sea from where the ship is to any port or point at sea, and
 * the days it takes. Undefined when the ship is already there, or the point
 * is inland.
 */
export const planVoyage = (state: GameState, destination: Location): VoyagePlan | undefined => {
  if (isSamePlace(state.location, destination)) return undefined
  const path = findSeaPath(shipPosition(state), positionOf(destination))
  if (!path) return undefined
  const speed = sailingSpeed(state) * lightFactor(state, destination)
  return { destination, path, days: travelDays(path.distance, speed) }
}

/**
 * The state with the ship moved to where it is partway through today, and
 * the sea it passed on the way since dawn uncovered. The day itself goes on.
 */
const atMidDay = (state: GameState, midDay: MidDay | undefined): GameState => {
  const { voyage } = state
  if (!voyage || !midDay) return state
  const { course } = voyage
  const dawn = Math.max(0, course.sailed)
  const sailedToday = stretchOf(course.path, dawn, course.sailed + midDay.milesToday)
  return {
    ...state,
    location: { kind: 'sea', at: midDay.at },
    explored: revealAlong(state.explored, [...sailedToday, midDay.at], SIGHT_RANGE),
  }
}

/** The port nearest by sea to a point, with the way there. */
const nearestPort = (from: GeoPoint): { portId: PortId; path: SeaPath } | undefined => {
  let best: { portId: PortId; path: SeaPath } | undefined
  for (const portId of OPEN_PORT_IDS) {
    if (distanceBetween(from, PORT_POSITIONS[portId]) >= (best?.path.distance ?? Infinity)) continue
    const path = findSeaPath(from, PORT_POSITIONS[portId])
    if (path && path.distance < (best?.path.distance ?? Infinity)) best = { portId, path }
  }
  return best
}

/**
 * Too few hands at sea to work the sails: the ship stops answering the helm
 * and drifts, slowly, to the nearest port. Nothing changes in port, for a
 * ship already drifting, or one with crew enough.
 */
export const driftIfShortHanded = (state: GameState, milesToday = 0): GameState => {
  if (state.location.kind !== 'sea' || state.voyage?.drifting) return state
  if (!isShortHanded(state.crew, state.ship.type)) return state
  const harbour = nearestPort(shipPosition(state))
  if (!harbour) return state
  const { chase: _dropped, ...rest } = state
  return {
    ...rest,
    shipSpeed: skilledSpeed(state.career, state.crew, state.ship.type),
    voyage: {
      destination: toPort(harbour.portId),
      course: startCourse(harbour.path, milesToday),
      drifting: true,
    },
  }
}

/** A course asked of a ship short of hands: she cannot leave port, and at sea she only drifts. */
const shortHandedCourse = (state: GameState, midDay: MidDay | undefined): SetCourseOutcome => {
  if (state.location.kind !== 'sea') return { ok: false, error: 'short-handed' }
  if (state.voyage?.drifting) return { ok: false, error: 'drifting' }
  return { ok: true, state: driftIfShortHanded(state, midDay?.milesToday ?? 0) }
}

/** Whether the ship drifts with too few hands to steer her. */
export const isDrifting = (state: GameState): boolean => state.voyage?.drifting === true

/**
 * Points the ship at a destination. Leaving a port, the player remembers its
 * market as it is today. No time passes until `sailDay`.
 *
 * Turning while under way, pass `midDay`: the new course starts where the
 * ship is now, and the miles already sailed today count against today's
 * run, so the ship never jumps back to where it was at dawn. Setting out
 * partway through a day, `midDay` says how much of it has gone, so the ship
 * leaves now instead of from where she would have been at dawn.
 */
export const setCourse = (
  state: GameState,
  destination: Location,
  midDay?: MidDay,
): SetCourseOutcome => {
  const here = atMidDay(state, midDay)
  if (isShortHanded(here.crew, here.ship.type)) return shortHandedCourse(here, midDay)
  if (isSamePlace(here.location, destination)) return { ok: false, error: 'already-there' }
  if (destination.kind === 'port' && !isPortOpen(destination.portId))
    return { ok: false, error: 'port-closed' }
  const plan = planVoyage(here, destination)
  if (!plan) return { ok: false, error: 'no-sea-path' }
  const portId = dockedPort(here)
  const seenMarkets = portId
    ? { ...here.seenMarkets, [portId]: { day: here.day, stocks: here.market[portId] } }
    : here.seenMarkets
  const milesToday = midDay ? midDay.milesToday : 0
  const { chase: _dropped, ...unchased } = here
  const isFullToTheHatches =
    portId !== undefined &&
    here.player.holdCapacity >= GREAT_HOLD &&
    freeHoldSpace(here.player) <= 0
  return {
    ok: true,
    state: {
      ...unchased,
      ...(isFullToTheHatches && { deeds: tallied(here.deeds, 'fullHolds') }),
      seenMarkets,
      location: { kind: 'sea', at: shipPosition(here) },
      voyage: { destination, course: startCourse(plan.path, milesToday) },
    },
  }
}

/** Miles the ship makes today: her speed, cut by a storm or helped by a fair wind. */
export const milesToday = (state: GameState): number =>
  sailingSpeed(state) *
  lightFactor(state, state.voyage?.destination) *
  state.run *
  nightSpeedFactorOf(state.career) *
  (isOpenOcean(shipPosition(state)) ? oceanSpeedFactorOf(state.career) : 1)

/** Days still to sail on the current voyage; 0 when not under way. */
export const daysToGo = (state: GameState): number =>
  state.voyage
    ? travelDays(
        milesLeft(state.voyage.course),
        sailingSpeed(state) * lightFactor(state, state.voyage.destination),
      )
    : 0

/** The lit lighthouse, or the old pilot's chart, shows the way in: the last miles to the island go faster. */
const lightFactor = (state: GameState, destination: Location | undefined): number =>
  destination?.kind === 'sea' &&
  isIslandPoint(destination.at) &&
  isWayKnown(state) &&
  distanceBetween(shipPosition(state), ISLAND_POSITION) <= LIGHT_RANGE
    ? LIGHT_SPEED
    : 1

const isWayKnown = ({ island }: GameState): boolean =>
  island?.village !== undefined &&
  (island.village.town?.secrecy?.lamp?.state === 'lit' || hasFind(island.village, 'pilot'))

/** Don Enrique's brig near the island today, if she is there. */
export const brigNow = ({ island, day }: GameState, dayFraction = 0): GeoPoint | undefined => {
  // Once the city's story has ended he has no island left to look for.
  if (island?.village && endingOf(island.village)) return undefined
  const saldana = island?.village && saldanaOf(island.village)
  return saldana && brigAt(saldana, day + dayFraction)
}

/** Whether anyone sees the captain close enough to the island to talk of it. */
const witnessNearIsland = (state: GameState): Witness | undefined => {
  if (state.location.kind !== 'sea') return undefined
  const { at } = state.location
  if (distanceBetween(at, ISLAND_POSITION) > SIGHTED_NEAR) return undefined
  const brig = brigNow(state)
  if (brig && distanceBetween(brig, at) <= BRIG_SIGHT) return 'brig'
  return state.fleet.some(
    (ship) => !isOutOfSight(ship) && distanceBetween(ship.at, at) <= SIGHTED_RANGE,
  )
    ? 'sighted'
    : undefined
}

/** How the city's story ended; undefined while it goes on. */
export const endingNow = ({ island }: GameState): Ending | undefined =>
  island?.village && endingOf(island.village)

/** Close to an island that has vanished, whoever follows the captain loses the way. */
const isTrailLost = (state: GameState, at: GeoPoint): boolean =>
  endingNow(state)?.kind === 'ghost' && distanceBetween(at, ISLAND_POSITION) <= GHOST_RANGE

/** How likely Kruk's xebec is to come upon the ship here today; 0 almost everywhere. */
const prowlChanceAt = ({ island, day, quietUntil }: GameState, at: GeoPoint): number => {
  const village = island?.village
  const raiders = village && raidersOf(village)
  const secrecy = village && secrecyOf(village)
  const ending = village && endingOf(village)?.kind
  if (!raiders || !secrecy || day < quietUntil) return 0
  // The king's guns, or the fog, keep him away for good.
  if (ending === 'governor' || ending === 'ghost') return 0
  return distanceBetween(at, ISLAND_POSITION) <= PROWL_RANGE
    ? prowlChance(raiders, secrecy, day)
    : 0
}

/**
 * One day passes for the whole world while the ship sails a day's distance
 * along its course. On the last day it reaches the destination: a port to
 * dock in, or a point at sea to lie at anchor.
 */
const sailDayAlone = (state: GameState, stormWaits: boolean): SailDayOutcome => {
  const { voyage } = state
  if (!voyage) return { ...passDay(state), arrived: undefined, event: undefined }
  const passed = spoilAtSea(eatAtSea(passDay(state)), state.daysAtSea)
  const { starved, spoiled } = passed
  const course = sailCourse(voyage.course, milesToday(state))
  const sailedToday = stretchOf(course.path, voyage.course.sailed, course.sailed)
  const explored = revealAlong(state.explored, sailedToday, SIGHT_RANGE)
  if (isCourseDone(course)) {
    const { voyage: _done, ...rest } = passed.state
    const isHome = voyage.destination.kind === 'port'
    const landed =
      voyage.destination.kind === 'port'
        ? landPassengers(rest.player, voyage.destination.portId, rest.day)
        : { player: rest.player, paid: [] }
    const handed =
      voyage.destination.kind === 'port'
        ? deliverErrands(
            landed.player,
            creditFares(rest.reputation, landed.paid),
            voyage.destination.portId,
          )
        : { player: landed.player, reputation: rest.reputation, results: [] }
    // The harbour master takes his dues before anyone goes ashore.
    const dues =
      voyage.destination.kind === 'port'
        ? Math.min(
            Math.max(0, handed.player.gold),
            Math.round(
              portDues(rest.ship.type, voyage.destination.portId, handed.reputation) *
                duesFactorOf(state.career),
            ),
          )
        : 0
    const docked = { ...handed.player, gold: handed.player.gold - dues }
    // Ashore the sick are nursed back to health at once.
    const nursed = isHome ? recoverAll(rest.crew) : rest.crew
    const rescued = isHome ? rescueBroke(docked, nursed, rest.ship.type) : rest
    // A broke captain is given food enough to sail on, as he is given hands.
    const stores =
      isHome && docked.gold < RESCUE_GOLD_BELOW
        ? atLeastFood(rest.stores, rescued.crew, rest.ship.type, RESCUE_FOOD_DAYS)
        : rest.stores
    // Safe in harbour, no pirate can follow her in.
    const [fleet, rngState] = isHome
      ? withRng(rest.rngState, (rng) => callOffChases(rest.fleet, rng))
      : [rest.fleet, rest.rngState]
    const settled = collectIfDue({
      ...rest,
      fleet,
      rngState,
      reputation: boosted(state, handed.reputation),
      ...(voyage.destination.kind === 'port' &&
        hasBank(voyage.destination.portId) && {
          bank: noteRates(rest.bank, [voyage.destination.portId], rest.day),
        }),
      ...(voyage.destination.kind === 'port' &&
        hasSkill(state.career, 'marketWise') && {
          seenMarkets: withNeighbours(
            rest,
            voyage.destination.portId,
            rankOf(state.career, 'marketWise'),
          ),
        }),
      career: gainXp(
        voyage.destination.kind === 'port'
          ? callAt(state.career, voyage.destination.portId)
          : state.career,
        earnedXp([
          ...landed.paid.map(({ paid }) => paid),
          ...handed.results.map(({ gold }) => gold),
        ]),
      ),
      player: rescued.player,
      ...(rescued.player.gold > docked.gold && isHome && { deeds: tallied(rest.deeds, 'rescues') }),
      crew: rescued.crew,
      stores,
      shipSpeed: skilledSpeed(state.career, rescued.crew, rest.ship.type),
      explored,
      location: voyage.destination,
      run: 1,
      daysAtSea: isHome ? 0 : rest.daysAtSea + 1,
    })
    // The prize court buys whatever she towed in.
    const sale = isHome ? sellPrizes(settled.state) : { state: settled.state, sold: [] }
    // Reaching a point at sea short of hands, she cannot lie at anchor there: the drift begins.
    const landedState = driftIfShortHanded(sale.state)
    return {
      state: landedState,
      made: passed.made,
      arrived: landedState.voyage ? undefined : voyage.destination,
      deserted: passed.deserted,
      event: undefined,
      ...(starved > 0 && { starved }),
      ...(hasSpoiled(spoiled) && { spoiled }),
      ...(settled.seized && { seized: settled.seized }),
      ...(sale.sold.length > 0 && { prizesSold: sale.sold }),
      ...(landed.paid.length > 0 && { fares: landed.paid }),
      ...(handed.results.length > 0 && { delivered: handed.results }),
      ...(dues > 0 && { dues }),
      ...(passed.lapsed && { lapsed: passed.lapsed }),
      ...(passed.convoyIncome && { convoyIncome: passed.convoyIncome }),
      ...(passed.convoyRaids && { convoyRaids: passed.convoyRaids }),
      ...(passed.convoysSold && { convoysSold: passed.convoysSold }),
      ...(passed.convoysDismissed && { convoysDismissed: passed.convoysDismissed }),
      ...(passed.convoysPromoted && { convoysPromoted: passed.convoysPromoted }),
      ...(passed.convoyDeliveries && { convoyDeliveries: passed.convoyDeliveries }),
      ...(passed.banking && { banking: passed.banking }),
    }
  }
  const at = courseFix(course).at
  const sailed: GameState = {
    ...passed.state,
    explored,
    location: { kind: 'sea', at },
    voyage: { ...voyage, course },
    daysAtSea: passed.state.daysAtSea + 1,
  }
  const [{ event, after, pursuit, escorts, isAmbushed }, rngState] = withRng(
    sailed.rngState,
    (rng) => {
      const event = treated(seasoned(state.career, weatherAt(sailed, at, rng)), sailed)
      const waits = stormWaits && event?.kind === 'storm'
      const after =
        event && !waits
          ? { ...applySeaEvent(sailed, event), stores: storesAfter(sailed.stores, event) }
          : sailed
      const shipSpeed = skilledSpeed(state.career, after.crew, after.ship.type)
      const next = fixAlong(
        course.path,
        course.sailed +
          shipSpeed * towFactor(state.prizes) * mastFactor(sailed.ship) * runAfter(event),
      ).at
      const quarry = {
        at,
        next,
        canBeSpotted: sailed.day >= sailed.quietUntil,
        isWanted: isWanted(sailed),
        hasContraband: contrabandAboard(sailed).length > 0,
        dread: dreadOf(state.career),
        hostileTo: arrestingCrowns(sailed),
        isPirateFriend: endingNow(sailed)?.kind === 'pirate',
      }
      // Nobody hunts a ship in a race, and near an island that is no more nobody can.
      const pursuit: PursuitOutcome = sailed.regatta
        ? { fleet: sailed.fleet }
        : isTrailLost(sailed, at)
          ? { fleet: callOffChases(sailed.fleet, rng) }
          : pursuePlayer(sailed.fleet, quarry, rng)
      const caught = pursuit.caught
      // A squadron sent to detain her comes in full; a warship after an outlaw brings one or both escorts.
      const escorts: readonly Escort[] = !caught
        ? []
        : pursuit.arrest
          ? escortsOf(caught)
          : kindOf(caught) === 'navy' && quarry.isWanted
            ? escortsOf(caught).slice(0, rng() < 0.5 ? 1 : 2)
            : []
      const prowl = caught ? 0 : prowlChanceAt(sailed, at)
      const isAmbushed = prowl > 0 && rng() < prowl
      return { event, after, pursuit, escorts, isAmbushed }
    },
  )
  const pirate = pursuit.caught ?? (isAmbushed ? 'wet-nail' : undefined)
  const storm = stormWaits && event?.kind === 'storm' ? event : undefined
  return {
    state: driftIfShortHanded({
      ...sailed,
      ...after,
      ...(storm && { storm: { stage: 'sighted', seed: sailed.rngState, event: storm } }),
      fleet: pursuit.fleet,
      rngState,
      run: runAfter(event),
      shipSpeed: skilledSpeed(state.career, after.crew, after.ship.type),
      ...(pirate && {
        encounter: {
          foe: pirate,
          ...(pursuit.arrest
            ? { arrest: true as const }
            : kindOf(pirate) === 'navy' && !isWanted(sailed) && { inspection: true as const }),
          ...(escorts.length > 0 && { escorts }),
        },
        quietUntil: sailed.day + QUIET_DAYS,
      }),
    }),
    made: passed.made,
    arrived: undefined,
    deserted: passed.deserted,
    event: storm ? undefined : event,
    ...(starved > 0 && { starved }),
    ...(hasSpoiled(spoiled) && { spoiled }),
    ...(passed.lapsed && { lapsed: passed.lapsed }),
    ...(passed.convoyIncome && { convoyIncome: passed.convoyIncome }),
    ...(passed.convoyRaids && { convoyRaids: passed.convoyRaids }),
    ...(passed.convoysSold && { convoysSold: passed.convoysSold }),
    ...(passed.convoysDismissed && { convoysDismissed: passed.convoysDismissed }),
    ...(passed.convoysPromoted && { convoysPromoted: passed.convoysPromoted }),
    ...(passed.convoyDeliveries && { convoyDeliveries: passed.convoyDeliveries }),
    ...(passed.banking && { banking: passed.banking }),
  }
}

/** What the sea does to the ship today; in a race, the same to every ship in these waters. */
const weatherAt = (sailed: GameState, at: GeoPoint, rng: Rng): SeaEvent | undefined => {
  const roll = (own: Rng) => rollSeaEvent({ ...sailed, at }, own, seaLuckOf(sailed.career))
  if (!sailed.regatta) return roll(rng)
  return withRng(weatherSeed(sailed.regatta.week, sailed.day, at), roll)[0]
}

/** The crew eats a day's rations at sea; with the barrels empty, hunger takes some of them. */
export const eatAtSea = (passed: DayOutcome): DayOutcome & { starved: number } => {
  const meal = eatDay(passed.state.stores, passed.state.crew, rationFactorOf(passed.state.career))
  return {
    ...passed,
    state: { ...passed.state, stores: meal.stores, crew: recoverDay(meal.crew) },
    starved: meal.starved,
  }
}

/** A day at sea for the hold: cargo past its time goes bad (see `PERISHABLES`). */
const spoilAtSea = <T extends DayOutcome>(
  passed: T,
  daysAtSea: number,
): T & { spoiled: Spoiled } => {
  const { cargo, spoiled } = spoilCargo(
    passed.state.player.cargo,
    daysAtSea,
    cargoLossFactorOf(passed.state.career),
  )
  if (!hasSpoiled(spoiled)) return { ...passed, spoiled }
  return {
    ...passed,
    state: { ...passed.state, player: { ...passed.state.player, cargo } },
    spoiled,
  }
}

export type StoresOutcome =
  | { ok: true; state: GameState; total: number }
  | { ok: false; error: StoresError | AtSeaError }

/** Buy barrels of provisions in this port. */
export const buyProvisionsHere = (state: GameState, barrels: number): StoresOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = buyProvisions(state.player, state.stores, state.ship.type, portId, barrels)
  if (!result.ok) return result
  return {
    ok: true,
    state: { ...state, player: result.player, stores: result.stores },
    total: result.total,
  }
}

/** Buy chests of medicine in this port. */
export const buyMedicineHere = (state: GameState, chests: number): StoresOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  const result = buyMedicine(state.player, state.stores, state.ship.type, chests)
  if (!result.ok) return result
  return {
    ok: true,
    state: { ...state, player: result.player, stores: result.stores },
    total: result.total,
  }
}

/** Buy charges of powder and shot in this port. */
export const buyChargesHere = (state: GameState, charges: number): StoresOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  const { player, stores, ship } = state
  const result = buyCharges(player, stores, ship.type, ship.cannons, charges)
  if (!result.ok) return result
  return {
    ok: true,
    state: { ...state, player: result.player, stores: result.stores },
    total: result.total,
  }
}

export type FillOrder = { barrels: number; chests: number; charges: number }

/** What filling the store room buys: food first, then medicine, then charges, as far as the purse goes. */
export const fillOrder = (state: GameState, portId: PortId): FillOrder => {
  const { player, stores, ship } = state
  const barrels = affordableBarrels(player, stores, ship.type, portId)
  const afterFood = player.gold - barrels * barrelPrice(portId)
  const chests = affordableChests(afterFood, stores, ship.type)
  const afterMedicine = afterFood - chests * MEDICINE_PRICE
  const charges = Math.min(
    chargesToFill(stores, ship.type, ship.cannons),
    Math.floor(afterMedicine / CHARGE_PRICE),
  )
  return { barrels, chests, charges }
}

/** Ducats a fill order costs in this port. */
export const fillCost = (order: FillOrder, portId: PortId): number =>
  order.barrels * barrelPrice(portId) + order.chests * MEDICINE_PRICE + order.charges * CHARGE_PRICE

/** Whether food, medicine and charges are all topped up. */
export const isStoreFull = (state: GameState): boolean => {
  const { stores, ship } = state
  return (
    barrelsToTopUp(stores, ship.type) === 0 &&
    chestsToFill(stores, ship.type) === 0 &&
    chargesToFill(stores, ship.type, ship.cannons) === 0
  )
}

/** Fill the store room with provisions, medicine and charges, or buy as much as the purse allows. */
export const fillStoresHere = (state: GameState): StoresOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const order = fillOrder(state, portId)
  if (order.barrels + order.chests + order.charges === 0)
    return { ok: false, error: isStoreFull(state) ? 'store-full' : 'not-enough-gold' }
  const steps: [number, (at: GameState, quantity: number) => StoresOutcome][] = [
    [order.barrels, buyProvisionsHere],
    [order.chests, buyMedicineHere],
    [order.charges, buyChargesHere],
  ]
  let outcome: StoresOutcome = { ok: true, state, total: 0 }
  for (const [quantity, buyStep] of steps) {
    if (!outcome.ok || quantity === 0) continue
    const bought = buyStep(outcome.state, quantity)
    outcome = bought.ok ? { ...bought, total: bought.total + outcome.total } : bought
  }
  return outcome
}

/** True while the navies hunt the player. */
export const isWanted = (state: GameState): boolean => state.day < state.wantedUntil

/** Crowns whose squadrons come to detain the player: she stands below the hostile mark there. */
export const arrestingCrowns = (state: GameState): StateId[] =>
  state.day < (state.arrestFreeUntil ?? 0)
    ? []
    : (Object.keys(state.reputation) as StateId[]).filter((stateId) =>
        isHostile(state.reputation, stateId),
      )

/**
 * How often through the day a chasing ship looks again at her quarry and
 * turns after her: a true chase, not a run for a meeting point.
 */
export const CHASE_STEPS_PER_DAY = 8

/** Where the quarry will be at the next look, `dayFraction` through today: what the chaser steers for. */
const chaseAim = (ship: NpcShip, dayFraction: number): GeoPoint =>
  positionAt(ship, Math.min(1, dayFraction + 1 / CHASE_STEPS_PER_DAY))

const withoutChase = (state: GameState): GameState => {
  const { chase: _over, ...rest } = state
  return rest
}

/**
 * Dusk on a chase: close enough, and the guns run out; the quarry gone into
 * harbour, or too long hunted, and the chase is off; otherwise the course is
 * set afresh for where she will be tomorrow.
 */
const followChase = (outcome: SailDayOutcome): SailDayOutcome => {
  const { state } = outcome
  const { chase } = state
  if (!chase) return outcome
  if (state.encounter || state.location.kind === 'port')
    return { ...outcome, state: withoutChase(state) }
  const target = state.fleet.find((ship) => ship.id === chase.target)
  const at = shipPosition(state)
  if (!target || isGone(target))
    return { ...outcome, state: withoutChase(state), chaseEnded: 'gone' }
  if (isInPort(target)) return { ...outcome, state: withoutChase(state), chaseEnded: 'harbour' }
  if (distanceBetween(target.at, at) <= CATCH_RANGE)
    return { ...outcome, arrived: undefined, state: engage(state, target.id) }
  const days = chase.days + 1
  const aim = chaseAim(target, 0)
  const path = days < PLAYER_CHASE_DAYS ? findSeaPath(at, aim) : undefined
  if (!path) return { ...outcome, state: withoutChase(state), chaseEnded: 'tired' }
  return {
    ...outcome,
    arrived: undefined,
    state: {
      ...state,
      chase: { ...chase, days },
      location: { kind: 'sea', at },
      voyage: { destination: { kind: 'sea', at: aim }, course: startCourse(path) },
    },
  }
}

/** The quarry is run down: the ship heaves to beside her and the guns run out. */
const engage = (state: GameState, foe: NpcId): GameState => {
  const [battle, rngState] = withRng(state.rngState, (rng) => startBattle(foe, rng))
  const { voyage: _stopped, ...anchored } = withoutChase(state)
  const isCrime = kindOf(foe) !== 'pirate'
  const spec = NPCS[foe]
  return {
    ...anchored,
    ...(spec.kind === 'trader' && {
      reputation: changeStanding(state.reputation, PORT_STATE[spec.homePort], -ATTACK_PENALTY),
    }),
    rngState,
    encounter: { foe, ourAttack: true, battle },
    quietUntil: state.day + QUIET_DAYS,
    ...(isCrime && {
      wantedUntil: state.day + Math.round(WANTED_DAYS * wantedFactorOf(state.career)),
    }),
  }
}

/**
 * A look at the quarry partway through the day, `dayFraction` of it gone:
 * close enough and the fight begins here and now; otherwise the ship turns
 * after her again, from where she is, so she follows the quarry herself
 * instead of making for a meeting point. Nothing changes off a chase.
 */
export const closeOnQuarry = (state: GameState, dayFraction: number): GameState => {
  const { chase, voyage } = state
  if (!chase || !voyage || state.encounter || voyage.drifting) return state
  const target = state.fleet.find((ship) => ship.id === chase.target)
  if (!target || isGone(target) || isInPort(target)) return state
  const milesSoFar = Math.max(0, dayFraction) * milesToday(state)
  const at = fixAlong(voyage.course.path, voyage.course.sailed + milesSoFar).at
  const here = atMidDay(state, { at, milesToday: milesSoFar })
  if (distanceBetween(positionAt(target, dayFraction), at) <= CATCH_RANGE)
    return engage(here, target.id)
  const aim = chaseAim(target, dayFraction)
  const path = findSeaPath(at, aim)
  if (!path) return state
  return {
    ...here,
    voyage: {
      ...voyage,
      destination: { kind: 'sea', at: aim },
      course: startCourse(path, milesSoFar),
    },
  }
}

/**
 * One day passes for the whole world while the ship sails a day's distance
 * along its course; on a chase, the course then turns after the quarry.
 */
export const sailDay = (
  before: GameState,
  /** `stormWaits`: a storm is left for the captain to meet, not settled by chance at once. */
  { stormWaits = false }: { stormWaits?: boolean } = {},
): SailDayOutcome => {
  const state = before.storm ? weatherStorm(before, before.storm.event) : before
  const alone = sailDayAlone(state, stormWaits)
  const followed = followChase(alone)
  // Wreckage and wonders are luck a race leaves out.
  const outcome = state.regatta
    ? followed
    : withWonders(state, withWrecks(state, followed))
  const sailed = noteSightings(withNewMast(outcome.state))
  const run = tallied(sailed.deeds, 'miles', milesMade(state))
  return { ...outcome, state: { ...sailed, deeds: noteSailed(run, outcome) } }
}

/** What the day at sea and the landing at its end add to the captain's deeds. */
const noteSailed = (deeds: Deeds, { event, fares, delivered, prizesSold, salvaged }: SailDayOutcome): Deeds => {
  const winds = tallied(deeds, 'fairWinds', event?.kind === 'fair-wind' ? 1 : 0)
  const travellers = (fares ?? []).reduce((sum, { passage }) => sum + passage.count, 0)
  const landed = tallied(winds, 'passengers', travellers)
  const errands = tallied(landed, 'errands', delivered?.length ?? 0)
  const prizes = tallied(errands, 'prizes', prizesSold?.length ?? 0)
  return tallied(prizes, 'wrecks', salvaged?.length ?? 0)
}

/** The miles made good today, up to the destination and no further. */
const milesMade = (state: GameState): number => {
  if (!state.voyage) return 0
  const { course } = state.voyage
  return sailCourse(course, milesToday(state)).sailed - course.sailed
}

/** The storm is over and has done this to the ship; short of hands after it, she drifts. */
export const weatherStorm = (state: GameState, event: Storm['event']): GameState => {
  const { storm: _over, ...rest } = state
  const after = { ...rest, ...applySeaEvent(state, event) }
  return driftIfShortHanded({
    ...after,
    shipSpeed: skilledSpeed(after.career, after.crew, after.ship.type),
  })
}

/** The stretch of sea the ship covers today on her course, as `sailDayAlone` sails it. */
const trackToday = (state: GameState): GeoPoint[] => {
  const { voyage } = state
  if (!voyage) return []
  const course = sailCourse(voyage.course, milesToday(state))
  return stretchOf(course.path, voyage.course.sailed, course.sailed)
}

/**
 * Wreckage at the end of a day: what has sunk is gone, what the ship sailed
 * through today is taken aboard, and now and then new wreckage turns up in sight.
 */
const withWrecks = (before: GameState, outcome: SailDayOutcome): SailDayOutcome => {
  const { state } = outcome
  const track = trackToday(before)
  const afloat = afloatWrecks(state.wrecks ?? [], state.day)
  const passed = afloat.filter((wreck) => isPassedBy(wreck, track))
  let { player, stores } = state
  const salvaged = passed.map((wreck) => {
    const taken = stowSpoils(wreck.spoils, player, stores, state.ship)
    ;({ player, stores } = takeSpoils(player, stores, state.ship, taken))
    return taken
  })
  const left = afloat.filter((wreck) => !passed.includes(wreck))
  const atSea = before.voyage !== undefined && state.location.kind === 'sea'
  const [wrecks, rngState] = atSea
    ? withRng(state.rngState, (rng) =>
        maybeSpawnWreck(left, shipPosition(state), state.day, rng, seaLuckOf(state.career).wreck),
      )
    : [left, state.rngState]
  return {
    ...outcome,
    state: {
      ...state,
      player,
      stores,
      wrecks,
      rngState,
      career: gainXp(state.career, salvaged.length * WRECK_XP),
    },
    ...(salvaged.length > 0 && { salvaged }),
  }
}

/** In harbour the carpenters step a new mast at once. */
const withNewMast = (state: GameState): GameState => {
  if (!state.ship.brokenMast || state.location.kind !== 'port') return state
  const { brokenMast: _mended, ...ship } = state.ship
  return { ...state, ship }
}

/** Once in a long while a day under way brings something rare: a treasure map, signs of the Kraken, an island no chart shows, a ship out of the fog. */
const withWonders = (before: GameState, outcome: SailDayOutcome): SailDayOutcome => {
  const { state } = outcome
  if (!before.voyage) return outcome
  const wonders = wondersAfter(state, (outcome.salvaged?.length ?? 0) > 0)
  return !wonders || wonders === state.wonders ? outcome : { ...outcome, state: { ...state, wonders } }
}

const wondersAfter = (state: GameState, salvaged: boolean): Wonders | undefined => {
  const { location, encounter, voyage } = state
  const wonders = state.wonders ?? NO_WONDERS
  // A ship alongside, or no hand at the helm, and the beast lets them be.
  if (wonders.kraken) {
    const isAlone = location.kind === 'sea' && !encounter && !voyage?.drifting
    return reachLair(wonders, isAlone ? location.at : undefined)
  }
  if (wonders.galleon || wonders.whale) return wonders
  // The letters whisper at sea, and only to a captain with nothing else on hand.
  if (wonders.dutchman)
    return location.kind === 'sea' && !encounter ? carryLetters(wonders) : wonders
  if (location.kind !== 'sea') return state.wonders
  const seed = wonderSeed(state.rngState, state.day)
  const day = wonderDay(wonders, { at: location.at, seed, salvaged })
  const lair = encounter ? undefined : tomorrowOnCourse(state)
  if (!lair) return day
  const { cannons } = state.ship
  const watched = watchForKraken(day, {
    at: location.at,
    level: levelOf(state.career),
    cannons,
    lair,
    seed,
  })
  if (watched !== day) return watched
  const sighted = watchForWhale(day, { at: location.at, seed })
  return sighted === day ? watchForDutchman(day, { at: location.at, seed }) : sighted
}

/** Where a day more on this course brings the ship; undefined off course, on a chase, adrift or all but arrived. */
const tomorrowOnCourse = (state: GameState): GeoPoint | undefined => {
  const { voyage, chase } = state
  const miles = milesToday(state)
  if (!voyage || chase || voyage.drifting || milesLeft(voyage.course) <= miles) return undefined
  return fixAlong(voyage.course.path, voyage.course.sailed + miles).at
}

/** Spoils already fitted to the hold and store room, put there: ducats in the purse, goods below, stores aboard. */
export const takeSpoils = (
  player: Player,
  stores: Stores,
  ship: OwnedShip,
  spoils: Spoils,
): { player: Player; stores: Stores } => ({
  player: settleBattle(player, spoils),
  stores: {
    ...stores,
    provisions: stores.provisions + (spoils.provisions ?? 0),
    ...(spoils.medicine && { medicine: medicineOf(stores) + spoils.medicine }),
    ...(spoils.charges && { charges: chargesOf(stores, ship.cannons) + spoils.charges }),
  },
})

export type AttackError = 'unknown-ship' | 'in-harbour' | 'busy' | SetCourseError

export type AttackOutcome = { ok: true; state: GameState } | { ok: false; error: AttackError }

/** Gives chase to another ship, to fight her once she is run down. */
export const attackShip = (
  state: GameState,
  target: NpcId,
  midDay?: MidDay,
  dayFraction = 0,
): AttackOutcome => {
  if (state.encounter) return { ok: false, error: 'busy' }
  if (isShortHanded(state.crew, state.ship.type)) return { ok: false, error: 'short-handed' }
  const ship = state.fleet.find(({ id }) => id === target)
  if (!ship || isGone(ship)) return { ok: false, error: 'unknown-ship' }
  if (isInPort(ship)) return { ok: false, error: 'in-harbour' }
  const set = setCourse(state, { kind: 'sea', at: chaseAim(ship, dayFraction) }, midDay)
  if (!set.ok) return set
  return { ok: true, state: { ...set.state, chase: { target, days: 0 } } }
}

/** Stops where the ship is, partway through the day if given, and lies at anchor at sea. */
export const dropAnchor = (state: GameState, midDay?: MidDay): GameState => {
  if (isDrifting(state)) return state
  const { voyage: _stopped, chase: _off, ...rest } = atMidDay(state, midDay)
  return rest
}

/** The rest of a drift as a plan: the sea, not the player, chose the port. */
const driftPlan = (state: GameState): VoyagePlan | undefined => {
  const { voyage } = state
  if (!voyage) return undefined
  return { destination: voyage.destination, path: voyage.course.path, days: daysToGo(state) }
}

/** The longest voyage the game allows, a guard against a course that never ends. */
const MAX_VOYAGE_DAYS = 365

/**
 * Sails all the way to a destination at once: every day at sea passes for
 * the whole world (workshops included), and the ship arrives.
 */
export const sailTo = (state: GameState, destination: Location): SailOutcome => {
  const plan = isDrifting(state) ? driftPlan(state) : planVoyage(state, destination)
  const set: SetCourseOutcome = isDrifting(state)
    ? { ok: true, state }
    : setCourse(state, destination)
  if (!set.ok) return set
  if (!plan) return { ok: false, error: 'no-sea-path' }
  let atSea = set.state
  let made: ProductionReport = {}
  let seized: Seizure | undefined
  let prizesSold: readonly PrizeSale[] | undefined
  let fares: FarePaid[] | undefined
  let delivered: ErrandResult[] | undefined
  const lapsed: ErrandResult[] = []
  const salvaged: Spoils[] = []
  let dues = 0
  let spoiled: Spoiled = {}
  for (let day = 0; day < MAX_VOYAGE_DAYS; day++) {
    const sailed = sailDay(atSea)
    const { kraken, whale, dutchman } = sailed.state.wonders ?? {}
    // So do the signs of the Kraken, the beast itself, an island no chart shows, and the Dutchman.
    const krakenStirred = kraken !== undefined && kraken !== atSea.wonders?.kraken
    atSea = sailed.state
    dues += sailed.dues ?? 0
    if (sailed.spoiled) spoiled = addSpoiled(spoiled, sailed.spoiled)
    salvaged.push(...(sailed.salvaged ?? []))
    made = addReports(made, sailed.made)
    seized = sailed.seized ?? seized
    prizesSold = sailed.prizesSold ?? prizesSold
    fares = sailed.fares ?? fares
    delivered = sailed.delivered ?? delivered
    lapsed.push(...(sailed.lapsed ?? []))
    // A pirate alongside stops the passage: the player must deal with her first.
    if (sailed.arrived || atSea.encounter || krakenStirred || whale || isDutchmanNear(dutchman)) break
  }
  return {
    ok: true,
    state: atSea,
    plan,
    made,
    ...(seized && { seized }),
    ...(prizesSold && { prizesSold }),
    ...(fares && { fares }),
    ...(delivered && { delivered }),
    ...(lapsed.length > 0 && { lapsed }),
    ...(salvaged.length > 0 && { salvaged }),
    ...(dues > 0 && { dues }),
    ...(hasSpoiled(spoiled) && { spoiled }),
  }
}

/** Shorthand for a port as a destination. */
export const toPort = (portId: PortId): Location => ({ kind: 'port', portId })

export type EncounterError = 'no-encounter' | 'already-fighting' | 'not-fighting'

export type EncounterOutcome =
  | { ok: true; state: GameState; escaped?: boolean; hunted?: ErrandResult[] }
  | { ok: false; error: EncounterError }

/** The pirate goes back to her station to rest, and may not show herself for a while. */
/**
 * A beaten ship goes away to lick her wounds: a merchant into her home port,
 * a pirate or a warship back to the heart of her station, out of the fight for a while.
 */
/** The beaten ship is sunk or taken: off the sea until another replaces her. */
const sendBeatenAway = (fleet: Fleet, foe: NpcId, rng: Rng): Fleet =>
  fleet.map((ship) => (ship.id === foe ? sinkShip(ship, rng) : ship))

const withoutEncounter = (state: GameState): GameState => {
  const { encounter: _over, ...rest } = state
  return rest
}

/** The world's ship of that name, as she is today; a stand-in for one the sea has not seen yet. */
export const foeOf = (state: GameState, foe: NpcId): NpcShip =>
  state.fleet.find(({ id }) => id === foe) ?? { id: foe, at: shipPosition(state), restDays: 0 }

/** The player's edge in a fight: the captain's own skills, his lieutenant's and his surgeon's. */
export const prowessHere = ({ career, crew }: Pick<GameState, 'career' | 'crew'>): Prowess =>
  withHelpers(prowessOf(career), {
    lieutenant: helpOf(crew, 'lieutenant'),
    surgeon: helpOf(crew, 'surgeon'),
  })

/** The player's chance of outsailing this foe, her captain's seamanship counted. */
export const fleeOddsHere = (state: GameState, foe: NpcId): number =>
  fleeChance(
    foe,
    sailingSpeed(state),
    state.crew,
    prowessHere(state),
    npcSpeedFactor(foeOf(state, foe)),
  )

const isPirateKind = (foe: NpcId): boolean => kindOf(foe) === 'pirate'

/** Try to outsail the pirate. Fail, and she brings you to battle. */
export const fleeEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  // From his own harbour a captain does not run: he fights, or does not go out at all.
  if (encounter.harbour) return { ok: true, state: withoutEncounter(state) }
  const chance = fleeOddsHere(state, encounter.foe)
  const [outcome, rngState] = withRng(state.rngState, (rng) =>
    rng() < chance ? undefined : startBattle(encounter.foe, rng),
  )
  if (!outcome) {
    const deeds = isPirateKind(encounter.foe) ? tallied(state.deeds, 'escapes') : state.deeds
    return {
      ok: true,
      state: { ...withoutEncounter(state), rngState, ...(deeds && { deeds }) },
      escaped: true,
    }
  }
  return {
    ok: true,
    state: { ...state, rngState, encounter: { ...encounter, battle: outcome, fledFailed: true } },
    escaped: false,
  }
}

/** Pay the pirates what they ask, in gold and then in goods, and sail on. */
export const payOffEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  if (encounter.inspection) {
    // The guard takes the smuggled goods and lets her sail on.
    return {
      ok: true,
      state: {
        ...withoutEncounter(state),
        player: confiscate(state.player, contrabandAboard(state)),
      },
    }
  }
  // A fine paid to a warship settles the account: the navies stop hunting.
  const isFine = kindOf(encounter.foe) === 'navy'
  return {
    ok: true,
    state: {
      ...withoutEncounter(state),
      player: payTribute(state.player, tributeFactorOf(state.career)),
      ...(isFine && { wantedUntil: state.day }),
      // A squadron sent to detain her takes the fine and leaves her be for a month; her name is no better for it.
      ...(encounter.arrest && { arrestFreeUntil: state.day + ARREST_FINE_DAYS }),
    },
  }
}

/** Run out the guns and fight. */
export const fightEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  const [battle, rngState] = withRng(state.rngState, (rng) => startBattle(encounter.foe, rng))
  return {
    ok: true,
    state: {
      ...state,
      rngState,
      encounter: { ...encounter, battle },
      // Opening fire on the king's ship to keep smuggled goods makes her an outlaw.
      ...(encounter.inspection && {
        wantedUntil: state.day + Math.round(WANTED_DAYS * wantedFactorOf(state.career)),
      }),
    },
  }
}

/** One round of the battle with the captain's order; the last one settles the spoils. */
export const fightRoundHere = (state: GameState, order: Order, aim?: number): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  const { battle } = encounter
  if (!battle || battle.end) return { ok: false, error: 'not-fighting' }
  const [result, rngState] = withRng(state.rngState, (rng) =>
    fightRound(
      {
        battle,
        ship: state.ship,
        crew: state.crew,
        order,
        speed: state.shipSpeed,
        prowess: prowessHere(state),
        charges: chargesOf(state.stores, state.ship.cannons),
        ...(aim !== undefined && { aim }),
      },
      rng,
    ),
  )
  return concludeRound({ ...state, rngState }, encounter, result)
}

/** What the battle fought at the helm came to, for the game to settle. */
export type LiveOutcome = {
  end: BattleEnd
  /** Our hull and crew when the guns fell silent. */
  hull: number
  sailors: number
  chargesUsed: number
  /** What is left of the other ship. */
  enemy: Side
  seconds: number
  /** Foes taken prisoner on her decks, who sign on with us (as far as our ship has hammocks). */
  prisoners?: number
  /** How seasoned the crew came out of the fight for the decks. */
  drill?: Drill
  /** How each of her escorts came out of it, in order, and what was left of their hulls. */
  escorts?: readonly EscortFate[]
  escortHulls?: readonly number[]
}

/** The battle fought at the helm is over: hull, crew and charges as they were left, then the spoils. */
export const finishLiveBattle = (state: GameState, outcome: LiveOutcome): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  const { battle } = encounter
  if (!battle || battle.end) return { ok: false, error: 'not-fighting' }
  const maxHull = SHIP_TYPES[state.ship.type].hull
  const hull = Math.round(Math.min(maxHull, Math.max(1, outcome.hull)))
  const left = Math.max(0, Math.min(state.crew.sailors, Math.round(outcome.sailors)))
  const hammocks = SHIP_TYPES[state.ship.type].crew.max
  const sailors = Math.max(left, Math.min(hammocks, left + Math.max(0, Math.round(outcome.prisoners ?? 0))))
  const { intent: _spent, hint: _read, ...settled } = battle
  const fates = outcome.escorts
  // Whoever loses the battle keeps nothing taken in it, not even an escort carried earlier.
  const trophies =
    outcome.end === 'beaten'
      ? []
      : trophiesOf(
          encounter.foe,
          outcome.end === 'captured',
          outcome.enemy.hull,
          encounter.escorts ?? [],
          fates ?? [],
          outcome.escortHulls ?? [],
        )
  const withFates = {
    ...encounter,
    ...(fates && fates.length > 0 && { escortFates: fates }),
    ...(trophies.length > 0 && { trophies }),
  }
  return concludeRound(state, withFates, {
    battle: {
      ...settled,
      enemy: outcome.enemy,
      end: outcome.end,
      live: { seconds: Math.round(outcome.seconds), lost: Math.max(0, state.crew.sailors - left) },
    },
    ship: { ...state.ship, hull: Math.min(maxHull, hull) },
    crew: withDrill(state.crew, sailors, left, outcome.drill ?? state.crew.drill),
    chargesUsed: Math.max(0, Math.round(outcome.chargesUsed)),
  })
}

/** After a round, or the whole battle at the helm: the ship and crew as left, and the spoils if it is over. */
const concludeRound = (
  state: GameState,
  encounter: Encounter,
  result: RoundResult,
): EncounterOutcome => {
  const { battle } = result
  const prowess = prowessHere(state)
  const isBeaten = battle.end === 'sunk' || battle.end === 'captured'
  const arrested = encounter.arrest === true && battle.end === 'beaten'
  const { ship, crew } = result
  const foe = state.fleet.find(({ id }) => id === battle.foe)
  const spent = withCharges(state.stores, ship.type, state.ship.cannons, -result.chargesUsed)
  const [{ spoils, fleet }, rngState] = withRng(state.rngState, (rng) => {
    // Beaten by a squadron come to arrest her, she loses everything at once in gaol, not a share here.
    const won =
      battle.end && !arrested
        ? withSquadronMoney(
            battleSpoils(battle, rng, prowess.plunder, foe?.load, foe?.freight),
            encounter,
            isBeaten,
            rng,
            prowess.plunder,
          )
        : undefined
    return {
      // Only what fits in the hold and the store room is taken; the card shows what was.
      spoils: won && stowSpoils(won, state.player, spent, ship),
      fleet: isBeaten
        ? sendBeatenAway(state.fleet, battle.foe, rng)
        : battle.end === 'beaten'
          ? state.fleet.map((ship) =>
              ship.id === battle.foe ? { ...ship, captain: victor(ship) } : ship,
            )
          : state.fleet,
    }
  })
  const taken = spoils
    ? takeSpoils(state.player, spent, ship, spoils)
    : { player: state.player, stores: spent }
  const { stores } = taken
  const afterSpoils = taken.player
  const hunt = isBeaten
    ? huntDone(afterSpoils, state.reputation, battle.foe)
    : { player: afterSpoils, reputation: state.reputation, results: [] }
  return {
    ok: true,
    ...(hunt.results.length > 0 && { hunted: hunt.results }),
    state: {
      ...state,
      rngState,
      ship,
      crew,
      stores,
      shipSpeed: skilledSpeed(state.career, crew, ship.type),
      player: hunt.player,
      reputation: boosted(state, hunt.reputation),
      career: gainXp(
        state.career,
        (isBeaten ? BATTLE_XP : 0) + earnedXp(hunt.results.map(({ gold }) => gold)),
      ),
      fleet,
      ...(battle.end && {
        deeds: tallied(
          noteBattle(state.deeds, battle, encounter, { ship, hands: state.crew.sailors }),
          'errands',
          hunt.results.length,
        ),
      }),
      ...(isBeaten &&
        kindOf(battle.foe) === 'pirate' && {
          wonders: wonderSpoils(state.wonders ?? NO_WONDERS, {
            at: shipPosition(state),
            seed: wonderSeed(rngState, state.day),
          }),
        }),
      encounter: {
        ...encounter,
        battle,
        ...(spoils && { spoils }),
        ...(arrested && { arrested: true as const }),
      },
    },
  }
}

/** Prize money for a squadron's beaten escorts and, with none of it afloat, its war chest. */
const withSquadronMoney = (
  spoils: Spoils,
  encounter: Encounter,
  leadBeaten: boolean,
  rng: Rng,
  plunder: number,
): Spoils => {
  const { escorts, escortFates } = encounter
  if (!escorts || escorts.length === 0 || !escortFates || spoils.cargoTaken) return spoils
  const { escortGold, chest } = squadronPrizeMoney(escorts, escortFates, leadBeaten, rng, plunder)
  if (escortGold + chest === 0) return spoils
  return {
    ...spoils,
    gold: spoils.gold + escortGold + chest,
    ...(escortGold > 0 && { escortGold }),
    ...(chest > 0 && { chest }),
  }
}

const XEBEC_LOST: readonly EscortFate[] = ['sunk', 'captured']

/** What the battle on the night of the bell means for the city: the dawn, or the council's houses in ashes. */
const withNightSettled = (state: GameState, { battle }: Encounter): GameState => {
  const { island, day } = state
  const village = island?.village
  const end = battle?.end
  if (!end || !village || !cityOf(village)?.night) return state
  if (end !== 'sunk' && end !== 'captured' && end !== 'withdrew')
    return { ...state, island: burnCity(island, day) }
  return {
    ...state,
    island: { ...island, village: withDawn(village, { day, way: 'battle' }) },
    career: gainXp(state.career, NIGHT_XP),
  }
}

/** What a battle with Kruk's ships means for the island: the harbour held or lost, the xebec gone. */
const withKrukSettled = (state: GameState, encounter: Encounter): GameState => {
  const { island, day } = state
  const { battle, harbour, escortFates } = encounter
  const village = island?.village
  const raiders = village && raidersOf(village)
  const end = battle?.end
  if (!end || !raiders) return state
  const isTaken = end === 'sunk' || end === 'captured'
  if (!harbour)
    return battle.foe === 'wet-nail' && isTaken
      ? { ...state, island: { ...island, village: withRaiders(village, withXebecBeaten(raiders, day)) } }
      : state
  const isHeld = isTaken || end === 'withdrew'
  const isXebecLost = escortFates?.some((fate) => XEBEC_LOST.includes(fate)) ?? false
  const fought = withBattle(raiders, day, isHeld, raidWarningOf(village))
  const settled: Island = {
    ...island,
    village: withRaiders(village, isXebecLost ? withXebecBeaten(fought, day) : fought),
  }
  // Beaten while the raid was already on its way: there is nobody left to stop it.
  const isRaided = !isHeld && raiders.raidOn !== undefined
  return {
    ...state,
    island: isRaided ? sackIsland(settled, day) : settled,
    ...(isHeld && { career: gainXp(state.career, DEFENCE_XP) }),
  }
}

/**
 * The battle is over and its card read: sail on, with the trophies chosen in
 * tow, or, beaten by a squadron come to arrest her, to gaol. Trophies left
 * behind are scuttled.
 */
export const closeEncounter = (state: GameState, towed: readonly number[] = []): GameState => {
  const { encounter } = state
  if (!encounter?.battle?.end) return state
  if (encounter.arrested) return arrest(state)
  const taken = (encounter.trophies ?? []).filter((_, i) => towed.includes(i))
  const prizes = [...(state.prizes ?? []), ...taken].slice(0, TOW_LIMIT)
  const settle = isSquadronShip(encounter.foe) ? withNightSettled : withKrukSettled
  const sailing = settle(withoutEncounter(state), encounter)
  return prizes.length > 0 ? { ...sailing, prizes } : sailing
}

/** Sailing speed today: her own, slowed by the prizes in tow and a broken mast. */
export const sailingSpeed = (state: GameState): number =>
  state.shipSpeed * towFactor(state.prizes) * mastFactor(state.ship)

/** How many hull points the carpenters could patch from the trophies of the battle just won. */
export const trophyRepair = (state: GameState): number => {
  const { encounter } = state
  if (!encounter?.trophies || encounter.repaired) return 0
  return repairFromPrizes(state.ship, encounter.trophies)
}

export type TrophyRepairError = 'no-trophies' | 'sound' | 'done'

/**
 * Her carpenters strip planks and spars from the ships just taken to patch her
 * own hull, free and at once. The trophies can still be towed, but stripped
 * they fetch less.
 */
export const repairWithTrophies = (
  state: GameState,
): { ok: true; state: GameState; repaired: number } | { ok: false; error: TrophyRepairError } => {
  const { encounter } = state
  if (!encounter?.trophies || encounter.trophies.length === 0)
    return { ok: false, error: 'no-trophies' }
  if (encounter.repaired) return { ok: false, error: 'done' }
  const repaired = trophyRepair(state)
  if (repaired <= 0) return { ok: false, error: 'sound' }
  return {
    ok: true,
    repaired,
    state: {
      ...state,
      ship: { ...state.ship, hull: state.ship.hull + repaired },
      encounter: { ...encounter, repaired: true, trophies: stripped(encounter.trophies, repaired) },
    },
  }
}

/** The trophies once this much timber was taken from them, each giving her share. */
const stripped = (trophies: readonly Prize[], used: number): Prize[] => {
  const timber = trophies.reduce((sum, { hull }) => sum + hull * PRIZE_REPAIR_SHARE, 0)
  const share = timber > 0 ? Math.min(1, used / timber) : 0
  return trophies.map((prize) => ({
    ...prize,
    hull: Math.max(1, Math.round(prize.hull * (1 - PRIZE_REPAIR_SHARE * share))),
  }))
}

/** Casts off the prizes in tow: they drift away and she sails at her own speed again. */
export const cutTow = (state: GameState): GameState => {
  if (!state.prizes) return state
  const { prizes: _cast, ...free } = state
  return free
}

/** A prize sold to the prize court, and what she fetched. */
export type PrizeSale = { prize: Prize; gold: number }

/** The prize court in port buys every prize in tow; what each fetched. */
const sellPrizes = (state: GameState): { state: GameState; sold: readonly PrizeSale[] } => {
  if (!state.prizes || state.prizes.length === 0) return { state, sold: [] }
  const sold = state.prizes.map((prize) => ({ prize, gold: prizeValue(prize) }))
  const gold = sold.reduce((sum, sale) => sum + sale.gold, 0)
  const { prizes: _sold, ...rest } = state
  return { state: { ...rest, player: { ...rest.player, gold: rest.player.gold + gold } }, sold }
}

/** A captain arrested by a crown's squadron, and what it cost him. */
export type Prison = {
  portId: PortId
  crown: StateId
  /** The day of the arrest and the day the gates open. */
  from: number
  until: number
  /** What was confiscated: the ship, the gold, the goods in the hold. */
  ship: OwnedShip
  gold: number
  goods: number
  /** Sailors and officers who went their way. */
  crewLost: number
}

export type SurrenderError = 'no-encounter' | 'already-fighting' | 'not-an-arrest'

/** Strikes her colours to the squadron sent to detain her. */
export const surrenderEncounter = (
  state: GameState,
): { ok: true; state: GameState } | { ok: false; error: SurrenderError } => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  if (!encounter.arrest) return { ok: false, error: 'not-an-arrest' }
  return { ok: true, state: arrest(state) }
}

/** The crown's port nearest the place of arrest, where the gaol is. */
const gaolPort = (crown: StateId, at: GeoPoint): PortId => {
  const ports = OPEN_PORT_IDS.filter((portId) => PORT_STATE[portId] === crown)
  const candidates = ports.length > 0 ? ports : OPEN_PORT_IDS
  return (
    [...candidates].sort(
      (a, b) => distanceBetween(PORT_POSITIONS[a], at) - distanceBetween(PORT_POSITIONS[b], at),
    )[0] ?? STARTING_PORT
  )
}

/**
 * Taken by the squadron: the ship and everything aboard confiscated, most of
 * the purse taken, the crew gone, and a month in the crown's gaol. The world
 * goes on meanwhile: markets, workshops, convoys, the bank. When the gates
 * open the account with the crown is settled and an old hoy waits at the
 * gate for whatever he can pay.
 */
export const arrest = (state: GameState): GameState => {
  const foe = state.encounter?.foe
  const crown = (foe && navyStateOf(foe)) ?? 'spain'
  const portId = gaolPort(crown, shipPosition(state))
  const taken = Math.round(state.player.gold * ARREST_GOLD_SHARE)
  const goods = GOOD_IDS.reduce((sum, goodId) => sum + state.player.cargo[goodId].quantity, 0)
  const crewLost = state.crew.sailors + officersAboard(state.crew).length
  const { voyage: _seized, chase: _over, encounter: _done, prizes: _towed, ...rest } = state
  const hoy = createShip(STARTING_SHIP_TYPE)
  const jailed: GameState = {
    ...rest,
    location: { kind: 'port', portId },
    player: {
      ...state.player,
      gold: state.player.gold - taken,
      cargo: emptyCargo(),
      passengers: [],
      settlers: [],
      holdCapacity: holdFor(state.career, hoy.type),
    },
    // The ship stands for the old hoy he will be offered at the gate; she is his only once paid for.
    ship: { ...hoy, hull: Math.round(hoy.hull * OLD_HOY_HULL) },
    crew: { sailors: 0 },
    stores: { provisions: 0, medicine: 0, charges: 0 },
    daysAtSea: 0,
    run: 1,
    wantedUntil: state.day,
    reputation: {
      ...state.reputation,
      [crown]: Math.max(standingWith(state.reputation, crown), STANDING_AFTER_PRISON),
    },
    prison: {
      portId,
      crown,
      from: state.day,
      until: state.day + PRISON_DAYS,
      ship: state.ship,
      gold: taken,
      goods,
      crewLost,
    },
  }
  let served = { ...jailed, shipSpeed: skilledSpeed(state.career, jailed.crew, jailed.ship.type) }
  for (let day = 0; day < PRISON_DAYS; day++) served = passDay(served).state
  return served
}

/** What the old hoy at the gaol gate costs this captain: the price, or all he has. */
export const oldHoyPrice = (state: GameState): number =>
  Math.max(0, Math.min(OLD_HOY_PRICE, state.player.gold))

/** Buys the old hoy at the gaol gate, with a few hands and a week's biscuit, and is free. */
export const buyOldHoy = (
  state: GameState,
): { ok: true; state: GameState } | { ok: false; error: 'not-in-prison' } => {
  if (!state.prison) return { ok: false, error: 'not-in-prison' }
  const { prison: _served, ...free } = state
  const crew = createCrew(STARTING_SHIP_TYPE)
  const player = { ...free.player, gold: free.player.gold - oldHoyPrice(state) }
  return {
    ok: true,
    state: {
      ...free,
      player,
      crew,
      stores: storesFor(crew, STARTING_SHIP_TYPE, OLD_HOY_FOOD_DAYS),
      shipSpeed: skilledSpeed(state.career, crew, free.ship.type),
    },
  }
}

export type BankOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: BankError | BankHereError }

/** Banking needs a port with a bank. */
export type BankHereError = 'at-sea' | 'no-bank'

const banking =
  <A extends unknown[]>(
    run: (state: GameState, portId: BankPortId, ...args: A) => BankResult,
  ) =>
  (state: GameState, ...args: A): BankOutcome => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    if (!hasBank(portId)) return { ok: false, error: 'no-bank' }
    const result = run(state, portId, ...args)
    if (!result.ok) return result
    const bank = noteRates(result.bank, [portId], state.day)
    return { ok: true, state: { ...state, bank, player: result.player } }
  }

/** What a bank in this town makes of the captain: standing with its crown, level, usury. */
export const customerOf = (state: GameState, portId: BankPortId): Customer => ({
  standing: standingWith(state.reputation, PORT_STATE[portId]),
  level: levelOf(state.career),
  usurer: rankOf(state.career, 'usurer'),
})

/** Puts money in safekeeping in this port's bank: safe from pirates, but earning nothing. */
export const depositHere = banking((state, portId, amount: number) =>
  putIn(state.bank, state.player, portId, amount),
)

/** Draws money from safekeeping, with a fee if it was put in elsewhere. */
export const withdrawHere = banking((state, portId, amount: number) =>
  takeOut(state.bank, state.player, portId, amount),
)

/** Locks money from the purse in a deposit contract with this bank. */
export const signDepositHere = banking((state, portId, amount: number, days: number) =>
  signDeposit(state.bank, state.player, customerOf(state, portId), portId, amount, days, state.day),
)

/** Takes a loan contract from this bank, up to half of what the player owns. */
export const borrowHere = banking((state, portId, amount: number, days: number) =>
  signLoan(
    state.bank,
    state.player,
    customerOf(state, portId),
    portId,
    amount,
    days,
    state.day,
    loanLimitOf(state),
  ),
)

/** Pays back part or all of a loan, in any bank. */
export const repayHere = (state: GameState, id: number, amount: number) => {
  const outcome = repayLoan(state, id, amount)
  if (!outcome.ok) return outcome
  const settled = loansSettled(state.bank, outcome.state.bank, state.day)
  const deeds = tallied(state.deeds, 'loans', settled)
  return { ...outcome, state: { ...outcome.state, deeds } }
}

const repayLoan = banking((state, _portId, id: number, amount: number) =>
  repay(state.bank, state.player, id, amount, state.day),
)

/** The most this player can borrow today. */
export const loanLimitOf = (state: GameState): number => loanLimit(state, loanShareOf(state.career))

export type ConvoyOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: ConvoyError | CommandError | 'at-sea' }

/** Most ships the player may keep under hired captains: more with every title. */
export const fleetLimitOf = (state: GameState): number => convoysAllowed(levelOf(state.career))

/** Buys a ship off this port's yard to send out under a hired captain. */
export const buyConvoyShipHere = (
  state: GameState,
  type: ShipTypeId,
  name: string,
): ConvoyOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const bar = commandBarHere(state, portId, type)
  if (bar) return { ok: false, error: bar }
  const result = buyConvoyShip({
    convoys: state.convoys,
    limit: fleetLimitOf(state),
    player: state.player,
    yard: state.yards[portId],
    portId,
    type,
    name:
      cleanName(name) ||
      freshShipName(
        [state.captain.shipName, ...(state.convoys ?? []).map((convoy) => convoy.name)],
        state.day,
      ),
    day: state.day,
  })
  if (!result.ok) return result
  return {
    ok: true,
    state: {
      ...state,
      convoys: result.convoys,
      player: result.player,
      yards: { ...state.yards, [portId]: result.yard },
    },
  }
}

/** Sends the ship ordered from this yard into the fleet; the player keeps the ship he sails. */
export const collectOrderForConvoyHere = (state: GameState): ConvoyOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = collectOrderForConvoy({
    convoys: state.convoys,
    limit: fleetLimitOf(state),
    player: state.player,
    order: state.order,
    portId,
    name: freshShipName(
      [state.captain.shipName, ...(state.convoys ?? []).map((convoy) => convoy.name)],
      state.day,
    ),
    day: state.day,
  })
  if (!result.ok) return result
  const { order: _collected, ...rest } = state
  return {
    ok: true,
    state: { ...rest, convoys: result.convoys, player: result.player },
  }
}

/** Hires the captain in this tavern for the ship waiting here. */
export const hireConvoyCaptainHere = (state: GameState): ConvoyOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = hireConvoyCaptain(
    state.convoys,
    state.player,
    portId,
    state.day,
    levelOf(state.career),
  )
  if (!result.ok) return result
  return { ok: true, state: { ...state, convoys: result.convoys, player: result.player } }
}

/** Sends new orders to a convoy's captain; letters reach him wherever he is. */
export const setConvoyRouteFor = (
  state: GameState,
  id: string,
  route: ConvoyRoute | undefined,
): GameState => ({ ...state, convoys: setConvoyRoute(state.convoys, id, route) })

/** Whether the fleet can carry supplies to the island: once there is a village with a quay. */
export const canSupplyIsland = (state: GameState): boolean => state.island?.village !== undefined

/** Sets a convoy's captain to carrying supplies from this port to the island. */
export const setConvoySupplyFor = (state: GameState, id: string, port: PortId): GameState =>
  canSupplyIsland(state)
    ? { ...state, convoys: setConvoySupply(state.convoys, id, port) }
    : state

/** Sends a convoy's captain an order: to a port, to pay off his men, or to sell up. */
export const setConvoyOrderFor = (state: GameState, id: string, order: ConvoyOrder): GameState => ({
  ...state,
  convoys: setConvoyOrder(state.convoys, id, order),
})

export type SettleOutcome =
  | { ok: true; state: GameState; cargo: number; ship: number }
  | { ok: false; error: ConvoyError | 'at-sea' }

/**
 * Settles a convoy ship lying in this port, the player standing by: her cargo
 * goes to the market, then she is sold to the yard or her crew paid off.
 */
export const settleConvoyShipHere = (
  state: GameState,
  id: string,
  kind: 'sell' | 'dismiss',
): SettleOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = settleConvoyHere(state, id, portId, kind, state.day)
  if (!result.ok) return result
  return {
    ok: true,
    state: {
      ...state,
      convoys: result.convoys,
      player: result.player,
      market: result.market,
      estate: result.estate,
    },
    cargo: result.cargo,
    ship: result.ship,
  }
}

/** Mounts cannons on a convoy ship lying in this port, at the yard's price. */
export const armConvoyHere = (state: GameState, id: string, quantity: number): ConvoyOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const result = armConvoy(state.convoys, state.player, id, portId, quantity, cannonPriceFor(state))
  if (!result.ok) return result
  return { ok: true, state: { ...state, convoys: result.convoys, player: result.player } }
}
