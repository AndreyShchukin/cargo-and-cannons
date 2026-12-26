import { ENDING_IDS } from '../data/endings.ts'
import { COURSES, type AimGameId } from '../data/aimGames.ts'
import { GLANCES } from '../data/chanceGames.ts'
import { BONES, FLIGHT } from '../data/bikkelen.ts'
import {
  COWRIE_WORTH,
  PACHISI_MEN,
  SOWING_BOARDS,
  SOWING_IDS,
  type SowingId,
} from '../data/raceAndSowing.ts'
import { KARUTA_HAND, PATOLLI_MEN, PATOLLI_WORTH } from '../data/tigersCardsAndBeans.ts'
import { KARUTA_CARDS } from '../engine/games/karuta.ts'
import { HOME, WAITING } from '../engine/games/pachisi.ts'
import { PATOLLI_HOME, PATOLLI_WAITING } from '../engine/games/patolli.ts'
import { RIVALS, TAVERN_GAMES } from '../data/tavernGames.ts'
import { BANKS } from '../data/bank.ts'
import { BENT_NAMES as CAPTAIN_BENT_NAMES } from '../data/convoys.ts'
import { NPCS, SQUADRON_IDS } from '../data/fleet.ts'
import { SKILLS } from '../data/skills.ts'
import { WORKSHOPS } from '../data/workshops.ts'
import { GOOD_IDS, GOODS } from '../data/goods.ts'
import { MARKET_SCALE, PORT_IDS, marketDepth, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { STARTING_FOOD_DAYS } from '../data/supplies.ts'
import { rationCapacity, type Stores } from '../engine/supplies.ts'
import { xpForLevel } from '../engine/career.ts'
import { shipSpeedWith, type Crew } from '../engine/crew.ts'
import { withPlainShipNames, withStrandedShipsInPort } from '../engine/convoys.ts'
import { captainFromTier } from '../engine/fleetCaptains.ts'
import { NIGHT_WAYS } from '../data/bellNight.ts'
import { CROWN_IDS } from '../data/freeCity.ts'
import { BUILDING_IDS, CITY_BUILDING_IDS, FREE_PORT_BUILDING_IDS, TOWN_BUILDING_IDS, VILLAGE_BUILDING_IDS } from '../data/island.ts'
import { BOAT_CHOICES } from '../data/village.ts'
import { FULL_SECRECY } from '../data/secrecy.ts'
import { KRUK_ANSWERS } from '../engine/raiders.ts'
import { JOURNAL_PAGE_IDS, QUARTER_PLACE_IDS } from '../data/oldQuarter.ts'
import { FALSE_TRAIL_IDS, SALDANA_ANSWERS, TRACES_IN_ALL } from '../data/saldana.ts'
import { TRACE_KINDS } from '../engine/saldana.ts'
import { SECRECY_REASONS } from '../engine/secrecy.ts'
import { RELICS } from '../data/relics.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { STATES } from '../data/states.ts'
import { isPirate } from '../engine/battle.ts'
import { countersFrom, NO_DEEDS, type Deeds } from '../engine/deeds.ts'
import { PARTIES } from '../data/treasure.ts'
import { LOADS, WRECK_SITES } from '../data/galleon.ts'
import { createGame, GAME_STATE_VERSION, type GameState } from './game.ts'

/** Where the game keeps its one save in the browser. */
export const SAVE_KEY = 'cargo-and-cannons/save'
export const BACKUP_KEY = SAVE_KEY + '/previous'

/** The part of the browser's storage the save needs; tests hand in a plain object. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Turns saves written by older versions into the current shape. Each entry
 * lifts a save from its version to the next one; version 13 was the first saved.
 */
const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  /** Version 14 opened the banks: an empty account. */
  13: (old) => ({ ...old, bank: { deposit: 0 } }),
  /** Version 15 added eight ports and three goods: fill them in from a fresh world. */
  14: (old) => withNewPortsAndGoods(old),
  /** Version 16 put more ships to sea: the new ones join the old fleet where a fresh world has them. */
  15: (old) => withNewShips(old),
  /** Version 17 brought countries' reputation: every country starts neutral. */
  16: (old) => ({ ...old, reputation: {} }),
  /** Version 18 started the captain's career: no experience, no skills yet. */
  17: (old) => ({ ...old, career: { xp: 0, skills: [] } }),
  /** Version 19 gave the ship a store room: a month's food for whoever is aboard. */
  18: (old) => ({ ...old, stores: startingStores(old) }),
  /** Version 20 put wreckage on the map: none drifting yet. */
  19: (old) => ({ ...old, wrecks: [] }),
  /** Version 21 deepened the great markets: their stocks grow to match, so prices stay put. */
  20: (old) => withDeeperMarkets(old),
  /** Version 22 opened the Atlantic (Angra, Ribeira Grande, Elmina) and Arkhangelsk, and brought ivory. */
  21: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 23 put Atlantic merchants, English privateers and a Portuguese squadron to sea. */
  22: (old) => withNewShips(old),
  /** Version 24 opened the New World (Havana, Veracruz, Cartagena, Salvador, Recife) and its four goods. */
  23: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 25 put the Caribbean's merchants, corsairs, the Indies guard and the silver fleet to sea. */
  24: (old) => withNewShips(old),
  /** Version 26 opened the Indian Ocean (Mozambique to Colombo) and its four goods. */
  25: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 26 marked whole goods in the hold. Preserve those marks on the lots. */
  26: ({ contraband, ...old }) => {
    if (!Array.isArray(contraband)) return old
    const player = tableOf(old.player)
    const cargo = { ...tableOf(player.cargo) }
    for (const id of GOOD_IDS) {
      const lot = tableOf(cargo[id])
      if (contraband.includes(id) && typeof lot.quantity === 'number' && lot.quantity > 0)
        cargo[id] = { ...lot, smuggled: lot.quantity }
    }
    return { ...old, player: { ...player, cargo } }
  },
  /** Version 28 put the Indian Ocean's merchants, Malabar corsairs, the armada of Goa and the India carracks to sea. */
  27: (old) => withNewShips(old),
  /** Version 29 opened the Far East (Malacca to Nagasaki, Manila, Acapulco), its silk and porcelain. */
  28: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 30 put the Far East's junks, the Black Ship, the Manila galleons, wokou, Moro raiders and Manila's squadron to sea. */
  29: (old) => withNewShips(old),
  /** Version 31 thinned every market: stocks shrink to match, so prices stay put. */
  30: (old) => withThinnerMarkets(old),
  /** Version 32 stretched the road to level 60: the captain keeps his level, and notes his ports. */
  31: (old) => withLongerCareer(old),
  /** Version 33 gave skills ranks and rows: every point learnt comes back to be spent anew. */
  32: (old) => withSkillsReturned(old),
  /** Version 34 gave hired captains levels and skills: a mate, a skipper and a master become levels 4, 9 and 15. */
  33: (old) => withLevelledFleetCaptains(old),
  /** Version 35 made banks write contracts: money on deposit stays in safekeeping, an open loan becomes a loan contract. */
  34: (old) => withBankContracts(old),
  /** Version 36 let a captain buy several goods in a port: the one good becomes a list of one. */
  35: (old) => withRouteBuys(old),
  /** Version 37 opened five workshops and brought their goods: potash, beer, stockfish, biscuit and sherry. */
  36: (old) => withNewPortsAndGoods(old, { deepened: true, thinned: true }),
  /** Version 38 opened the great workshops of Amsterdam, London and Antwerp: refined sugar, dyed cloth, tapestries. */
  37: (old) => withNewPortsAndGoods(old, { deepened: true, thinned: true }),
  /** Version 39 opened the Mediterranean workshops and brought soda, olive oil, soap, glass, carpets and velvet. */
  38: (old) => withNewPortsAndGoods(old, { deepened: true, thinned: true }),
  /** Version 40 opened the eastern workshops and brought chintz, arrack and lacquered chests. */
  39: (old) => withNewPortsAndGoods(old, { deepened: true, thinned: true }),
}

/** The old curve, 25 levels: 30 * (level - 1) ^ 2.3. */
const oldXpForLevel = (level: number): number =>
  Math.round((30 * Math.max(0, level - 1) ** 2.3) / 10) * 10

/**
 * The same level, and the same share of the way to the next one, on the new
 * curve; the ports already known count as called at, so they teach nothing twice.
 */
const withLongerCareer = (old: Table): Table => {
  const career = tableOf(old.career)
  const xp = typeof career.xp === 'number' ? career.xp : 0
  let level = 1
  while (level < 25 && xp >= oldXpForLevel(level + 1)) level++
  const from = oldXpForLevel(level)
  const share = level < 25 ? (xp - from) / (oldXpForLevel(level + 1) - from) : 0
  const newFrom = xpForLevel(level)
  const location = tableOf(old.location)
  const ports = new Set(Object.keys(tableOf(old.seenMarkets)).filter(isPortId))
  if (typeof location.portId === 'string' && isPortId(location.portId)) ports.add(location.portId)
  return {
    ...old,
    career: {
      ...career,
      xp: Math.round(newFrom + share * (xpForLevel(level + 1) - newFrom)),
      ports: [...ports],
    },
  }
}

/** Skills forgotten, and what they gave the ship and the estate undone. */
const withSkillsReturned = (old: Table): Table => {
  const ship = tableOf(old.ship)
  const type = ship.type
  if (typeof type !== 'string' || !Object.hasOwn(SHIP_TYPES, type)) return old
  const shipType = type as ShipTypeId
  const { perks: _perks, ...estate } = tableOf(old.estate)
  const crew = tableOf(old.crew)
  const isCrew = Number.isFinite(crew.sailors)
  return {
    ...old,
    career: { ...tableOf(old.career), skills: [] },
    estate,
    player: { ...tableOf(old.player), holdCapacity: SHIP_TYPES[shipType].hold },
    ...(isCrew && { shipSpeed: shipSpeedWith(crew as unknown as Crew, shipType) }),
  }
}

/** Hired captains of the three old grades get a level and skills by their grade. */
const withLevelledFleetCaptains = (old: Table): Table => {
  if (!Array.isArray(old.convoys)) return old
  return {
    ...old,
    convoys: old.convoys.map((each) => {
      const convoy = tableOf(each)
      const captain = tableOf(convoy.captain)
      if (typeof captain.name !== 'string' || !Number.isInteger(captain.skill)) return each
      return { ...convoy, captain: captainFromTier(captain.name, Number(captain.skill)) }
    }),
  }
}

const withRouteBuys = (old: Table): Table => {
  if (!Array.isArray(old.convoys)) return old
  return {
    ...old,
    convoys: old.convoys.map((each) => {
      const convoy = tableOf(each)
      const route = tableOf(convoy.route)
      if (!Array.isArray(route.stops)) return each
      const stops = route.stops.map((each) => {
        const { buy, ...stop } = tableOf(each)
        return buy === undefined ? stop : { ...stop, buys: [buy] }
      })
      return { ...convoy, route: { ...route, stops } }
    }),
  }
}

/**
 * The old single deposit stays as money in safekeeping, drawable any day; an
 * open loan becomes a loan contract with the bank in the captain's port, or
 * Lisbon's, at the old 1% a month, due on the same day.
 */
const withBankContracts = (old: Table): Table => {
  const bank = tableOf(old.bank)
  const { loan, ...rest } = bank
  const owed = tableOf(loan).owed
  const dueDay = tableOf(loan).dueDay
  const location = tableOf(old.location)
  const port =
    location.kind === 'port' && known(BANKS, location.portId) ? location.portId : 'lisbon'
  const contracts =
    typeof owed === 'number' && owed > 0 && typeof dueDay === 'number'
      ? [
          {
            id: 1,
            kind: 'loan',
            port,
            principal: Math.round(owed),
            rate: 0.12,
            signed: Math.min(Number(old.day) || 0, dueDay - 90),
            ends: dueDay,
            owed,
          },
        ]
      : []
  return {
    ...old,
    bank: { deposit: 0, ...rest, contracts, nextId: contracts.length + 1, seen: {} },
  }
}

/** Ships a fresh world has and the old save lacks join the old fleet. */
const withNewShips = (old: Table): Table => {
  const fleet = Array.isArray(old.fleet) ? old.fleet : []
  const known = new Set(fleet.map((ship) => tableOf(ship).id))
  const fresh = createGame(1).fleet.filter((ship) => !known.has(ship.id))
  return { ...old, fleet: [...fleet, ...fresh] }
}

/**
 * A port's stocks scaled by `times` its great-market depth (the market scale
 * left out: version 31 applies that on its own), leaving anything odd alone.
 */
const scaleStocks = (port: string, stocks: unknown, times: (depth: number) => number): Table => {
  const factor = times(isPortId(port) ? marketDepth(port) / MARKET_SCALE : 1)
  return Object.fromEntries(
    Object.entries(tableOf(stocks)).map(([good, stock]) => [
      good,
      typeof stock === 'number' ? stock * factor : stock,
    ]),
  )
}

const deepen = (port: string, stocks: unknown): Table => scaleStocks(port, stocks, (d) => d)
const shallow = (port: string, stocks: unknown): Table => scaleStocks(port, stocks, (d) => 1 / d)

/** Every stock in a big market, today's and remembered, times that market's depth. */
const withDeeperMarkets = (old: Table): Table => {
  const market = tableOf(old.market)
  const seen = tableOf(old.seenMarkets)
  return {
    ...old,
    market: Object.fromEntries(
      Object.entries(market).map(([port, stocks]) => [port, deepen(port, stocks)]),
    ),
    seenMarkets: Object.fromEntries(
      Object.entries(seen).map(([port, sighting]) => [
        port,
        { ...tableOf(sighting), stocks: deepen(port, tableOf(sighting).stocks) },
      ]),
    ),
  }
}

/** Stocks as they were before version 31 thinned every market. */
const unthin = (stocks: Table): Table =>
  Object.fromEntries(
    Object.entries(stocks).map(([good, stock]) => [
      good,
      typeof stock === 'number' ? stock / MARKET_SCALE : stock,
    ]),
  )

/** Every stock times the market scale, in the markets and in what the captain saw of them. */
const withThinnerMarkets = (old: Table): Table => {
  const thin = (stocks: unknown): Table =>
    Object.fromEntries(
      Object.entries(tableOf(stocks)).map(([good, stock]) => [
        good,
        typeof stock === 'number' ? stock * MARKET_SCALE : stock,
      ]),
    )
  const market = tableOf(old.market)
  const seen = tableOf(old.seenMarkets)
  return {
    ...old,
    market: Object.fromEntries(
      Object.entries(market).map(([port, stocks]) => [port, thin(stocks)]),
    ),
    seenMarkets: Object.fromEntries(
      Object.entries(seen).map(([port, sighting]) => [
        port,
        { ...tableOf(sighting), stocks: thin(tableOf(sighting).stocks) },
      ]),
    ),
  }
}

const isPortId = (value: string): value is PortId => (PORT_IDS as readonly string[]).includes(value)

/** Food for the save's own crew and ship, as a new captain gets it. */
const startingStores = (old: Table): Stores => {
  const ship = tableOf(old.ship)
  const crew = tableOf(old.crew)
  const type = isShipType(ship.type) ? ship.type : 'hoy'
  const sailors = typeof crew.sailors === 'number' ? crew.sailors : 0
  const mouths = sailors + (crew.navigator ? 1 : 0) + (crew.merchant ? 1 : 0)
  return { provisions: Math.min(rationCapacity(type), mouths * STARTING_FOOD_DAYS) }
}

const isShipType = (value: unknown): value is ShipTypeId =>
  typeof value === 'string' && Object.hasOwn(SHIP_TYPES, value)

type Table = Record<string, unknown>

const tableOf = (value: unknown): Table => (isRecord(value) ? value : {})

/** Every key of `fresh`, with the old value kept wherever there was one. */
const fillIn = (fresh: Table, old: unknown): Table => ({ ...fresh, ...tableOf(old) })

/** Each entry of `old` merged over `fresh`, plus entries `fresh` has that `old` lacks. */
const fillEach = (fresh: Table, old: unknown): Table => {
  const before = tableOf(old)
  const keys = new Set([...Object.keys(fresh), ...Object.keys(before)])
  return Object.fromEntries([...keys].map((key) => [key, fillIn(tableOf(fresh[key]), before[key])]))
}

/**
 * New ports and goods filled in from a fresh world, everything old kept. Before
 * version 21 the great markets were shallow, so fresh stocks are made so too.
 */
const withNewPortsAndGoods = (old: Table, { deepened = false, thinned = false } = {}): Table => {
  const fresh = createGame(1) as unknown as Table
  const freshMarket = Object.fromEntries(
    Object.entries(tableOf(fresh.market)).map(([port, stocks]) => [
      port,
      // A fresh world is already thinned; saves before version 31 are thinned again there.
      thinned ? tableOf(stocks) : unthin(deepened ? tableOf(stocks) : shallow(port, stocks)),
    ]),
  )
  const freshCargo = tableOf(tableOf(fresh.player).cargo)
  const player = tableOf(old.player)
  const estate = tableOf(old.estate)
  const warehouses = tableOf(estate.warehouses)
  const seen = tableOf(old.seenMarkets)
  return {
    ...old,
    market: fillEach(freshMarket, old.market),
    yards: fillIn(tableOf(fresh.yards), old.yards),
    ...(old.towns === undefined ? {} : { towns: fillIn(tableOf(fresh.towns), old.towns) }),
    player: { ...player, cargo: fillIn(freshCargo, player.cargo) },
    estate: {
      ...estate,
      warehouses: Object.fromEntries(
        Object.entries(warehouses).map(([port, cargo]) => [port, fillIn(freshCargo, cargo)]),
      ),
    },
    seenMarkets: Object.fromEntries(
      Object.entries(seen).map(([port, sighting]) => {
        const { stocks } = tableOf(sighting)
        return [port, { ...tableOf(sighting), stocks: fillIn(tableOf(freshMarket[port]), stocks) }]
      }),
    ),
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const upgrade = (saved: Record<string, unknown>): Record<string, unknown> | undefined => {
  let state = saved
  while (state.version !== GAME_STATE_VERSION) {
    const version = state.version
    if (typeof version !== 'number') return undefined
    const lift = MIGRATIONS[version]
    if (!lift) return undefined
    state = { ...lift(state), version: version + 1 }
  }
  return state
}

const known = (table: object, id: unknown): boolean =>
  typeof id === 'string' && Object.hasOwn(table, id)

const isPoint = (at: unknown): boolean =>
  isRecord(at) && Number.isFinite(at.lat) && Number.isFinite(at.lon)

const isLocation = (location: unknown): boolean =>
  isRecord(location) &&
  (location.kind === 'port'
    ? typeof location.portId === 'string' && isPortId(location.portId)
    : location.kind === 'sea' && isPoint(location.at))

const isCourse = (course: unknown): boolean =>
  isRecord(course) &&
  Number.isFinite(course.sailed) &&
  isRecord(course.path) &&
  Number.isFinite(course.path.distance) &&
  Array.isArray(course.path.points) &&
  course.path.points.length > 0 &&
  course.path.points.every(isPoint)

/** A ship that carries supplies to the island has a port to load in and a way to go. */
const isSupplyRun = (supply: unknown): boolean =>
  supply === undefined ||
  (isRecord(supply) &&
    typeof supply.port === 'string' &&
    isPortId(supply.port) &&
    (supply.leg === 'port' || supply.leg === 'island'))

const isShip = (ship: unknown): boolean =>
  isRecord(ship) &&
  isShipType(ship.type) &&
  Number.isFinite(ship.hull) &&
  Number.isInteger(ship.cannons)

const isLot = (lot: unknown): boolean =>
  isRecord(lot) &&
  typeof lot.quantity === 'number' &&
  Number.isInteger(lot.quantity) &&
  lot.quantity >= 0 &&
  Number.isFinite(lot.averageCost) &&
  (lot.smuggled === undefined ||
    (typeof lot.smuggled === 'number' &&
      Number.isInteger(lot.smuggled) &&
      lot.smuggled >= 0 &&
      lot.smuggled <= lot.quantity))

const isCargo = (cargo: unknown): boolean =>
  isRecord(cargo) && GOOD_IDS.every((good) => isLot(cargo[good]))

const isStocks = (stocks: unknown): boolean =>
  isRecord(stocks) && GOOD_IDS.every((good) => Number.isFinite(stocks[good]))

const isBank = (bank: unknown): boolean =>
  isRecord(bank) &&
  Number.isFinite(bank.deposit) &&
  (bank.home === undefined || Number.isFinite(bank.home)) &&
  (bank.depositPort === undefined || known(BANKS, bank.depositPort)) &&
  (bank.depositShares === undefined ||
    (isRecord(bank.depositShares) &&
      Object.entries(bank.depositShares).every(
        ([port, share]) =>
          known(BANKS, port) && typeof share === 'number' && Number.isFinite(share) && share > 0,
      ))) &&
  Array.isArray(bank.contracts) &&
  bank.contracts.every(isContract) &&
  Number.isInteger(bank.nextId) &&
  isRecord(bank.seen) &&
  Object.entries(bank.seen).every(([port, day]) => known(BANKS, port) && Number.isInteger(day)) &&
  (bank.lateUntil === undefined || Number.isInteger(bank.lateUntil))

const isContract = (contract: unknown): boolean =>
  isRecord(contract) &&
  Number.isInteger(contract.id) &&
  (contract.kind === 'deposit' || (contract.kind === 'loan' && Number.isFinite(contract.owed))) &&
  known(BANKS, contract.port) &&
  Number.isFinite(contract.principal) &&
  Number.isFinite(contract.rate) &&
  Number.isInteger(contract.signed) &&
  Number.isInteger(contract.ends)

const isTreasureMap = (map: unknown): boolean =>
  isRecord(map) && Number.isInteger(map.seed) && isPoint(map.cross) && isPoint(map.offing)

const isDig = (dig: unknown): boolean =>
  isRecord(dig) &&
  known(PARTIES, dig.party) &&
  Number.isInteger(dig.days) &&
  Number.isFinite(dig.gold) &&
  Array.isArray(dig.goods) &&
  dig.goods.every(
    (lot) => isRecord(lot) && known(GOODS, lot.goodId) && Number.isInteger(lot.quantity),
  ) &&
  (dig.relic === undefined || known(RELICS, dig.relic))

const isKraken = (kraken: unknown): boolean =>
  isRecord(kraken) &&
  Number.isInteger(kraken.seed) &&
  isPoint(kraken.lair) &&
  (kraken.stage === 'omen' ||
    kraken.stage === 'fight' ||
    (kraken.stage === 'over' &&
      isRecord(kraken.result) &&
      ['slain', 'beaten', 'escaped'].includes(String(kraken.result.end)) &&
      [
        kraken.result.gold,
        kraken.result.drowned,
        kraken.result.pulledOut,
        kraken.result.cargoLost,
      ].every(Number.isFinite)))

const isLoads = (loads: unknown): boolean =>
  Array.isArray(loads) &&
  loads.every(
    (id) => typeof id === 'string' && /^[a-z]+-\d+$/.test(id) && known(LOADS, id.split('-')[0]),
  )

const isGalleon = (galleon: unknown): boolean =>
  isRecord(galleon) &&
  Number.isInteger(galleon.seed) &&
  known(WRECK_SITES, galleon.site) &&
  Number.isInteger(galleon.dives) &&
  Number.isFinite(galleon.chain) &&
  isLoads(galleon.raised) &&
  (galleon.parted === undefined ||
    (isRecord(galleon.parted) &&
      isLoads(galleon.parted.lost) &&
      Number.isInteger(galleon.parted.drowned)))

const isWhale = (whale: unknown): boolean =>
  isRecord(whale) &&
  Number.isInteger(whale.seed) &&
  (whale.stage === 'sighted' ||
    whale.stage === 'ashore' ||
    (whale.stage === 'over' &&
      [whale.pounds, whale.lost, whale.drowned].every(Number.isInteger)))

const isDutchman = (dutchman: unknown): boolean =>
  isRecord(dutchman) &&
  Number.isInteger(dutchman.seed) &&
  (PORT_IDS as readonly unknown[]).includes(dutchman.port) &&
  (dutchman.stage === 'sighted' ||
    dutchman.stage === 'aboard' ||
    (dutchman.stage === 'over' &&
      Number.isFinite(dutchman.share) &&
      ['left', 'chilled', 'faded'].includes(String(dutchman.end))) ||
    (dutchman.stage === 'carrying' &&
      Number.isFinite(dutchman.share) &&
      Number.isInteger(dutchman.days) &&
      (dutchman.whisper === undefined ||
        ['now', 'sealed', 'bill', 'dust'].includes(String(dutchman.whisper)))))

const isWonders = (wonders: unknown): boolean =>
  isRecord(wonders) &&
  Number.isInteger(wonders.seaDays) &&
  (wonders.map === undefined || isTreasureMap(wonders.map)) &&
  (wonders.kraken === undefined || isKraken(wonders.kraken)) &&
  (wonders.galleon === undefined || isGalleon(wonders.galleon)) &&
  (wonders.whale === undefined || isWhale(wonders.whale)) &&
  (wonders.dutchman === undefined || isDutchman(wonders.dutchman)) &&
  (wonders.dig === undefined || (wonders.map !== undefined && isDig(wonders.dig)))

const isBarBook = (bar: unknown): boolean =>
  isRecord(bar) &&
  Array.isArray(bar.taken) &&
  bar.taken.every((id) => typeof id === 'string') &&
  Array.isArray(bar.tips) &&
  bar.tips.every(
    (tip) =>
      isRecord(tip) &&
      typeof tip.portId === 'string' &&
      isPortId(tip.portId) &&
      known(GOODS, tip.goodId) &&
      Number.isInteger(tip.from) &&
      Number.isInteger(tip.until),
  ) &&
  (bar.wager === undefined ||
    (isRecord(bar.wager) &&
      typeof bar.wager.portId === 'string' &&
      isPortId(bar.wager.portId) &&
      Number.isInteger(bar.wager.by) &&
      Number.isFinite(bar.wager.stake) &&
      Number.isFinite(bar.wager.win)))

const isStorm = (storm: unknown): boolean =>
  isRecord(storm) &&
  (storm.stage === 'sighted' || storm.stage === 'helm') &&
  Number.isInteger(storm.seed) &&
  isRecord(storm.event) &&
  storm.event.kind === 'storm' &&
  Number.isFinite(storm.event.hullLost) &&
  (storm.event.sailorsLost === undefined || Number.isInteger(storm.event.sailorsLost)) &&
  (storm.event.washedOverboard === undefined ||
    (isRecord(storm.event.washedOverboard) &&
      known(GOODS, storm.event.washedOverboard.goodId) &&
      Number.isFinite(storm.event.washedOverboard.quantity)))

/** Check the structures used by the log book, map and first day after loading. */
const looksLikeGame = (state: Table): state is GameState => {
  const { captain, player, career, estate, market, yards, voyage, convoys } = state
  if (!isRecord(market) || !isRecord(yards)) return false
  for (const id of PORT_IDS) {
    const yard = yards[id]
    if (
      !isStocks(market[id]) ||
      !isRecord(yard) ||
      !Number.isFinite(yard.restockDay) ||
      !Array.isArray(yard.stock) ||
      !yard.stock.every(isShipType)
    )
      return false
  }
  return (
    Number.isInteger(state.day) &&
    Number.isFinite(state.rngState) &&
    isRecord(captain) &&
    typeof captain.name === 'string' &&
    typeof captain.shipName === 'string' &&
    isShip(state.ship) &&
    Number.isFinite(state.shipSpeed) &&
    isLocation(state.location) &&
    (voyage === undefined ||
      (isRecord(voyage) && isLocation(voyage.destination) && isCourse(voyage.course))) &&
    isRecord(state.crew) &&
    Number.isInteger(state.crew.sailors) &&
    isRecord(state.stores) &&
    Number.isFinite(state.stores.provisions) &&
    isRecord(career) &&
    Number.isFinite(career.xp) &&
    Array.isArray(career.skills) &&
    career.skills.every((skill) => known(SKILLS, skill)) &&
    (career.ports === undefined ||
      (Array.isArray(career.ports) &&
        career.ports.every((port) => typeof port === 'string' && isPortId(port)))) &&
    (career.krakens === undefined || Number.isInteger(career.krakens)) &&
    (career.bonusPoints === undefined || Number.isInteger(career.bonusPoints)) &&
    (career.relics === undefined ||
      (Array.isArray(career.relics) && career.relics.every((relic) => known(RELICS, relic)))) &&
    (state.spareRelics === undefined ||
      (Array.isArray(state.spareRelics) &&
        state.spareRelics.every((relic) => known(RELICS, relic)))) &&
    (state.wonders === undefined || isWonders(state.wonders)) &&
    (state.bar === undefined || isBarBook(state.bar)) &&
    (state.storm === undefined || isStorm(state.storm)) &&
    (state.ambergris === undefined || Number.isInteger(state.ambergris)) &&
    isBank(state.bank) &&
    isRecord(state.reputation) &&
    isRecord(player) &&
    Number.isFinite(player.gold) &&
    Number.isFinite(player.holdCapacity) &&
    isCargo(player.cargo) &&
    isRecord(estate) &&
    Array.isArray(estate.workshops) &&
    estate.workshops.every((id) => known(WORKSHOPS, id)) &&
    isRecord(estate.warehouses) &&
    Object.entries(estate.warehouses).every(([id, cargo]) => isPortId(id) && isCargo(cargo)) &&
    isRecord(state.seenMarkets) &&
    Object.entries(state.seenMarkets).every(
      ([id, sighting]) =>
        isPortId(id) &&
        isRecord(sighting) &&
        Number.isInteger(sighting.day) &&
        isStocks(sighting.stocks),
    ) &&
    typeof state.explored === 'string' &&
    atob(state.explored).length > 0 &&
    Array.isArray(state.seaBattles) &&
    Array.isArray(state.wrecks) &&
    Array.isArray(state.fleet) &&
    state.fleet.every(
      (npc) =>
        isRecord(npc) &&
        known(NPCS, npc.id) &&
        isPoint(npc.at) &&
        (npc.course === undefined || isCourse(npc.course)) &&
        (npc.captain === undefined ||
          (isRecord(npc.captain) &&
            Number.isFinite(npc.captain.xp) &&
            Number.isInteger(npc.captain.generation) &&
            Array.isArray(npc.captain.skills) &&
            npc.captain.skills.every((skill) => known(SKILLS, skill)))),
    ) &&
    (convoys === undefined ||
      (Array.isArray(convoys) &&
        convoys.every(
          (convoy) =>
            isRecord(convoy) &&
            isShip(convoy.ship) &&
            typeof convoy.name === 'string' &&
            isPoint(convoy.at) &&
            isRecord(convoy.cargo) &&
            Object.values(convoy.cargo).every(isLot) &&
            (convoy.course === undefined || isCourse(convoy.course)) &&
            isSupplyRun(convoy.supply) &&
            (convoy.captain === undefined ||
              (isRecord(convoy.captain) &&
                typeof convoy.captain.name === 'string' &&
                Number.isFinite(convoy.captain.xp) &&
                known(CAPTAIN_BENT_NAMES, convoy.captain.bent) &&
                Array.isArray(convoy.captain.skills) &&
                convoy.captain.skills.every((skill) => known(SKILLS, skill)))),
        )))
  )
}

/**
 * A battle saved mid-fight before ranges and rigging came in: it carries on at
 * musket shot with whole sails and a fresh log, since old rounds cannot be told.
 */
const withRangedBattle = (state: Record<string, unknown>): Record<string, unknown> => {
  const encounter = state.encounter
  if (!isRecord(encounter) || !isRecord(encounter.battle) || 'range' in encounter.battle)
    return state
  const { aimed: _aimed, ...battle } = encounter.battle
  const enemy = isRecord(battle.enemy) ? battle.enemy : {}
  const { aimed: _enemyAimed, ...side } = enemy
  return {
    ...state,
    encounter: {
      ...encounter,
      battle: { ...battle, range: 'near', rigging: 1, enemy: { ...side, rigging: 1 }, log: [] },
    },
  }
}

const isGameList = (ids: unknown): boolean =>
  Array.isArray(ids) && ids.every((id) => known(TAVERN_GAMES, id))

const isSide = (side: unknown): boolean => side === 'us' || side === 'them'

const isPlace = (place: unknown): boolean =>
  isRecord(place) && Number.isFinite(place.x) && Number.isFinite(place.z)

const isListOf = (list: unknown, isSound: (item: unknown) => boolean, length?: number): boolean =>
  Array.isArray(list) && (length === undefined || list.length === length) && list.every(isSound)

const isDisc = (disc: unknown): boolean => isPlace(disc) && isRecord(disc) && isSide(disc.side)

const isDiscBoard = (board: Record<string, unknown>, gates: number): boolean =>
  isListOf(board.discs, isDisc) &&
  isListOf(board.gates, (owner) => owner === null || isSide(owner), gates)

const isAimTable = (table: Record<string, unknown>, id: AimGameId): boolean => {
  const { last, sent } = table
  const gates = COURSES[id].arches.length
  return (
    Number.isInteger(sent) &&
    isDiscBoard(table, gates) &&
    (last === undefined ||
      (isRecord(last) &&
        isSide(last.side) &&
        isDiscBoard(last, gates) &&
        isRecord(last.shot) &&
        Number.isFinite(last.shot.aim) &&
        Number.isFinite(last.shot.power)))
  )
}

const isBikkelenTable = ({ tosses, points, bones, aloft, last }: Record<string, unknown>) =>
  Number.isInteger(tosses) &&
  isRecord(points) &&
  Number.isFinite(points.us) &&
  Number.isFinite(points.them) &&
  isListOf(bones, isPlace, BONES) &&
  (aloft === undefined || known(FLIGHT, aloft)) &&
  (last === undefined ||
    (isRecord(last) &&
      isSide(last.side) &&
      isListOf(last.bones, isPlace, BONES) &&
      isListOf(last.taken, Number.isInteger) &&
      isListOf(last.times, Number.isFinite)))

const isScore = (score: unknown): boolean =>
  isRecord(score) && Number.isFinite(score.us) && Number.isFinite(score.them)

const isGlance = (glance: unknown): boolean => GLANCES.some((each) => each === glance)

const isFingers = (shown: unknown): boolean =>
  isRecord(shown) && Number.isInteger(shown.fingers) && Number.isInteger(shown.call)

const isMorraTable = (table: Record<string, unknown>): boolean =>
  isScore(table.points) &&
  isListOf(table.habit, isGlance, 3) &&
  isGlance(table.glance) &&
  Number.isInteger(table.fingers) &&
  isListOf(
    table.rounds,
    (round) =>
      isRecord(round) && isFingers(round.us) && isFingers(round.them) && isGlance(round.glance),
  )

const isDie = (die: unknown): boolean => [1, 2, 3, 4, 5, 6].some((each) => each === die)

const isLastMove = (last: unknown): boolean =>
  last === undefined || (isRecord(last) && isSide(last.side) && isRecord(last.move))

const isZaraTable = ({
  turns,
  points,
  pot,
  rethrows,
  called,
  dice,
  last,
}: Record<string, unknown>): boolean =>
  Number.isInteger(turns) &&
  isScore(points) &&
  Number.isInteger(pot) &&
  Number.isInteger(rethrows) &&
  (called === undefined || (Number.isInteger(called) && dice !== undefined)) &&
  (dice === undefined || isListOf(dice, isDie, 3)) &&
  isLastMove(last)

const isSevensTable = (table: Record<string, unknown>): boolean =>
  Number.isInteger(table.turns) &&
  Number.isInteger(table.throws) &&
  isScore(table.counters) &&
  isListOf(table.rooms, Number.isInteger, 13) &&
  typeof table.isOpen === 'boolean' &&
  (table.dice === undefined ? !table.isOpen : isListOf(table.dice, isDie, 2)) &&
  isLastMove(table.last)

const isMenOnPoints = (points: unknown): boolean => isListOf(points, Number.isInteger, 24)

const isTrictracTable = (table: Record<string, unknown>): boolean =>
  isMenOnPoints(table.points) &&
  isScore(table.bar) &&
  isScore(table.off) &&
  isListOf(table.left, isDie) &&
  (table.dice === undefined || isListOf(table.dice, isDie, 2)) &&
  Number.isInteger(table.doublings) &&
  (table.doubler === undefined || isSide(table.doubler)) &&
  (table.yielded === undefined || isSide(table.yielded)) &&
  typeof table.isAsked === 'boolean' &&
  isLastMove(table.last)

const isMillTable = (table: Record<string, unknown>): boolean =>
  typeof table.board === 'string' &&
  /^[ut.]{24}$/.test(table.board) &&
  isScore(table.hands) &&
  typeof table.isTaking === 'boolean' &&
  Number.isInteger(table.quiet)

const isTablutTable = (table: Record<string, unknown>): boolean =>
  typeof table.board === 'string' &&
  /^[kda.]{81}$/.test(table.board) &&
  isSide(table.king) &&
  Number.isInteger(table.quiet)

const isSowingTable = (table: Record<string, unknown>, id: SowingId): boolean => {
  const pits = 2 * SOWING_BOARDS[id].pits
  return (
    isListOf(table.pits, (seeds) => Number.isInteger(seeds) && Number(seeds) >= 0, pits) &&
    isScore(table.stores) &&
    Number.isInteger(table.quiet) &&
    typeof table.isOver === 'boolean' &&
    (table.last === undefined ||
      (isRecord(table.last) &&
        isSide(table.last.side) &&
        Number.isInteger(table.last.from) &&
        Number.isInteger(table.last.seeds)))
  )
}

const isManOnWay = (step: unknown): boolean =>
  Number.isInteger(step) && Number(step) >= WAITING && Number(step) <= HOME

const isPachisiTable = ({ men, mouths, isThrown, last }: Record<string, unknown>): boolean =>
  isRecord(men) &&
  isListOf(men.us, isManOnWay, PACHISI_MEN) &&
  isListOf(men.them, isManOnWay, PACHISI_MEN) &&
  (mouths === undefined ? isThrown === false : COWRIE_WORTH[Number(mouths)] !== undefined) &&
  typeof isThrown === 'boolean' &&
  isLastMove(last)

const isRimauTable = (table: Record<string, unknown>): boolean =>
  typeof table.board === 'string' &&
  /^[tm.]{37}$/.test(table.board) &&
  table.board.split('t').length === 3 &&
  isSide(table.tigers) &&
  Number.isInteger(table.hand) &&
  typeof table.isTaking === 'boolean' &&
  Number.isInteger(table.hungry)

const isCard = (card: unknown): boolean =>
  Number.isInteger(card) && Number(card) >= 0 && Number(card) < KARUTA_CARDS

const isCardHand = (cards: unknown): boolean =>
  isListOf(cards, isCard) && Array.isArray(cards) && cards.length <= KARUTA_HAND

const isTrick = (trick: unknown): boolean =>
  trick === undefined ||
  (isRecord(trick) &&
    isSide(trick.lead) &&
    isSide(trick.winner) &&
    isRecord(trick.cards) &&
    isCard(trick.cards.us) &&
    isCard(trick.cards.them))

const isKarutaTable = (table: Record<string, unknown>): boolean => {
  const { hands, last } = table
  return (
    isRecord(hands) &&
    isCardHand(hands.us) &&
    isCardHand(hands.them) &&
    isCard(table.trump) &&
    (table.bids === undefined || isScore(table.bids)) &&
    isScore(table.tricks) &&
    isScore(table.score) &&
    Number.isInteger(table.deals) &&
    isSide(table.first) &&
    (table.lead === undefined || isCard(table.lead)) &&
    isListOf(table.played, isCard) &&
    isLastMove(last) &&
    (!isRecord(last) || isTrick(last.trick))
  )
}

const isPatolliMan = (step: unknown): boolean =>
  Number.isInteger(step) && Number(step) >= PATOLLI_WAITING && Number(step) <= PATOLLI_HOME

const isPatolliTable = (table: Record<string, unknown>): boolean => {
  const { men, marks, isThrown, last } = table
  return (
    isRecord(men) &&
    isListOf(men.us, isPatolliMan, PATOLLI_MEN) &&
    isListOf(men.them, isPatolliMan, PATOLLI_MEN) &&
    isScore(table.purse) &&
    Number.isInteger(table.offering) &&
    (marks === undefined ? isThrown === false : PATOLLI_WORTH[Number(marks)] !== undefined) &&
    typeof isThrown === 'boolean' &&
    isLastMove(last) &&
    (!isRecord(last) || Array.isArray(last.events))
  )
}

const isGameTable = (gameId: unknown, table: unknown): boolean => {
  if (!isRecord(table) || !isSide(table.turn)) return false
  if (gameId === 'shoveGroat' || gameId === 'trouMadame') return isAimTable(table, gameId)
  if (gameId === 'bikkelen') return isBikkelenTable(table)
  if (gameId === 'morra') return isMorraTable(table)
  if (gameId === 'zara') return isZaraTable(table)
  if (gameId === 'sevens') return isSevensTable(table)
  if (gameId === 'mill') return isMillTable(table)
  if (gameId === 'tablut') return isTablutTable(table)
  if (gameId === 'trictrac') return isTrictracTable(table)
  if (gameId === 'pachisi') return isPachisiTable(table)
  if (gameId === 'rimau') return isRimauTable(table)
  if (gameId === 'karuta') return isKarutaTable(table)
  if (gameId === 'patolli') return isPatolliTable(table)
  const sowing = SOWING_IDS.find((id) => id === gameId)
  if (sowing) return isSowingTable(table, sowing)
  return (
    typeof table.board === 'string' &&
    /^[ut.]{25}$/.test(table.board) &&
    Number.isInteger(table.quiet)
  )
}

const isMatch = (match: unknown): boolean =>
  isRecord(match) &&
  known(TAVERN_GAMES, match.gameId) &&
  typeof match.portId === 'string' &&
  isPortId(match.portId) &&
  Number.isFinite(match.stake) &&
  Number.isFinite(match.rngState) &&
  isRecord(match.rival) &&
  typeof match.rival.name === 'string' &&
  typeof match.rival.home === 'string' &&
  isPortId(match.rival.home) &&
  known(RIVALS, match.rival.skill) &&
  isGameTable(match.gameId, match.table)

const isOptionalDay = (day: unknown): boolean => day === undefined || Number.isInteger(day)

const isSite = (site: unknown): boolean =>
  isRecord(site) &&
  isRecord(site.given) &&
  Object.entries(site.given).every(
    ([goodId, units]) => known(GOODS, goodId) && Number.isFinite(units),
  ) &&
  isOptionalDay(site.daysLeft) &&
  isOptionalDay(site.builtOn)

const isSecrecyChange = (entry: unknown): boolean =>
  isRecord(entry) &&
  Number.isInteger(entry.day) &&
  Number.isInteger(entry.change) &&
  SECRECY_REASONS.some((reason) => reason === entry.reason) &&
  (entry.portId === undefined || PORT_IDS.some((portId) => portId === entry.portId))

const isMerchant = (merchant: unknown): boolean =>
  isRecord(merchant) &&
  Number.isInteger(merchant.cameOn) &&
  Number.isInteger(merchant.units) &&
  GOOD_IDS.some((goodId) => goodId === merchant.goodId)

const isSecrecy = (secrecy: unknown): boolean => {
  if (!isRecord(secrecy)) return false
  const { level, log, lamp, merchant } = secrecy
  return (
    typeof level === 'number' &&
    Number.isInteger(level) &&
    level >= 0 &&
    level <= FULL_SECRECY &&
    Array.isArray(log) &&
    log.every(isSecrecyChange) &&
    (lamp === undefined ||
      (isRecord(lamp) &&
        (lamp.state === 'lit' || lamp.state === 'dark') &&
        Number.isInteger(lamp.since))) &&
    (merchant === undefined || isMerchant(merchant)) &&
    (secrecy.otherMerchant === undefined || isMerchant(secrecy.otherMerchant)) &&
    isOptionalDay(secrecy.merchantOn) &&
    isOptionalDay(secrecy.sightedOn) &&
    isOptionalDay(secrecy.crowdOn) &&
    isOptionalDay(secrecy.rumourOn) &&
    (secrecy.isOver === undefined || secrecy.isOver === true)
  )
}

const isRaiders = (raiders: unknown): boolean => {
  if (!isRecord(raiders)) return false
  const { answer, lastRaid, pieter, plunder } = raiders
  return (
    Number.isInteger(raiders.calmUntil) &&
    isOptionalDay(raiders.cameOn) &&
    isOptionalDay(raiders.raidOn) &&
    isOptionalDay(raiders.heldOn) &&
    isOptionalDay(raiders.xebecBackOn) &&
    isOptionalDay(raiders.tributes) &&
    (answer === undefined ||
      (isRecord(answer) &&
        Number.isInteger(answer.day) &&
        KRUK_ANSWERS.some((choice) => choice === answer.choice))) &&
    (lastRaid === undefined ||
      (isRecord(lastRaid) &&
        Number.isInteger(lastRaid.day) &&
        Number.isInteger(lastRaid.grain) &&
        Number.isInteger(lastRaid.goods))) &&
    (pieter === undefined ||
      (isRecord(pieter) &&
        Number.isInteger(pieter.day) &&
        (pieter.state === 'repaid' || pieter.state === 'left'))) &&
    (plunder === undefined || isMerchant(plunder))
  )
}

const isTrace = (trace: unknown): boolean =>
  isRecord(trace) &&
  Number.isInteger(trace.day) &&
  TRACE_KINDS.some((kind) => kind === trace.kind) &&
  PORT_IDS.some((portId) => portId === trace.portId)

const isFalseTrail = (id: unknown): boolean => FALSE_TRAIL_IDS.some((trail) => trail === id)

const isSaldana = (saldana: unknown): boolean => {
  if (!isRecord(saldana)) return false
  const { traces, clue, away, spent, deal } = saldana
  return (
    Array.isArray(traces) &&
    traces.length <= TRACES_IN_ALL &&
    traces.every(isTrace) &&
    Number.isInteger(saldana.since) &&
    Number.isInteger(saldana.lettersRead) &&
    isOptionalDay(saldana.spyOn) &&
    Array.isArray(spent) &&
    spent.every(isFalseTrail) &&
    (clue === undefined || isTrace(clue)) &&
    (away === undefined ||
      (isRecord(away) &&
        Number.isInteger(away.until) &&
        (away.to === 'course' || isFalseTrail(away.to)))) &&
    (deal === undefined ||
      (isRecord(deal) &&
        Number.isInteger(deal.day) &&
        SALDANA_ANSWERS.some((answer) => answer === deal.answer)))
  )
}

const isDayBook = (book: unknown, ids: readonly string[]): boolean =>
  isRecord(book) &&
  Object.entries(book).every(([id, day]) => ids.includes(id) && Number.isInteger(day))

const isOldQuarter = (quarter: unknown): boolean => {
  if (!isRecord(quarter)) return false
  const { sites, finds, pages, read } = quarter
  return (
    isRecord(sites) &&
    QUARTER_PLACE_IDS.every((place) => isSite(sites[place])) &&
    isDayBook(finds, QUARTER_PLACE_IDS) &&
    isDayBook(pages, QUARTER_PLACE_IDS) &&
    isDayBook(read, JOURNAL_PAGE_IDS)
  )
}

const isBellNight = (night: unknown): boolean =>
  isRecord(night) &&
  Number.isInteger(night.struckOn) &&
  Array.isArray(night.squadron) &&
  night.squadron.length > 0 &&
  night.squadron.every((ship) => SQUADRON_IDS.some((id) => id === ship))

const isNightHeld = (held: unknown): boolean =>
  isRecord(held) && Number.isInteger(held.day) && NIGHT_WAYS.some((way) => way === held.way)

const isEnding = (ending: unknown): boolean => {
  if (!isRecord(ending)) return false
  const { dealer } = ending
  return (
    Number.isInteger(ending.day) &&
    ENDING_IDS.some((id) => id === ending.kind) &&
    isOptionalDay(ending.purse) &&
    isOptionalDay(ending.shipOn) &&
    (dealer === undefined ||
      (isRecord(dealer) && Number.isInteger(dealer.since) && Number.isInteger(dealer.spent)))
  )
}

const isFreeCity = (city: unknown): boolean => {
  if (!isRecord(city) || !Number.isInteger(city.foundedOn)) return false
  const { sites, letters, night, lostOn, held, ending } = city
  return (
    (night === undefined || isBellNight(night)) &&
    (lostOn === undefined || (Array.isArray(lostOn) && lostOn.every(Number.isInteger))) &&
    (held === undefined || isNightHeld(held)) &&
    (ending === undefined || isEnding(ending)) &&
    isRecord(sites) &&
    CITY_BUILDING_IDS.every((id) => isSite(sites[id])) &&
    isRecord(letters) &&
    Object.entries(letters).every(
      ([id, letter]) =>
        CROWN_IDS.some((crown) => crown === id) &&
        isRecord(letter) &&
        Number.isInteger(letter.writtenOn) &&
        isOptionalDay(letter.sealedOn),
    )
  )
}

const isFreePort = (port: unknown): boolean => {
  if (!isRecord(port) || !Number.isInteger(port.foundedOn) || !isOptionalDay(port.dues)) return false
  if (port.saldana !== undefined && !isSaldana(port.saldana)) return false
  if (port.quarter !== undefined && !isOldQuarter(port.quarter)) return false
  if (port.city !== undefined && !isFreeCity(port.city)) return false
  const { sites } = port
  return isRecord(sites) && FREE_PORT_BUILDING_IDS.every((id) => isSite(sites[id]))
}

const isTown = (town: unknown): boolean => {
  if (!isRecord(town) || !Number.isInteger(town.foundedOn)) return false
  if (town.secrecy !== undefined && !isSecrecy(town.secrecy)) return false
  if (town.raiders !== undefined && !isRaiders(town.raiders)) return false
  if (town.newcomers !== undefined && !Number.isInteger(town.newcomers)) return false
  if (town.port !== undefined && !isFreePort(town.port)) return false
  const { sites } = town
  return isRecord(sites) && TOWN_BUILDING_IDS.every((id) => isSite(sites[id]))
}

const isVillage = (village: unknown): boolean => {
  if (!isRecord(village)) return false
  const { sites, stalls } = village
  return (
    typeof village.name === 'string' &&
    Number.isInteger(village.foundedOn) &&
    Number.isInteger(village.people) &&
    Number.isFinite(village.catch) &&
    Array.isArray(village.requests) &&
    village.requests.every(Number.isInteger) &&
    Array.isArray(village.met) &&
    isRecord(stalls) &&
    Object.values(stalls).every(Number.isFinite) &&
    isRecord(sites) &&
    VILLAGE_BUILDING_IDS.every((id) => isSite(sites[id])) &&
    (village.town === undefined || isTown(village.town)) &&
    (village.hired === undefined ||
      (isRecord(village.hired) &&
        Number.isInteger(village.hired.day) &&
        Number.isInteger(village.hired.sailors))) &&
    (village.boat === undefined ||
      (isRecord(village.boat) &&
        Number.isInteger(village.boat.day) &&
        BOAT_CHOICES.some((choice) => isRecord(village.boat) && village.boat.choice === choice)))
  )
}

const isIsland = (island: unknown): boolean => {
  if (!isRecord(island)) return false
  const { sites, winter, village } = island
  return (
    Number.isFinite(island.grain) &&
    Number.isInteger(island.hungryDays) &&
    isOptionalDay(island.landedOn) &&
    isOptionalDay(island.visitedOn) &&
    isRecord(sites) &&
    BUILDING_IDS.every((id) => isSite(sites[id])) &&
    (winter === undefined ||
      (isRecord(winter) &&
        Number.isInteger(winter.endedOn) &&
        Number.isInteger(winter.hungryDays))) &&
    (village === undefined || isVillage(village))
  )
}

/** A damaged camp is dropped, not the whole game: its letter comes again in the next port. */
const withSoundIsland = (state: GameState): GameState => {
  if (state.island === undefined || isIsland(state.island)) return state
  // Pirates or a secret gone wrong start anew: the town itself stands.
  if (isRecord(state.island.village?.town)) {
    const { raiders: _gone, ...unmet } = state.island.village.town
    const calm = { ...state.island, village: { ...state.island.village, town: unmet } }
    if (isIsland(calm)) return { ...state, island: calm }
    const { village } = state.island
    const { secrecy: _spilt, newcomers: _untold, raiders: _unmet, ...town } = state.island.village.town
    const kept = { ...state.island, village: { ...village, town } }
    if (isIsland(kept)) return { ...state, island: kept }
  }
  // The first town gone wrong is buried again; the port stands.
  const { village: grown } = state.island
  if (isRecord(grown?.town) && isRecord(grown.town.port)) {
    const { quarter: _buried, ...port } = grown.town.port
    const kept = { ...state.island, village: { ...grown, town: { ...grown.town, port } } }
    if (isIsland(kept)) return { ...state, island: kept }
  }
  // A free city gone wrong is a port again, ready to be proclaimed anew.
  if (isRecord(grown?.town) && isRecord(grown.town.port)) {
    const { city: _fallen, ...port } = grown.town.port
    const kept = { ...state.island, village: { ...grown, town: { ...grown.town, port } } }
    if (isIsland(kept)) return { ...state, island: kept }
  }
  // A port gone wrong leaves the small town.
  if (isRecord(state.island.village?.town)) {
    const { port: _gone, ...town } = state.island.village.town
    const smaller = { ...state.island, village: { ...state.island.village, town } }
    if (isIsland(smaller)) return { ...state, island: smaller }
  }
  // A town gone wrong leaves the village, ready to grow again.
  if (state.island.village) {
    const { town: _gone, ...village } = state.island.village
    const smaller = { ...state.island, village }
    if (isIsland(smaller)) return { ...state, island: smaller }
  }
  // A village gone wrong leaves the camp, ready to be named anew.
  const { village: _lost, ...camp } = state.island
  if (isIsland(camp)) return { ...state, island: camp }
  const { island: _damaged, ...rest } = state
  return rest
}

/**
 * The record of deeds, mended where it is damaged or from another version: a
 * count that makes no sense starts again, an unknown achievement is dropped.
 */
const withSoundDeeds = (state: GameState): GameState => {
  if (state.deeds === undefined) return state
  const saved: unknown = state.deeds
  if (!isRecord(saved)) {
    const { deeds: _damaged, ...rest } = state
    return rest
  }
  const count = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
  const earned = isRecord(saved.earned) ? saved.earned : {}
  const deeds: Deeds = {
    ...NO_DEEDS,
    profit: count(saved.profit),
    bestSale: count(saved.bestSale),
    ...countersFrom((counter) => count(saved[counter])),
    goods: listOf(GOODS, saved.goods),
    ships: listOf(SHIP_TYPES, saved.ships),
    famousPirates: listOf(NPCS, saved.famousPirates).filter(isPirate),
    friends: listOf(STATES, saved.friends),
    earned: Object.fromEntries(
      Object.entries(earned).filter(([id, day]) => known(ACHIEVEMENTS, id) && Number.isInteger(day)),
    ),
    claimed: listOf(ACHIEVEMENTS, saved.claimed),
  }
  return { ...state, deeds }
}

/** The names on a saved list that this version knows, each once. */
const listOf = <K extends string>(table: Record<K, unknown>, list: unknown): K[] =>
  Array.isArray(list)
    ? [...new Set(list.filter((id): id is K => typeof id === 'string' && Object.hasOwn(table, id)))]
    : []

/** A damaged gaming table must not cost the player the whole save: the bad part is cleared away. */
const withSoundGames = (state: GameState): GameState => {
  if (state.games === undefined) return state
  const { games, ...rest } = state
  if (
    !isRecord(games) ||
    !isGameList(games.boards) ||
    !isGameList(games.learned) ||
    !isRecord(games.purses)
  )
    return rest
  if (games.match === undefined || isMatch(games.match)) return state
  const { match: _damaged, ...sound } = games
  return { ...state, games: sound }
}

const decode = (text: string | null): GameState | undefined => {
  if (!text) return undefined
  try {
    const saved: unknown = JSON.parse(text)
    if (!isRecord(saved)) return undefined
    const upgraded = upgrade(saved)
    const state = upgraded && withRangedBattle(upgraded)
    if (!state || !looksLikeGame(state)) return undefined
    const convoys = withStrandedShipsInPort(
      withPlainShipNames(state.convoys, state.captain.shipName),
    )
    return withSoundDeeds(
      withSoundIsland(
        withSoundGames(convoys && convoys !== state.convoys ? { ...state, convoys } : state),
      ),
    )
  } catch {
    return undefined
  }
}

type SaveRead = { game?: GameState; warning?: 'recovered' | 'damaged' | 'unavailable' }

export const readSave = (storage: SaveStorage | undefined): SaveRead => {
  if (!storage) return { warning: 'unavailable' }
  try {
    const text = storage.getItem(SAVE_KEY)
    const game = decode(text)
    if (game) return { game }
    const previous = storage.getItem(BACKUP_KEY)
    const backup = decode(previous)
    if (backup) return { game: backup, warning: 'recovered' }
    return text || previous ? { warning: 'damaged' } : {}
  } catch {
    return { warning: 'unavailable' }
  }
}

export const loadGame = (storage: SaveStorage | undefined): GameState | undefined =>
  readSave(storage).game

/** A failed write leaves the previous primary intact. Only rotate a readable save. */
export const saveGame = (storage: SaveStorage | undefined, state: GameState): boolean => {
  if (!storage) return false
  let previous: string | null
  try {
    previous = storage.getItem(SAVE_KEY)
    const next = JSON.stringify(state)
    if (next === previous) return true
    storage.setItem(SAVE_KEY, next)
  } catch {
    return false
  }
  try {
    if (previous && decode(previous)) storage.setItem(BACKUP_KEY, previous)
  } catch {
    // The primary succeeded even if there was no room for a second snapshot.
  }
  return true
}

export const deleteSave = (storage: SaveStorage | undefined): void => {
  try {
    storage?.removeItem(BACKUP_KEY)
    storage?.removeItem(SAVE_KEY)
  } catch {
    // Nothing to do: the save could not be reached either way.
  }
}

/** In the phone app, the phone's own storage: the system may clear a web view's. */
let ownStorage: { storage: SaveStorage | undefined } | undefined

/** Keeps the saves in `storage` from now on; undefined when the phone's storage would not open. */
export const setOwnStorage = (storage: SaveStorage | undefined): void => {
  ownStorage = { storage }
}

/** The browser's storage, or undefined where there is none (tests, locked-down browsers). */
export const browserStorage = (): SaveStorage | undefined => {
  if (ownStorage) return ownStorage.storage
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
