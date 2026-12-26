import type { NpcId, NpcKind } from './fleet.ts'

/** A pirate sees a sail this many nautical miles off and may give chase. */
export const PIRATE_SIGHT = 60

/** Chance a pirate who sees the player at dusk decides to give chase. */
export const SPOT_CHANCE = 0.6

/** A chaser this close at dusk has caught up: she comes alongside and the meeting begins. */
export const CATCH_RANGE = 10

/** Days a pirate keeps up a chase before giving up and going home to her station. */
export const CHASE_DAYS = 4

/** A chaser who falls this far behind loses sight of her prey and gives up. */
export const LOST_SIGHT = 80

/** No pirate attacks a new captain before this day: time to learn the trade first. */
export const NEWCOMER_QUIET_DAYS = 30

/** Days the seas stay quiet after any meeting with a pirate. */
export const QUIET_DAYS = 6

/** What a ship sails with: guns run out and men aboard, and the gold she carries. */
export type ShipArms = { cannons: number; crew: number; purse: { min: number; max: number } }

/**
 * Every ship on the map, armed as she would be: pirates with fewer guns than
 * their hulls could carry, merchants with a few for show, warships full.
 */
export const SHIP_ARMS = {
  anna: { cannons: 4, crew: 20, purse: { min: 300, max: 600 } },
  stella: { cannons: 2, crew: 18, purse: { min: 250, max: 500 } },
  fortuna: { cannons: 6, crew: 30, purse: { min: 400, max: 800 } },
  pelican: { cannons: 4, crew: 20, purse: { min: 300, max: 600 } },
  'santa-cruz': { cannons: 8, crew: 40, purse: { min: 500, max: 1000 } },
  'san-giorgio': { cannons: 6, crew: 30, purse: { min: 400, max: 800 } },
  'witte-valk': { cannons: 4, crew: 20, purse: { min: 300, max: 650 } },
  mayflower: { cannons: 6, crew: 24, purse: { min: 300, max: 600 } },
  'san-lucar': { cannons: 12, crew: 60, purse: { min: 700, max: 1400 } },
  leone: { cannons: 6, crew: 30, purse: { min: 400, max: 800 } },
  'bonne-esperance': { cannons: 6, crew: 30, purse: { min: 350, max: 750 } },
  adler: { cannons: 4, crew: 25, purse: { min: 350, max: 700 } },
  nordstjernen: { cannons: 2, crew: 10, purse: { min: 150, max: 350 } },
  bereket: { cannons: 6, crew: 40, purse: { min: 400, max: 800 } },
  'sao-jorge': { cannons: 4, crew: 20, purse: { min: 500, max: 900 } },
  'boa-viagem': { cannons: 2, crew: 16, purse: { min: 200, max: 450 } },
  'madre-de-deus': { cannons: 10, crew: 60, purse: { min: 900, max: 1800 } },
  rosario: { cannons: 6, crew: 35, purse: { min: 500, max: 1000 } },
  'santa-clara': { cannons: 2, crew: 18, purse: { min: 300, max: 600 } },
  'san-pedro': { cannons: 10, crew: 40, purse: { min: 700, max: 1300 } },
  conceicao: { cannons: 2, crew: 18, purse: { min: 300, max: 600 } },
  'san-felipe': { cannons: 20, crew: 120, purse: { min: 1500, max: 3000 } },
  'santo-tomas': { cannons: 20, crew: 120, purse: { min: 1500, max: 3000 } },
  'buen-jesus': { cannons: 20, crew: 120, purse: { min: 1500, max: 3000 } },
  rahimi: { cannons: 10, crew: 45, purse: { min: 700, max: 1400 } },
  fath: { cannons: 2, crew: 16, purse: { min: 300, max: 650 } },
  salama: { cannons: 2, crew: 16, purse: { min: 300, max: 650 } },
  santiago: { cannons: 4, crew: 20, purse: { min: 400, max: 800 } },
  'santo-antonio': { cannons: 22, crew: 140, purse: { min: 1500, max: 3000 } },
  'sao-simao': { cannons: 22, crew: 140, purse: { min: 1500, max: 3000 } },
  'sale-rover': { cannons: 6, crew: 40, purse: { min: 300, max: 700 } },
  'algiers-corsair': { cannons: 8, crew: 50, purse: { min: 400, max: 900 } },
  dunkirker: { cannons: 14, crew: 70, purse: { min: 700, max: 1500 } },
  'sea-hawk': { cannons: 10, crew: 60, purse: { min: 500, max: 1100 } },
  'maltese-corsair': { cannons: 10, crew: 120, purse: { min: 600, max: 1300 } },
  'malice-scourge': { cannons: 14, crew: 80, purse: { min: 800, max: 1600 } },
  roebuck: { cannons: 8, crew: 50, purse: { min: 500, max: 1100 } },
  'la-sirene': { cannons: 10, crew: 60, purse: { min: 600, max: 1200 } },
  dragon: { cannons: 16, crew: 90, purse: { min: 900, max: 1800 } },
  kunjali: { cannons: 12, crew: 90, purse: { min: 700, max: 1400 } },
  'malabar-hawk': { cannons: 4, crew: 50, purse: { min: 400, max: 800 } },
  armada: { cannons: 24, crew: 150, purse: { min: 800, max: 1600 } },
  'genoa-galley': { cannons: 20, crew: 180, purse: { min: 700, max: 1400 } },
  'ottoman-squadron': { cannons: 22, crew: 140, purse: { min: 800, max: 1600 } },
  'royal-navy': { cannons: 26, crew: 160, purse: { min: 800, max: 1600 } },
  'dutch-squadron': { cannons: 20, crew: 120, purse: { min: 700, max: 1400 } },
  'venetian-galley': { cannons: 20, crew: 180, purse: { min: 700, max: 1400 } },
  'portuguese-squadron': { cannons: 24, crew: 150, purse: { min: 800, max: 1600 } },
  'indies-guard': { cannons: 26, crew: 160, purse: { min: 900, max: 1800 } },
  'flota-capitana': { cannons: 30, crew: 200, purse: { min: 1200, max: 2400 } },
  'goa-armada': { cannons: 28, crew: 180, purse: { min: 1000, max: 2000 } },
  'jin-he': { cannons: 6, crew: 40, purse: { min: 600, max: 1200 } },
  'shun-feng': { cannons: 6, crew: 40, purse: { min: 600, max: 1200 } },
  'suetsugu-maru': { cannons: 10, crew: 50, purse: { min: 800, max: 1500 } },
  kedah: { cannons: 6, crew: 40, purse: { min: 500, max: 1000 } },
  graca: { cannons: 24, crew: 150, purse: { min: 2000, max: 3500 } },
  'espiritu-santo': { cannons: 30, crew: 200, purse: { min: 2000, max: 4000 } },
  'san-geronimo': { cannons: 30, crew: 200, purse: { min: 2000, max: 4000 } },
  wokou: { cannons: 8, crew: 90, purse: { min: 700, max: 1400 } },
  'moro-raider': { cannons: 6, crew: 80, purse: { min: 400, max: 900 } },
  'manila-squadron': { cannons: 28, crew: 180, purse: { min: 1000, max: 2000 } },
  'widows-lot': { cannons: 16, crew: 85, purse: { min: 900, max: 1800 } },
  'wet-nail': { cannons: 8, crew: 50, purse: { min: 400, max: 900 } },
  'kings-flagship': { cannons: 30, crew: 190, purse: { min: 1500, max: 3000 } },
  'kings-second': { cannons: 24, crew: 150, purse: { min: 1000, max: 2000 } },
  'kings-third': { cannons: 16, crew: 90, purse: { min: 700, max: 1400 } },
} as const satisfies Record<NpcId, ShipArms>

export const PIRATE_IDS = [
  'sale-rover',
  'algiers-corsair',
  'dunkirker',
  'sea-hawk',
  'maltese-corsair',
  'malice-scourge',
  'roebuck',
  'la-sirene',
  'dragon',
  'kunjali',
  'malabar-hawk',
  'wokou',
  'moro-raider',
] as const

export type PirateId = (typeof PIRATE_IDS)[number]

/** Days the navies hunt a captain who has attacked a merchant or a warship. */
export const WANTED_DAYS = 30

/** A captured ship's purse is worth this many times her listed one: the captain's chest, the crew's pay. */
export const CAPTURE_GOLD_FACTOR = 1.5

/** Rations found in a captured pirate's or warship's store room, for each of her men. */
export const PRIZE_RATIONS_PER_MAN = { min: 10, max: 25 } as const

/** Her men to each chest of medicine she carries, at most. */
export const PRIZE_MEN_PER_CHEST = 15

/** Share of a sunk merchant's cargo fished out of the water: a few barrels and bales. */
export const SUNK_CARGO_SHARE = 0.1

/** Rounds a battle lasts at most, before the other ship gives up and sheers off. */
export const BATTLE_ROUNDS = { min: 8, max: 11 } as const

/** How far apart the ships lie: out of easy reach, within musket shot, or hull to hull. */
export const RANGES = ['far', 'near', 'alongside'] as const

export type Range = (typeof RANGES)[number]

/** Hull points one cannon knocks off with round shot within musket shot. */
export const VOLLEY_DAMAGE_PER_CANNON = 4

/** A volley kills one sailor for this many points of damage. */
export const DAMAGE_PER_SAILOR_KILLED = 10

/** Round shot carries less far than it hits close: by range. */
export const RANGE_FACTOR = { far: 0.5, near: 1, alongside: 1.25 } as const satisfies Record<
  Range,
  number
>

/** Chain shot: a quarter of the hull damage, but each gun tears this share of the rigging. */
export const CHAIN_HULL_SHARE = 0.25
export const CHAIN_RIGGING_PER_CANNON = 0.03
/** No ship loses more than this share of her rigging to one volley. */
export const CHAIN_RIGGING_CAP = 0.4
/** A ship never sails slower than this share of her speed, however torn her rigging. */
export const RIGGING_FLOOR = 0.3

/** Grapeshot sweeps the deck: sailors killed per cannon, by range (none from afar). */
export const GRAPE_PER_CANNON = { far: 0, near: 0.6, alongside: 1 } as const satisfies Record<
  Range,
  number
>

/** A ship under way, closing or opening the range, is harder to hit. */
export const MOVING_TARGET = 0.75

/** Boarders who catch the enemy at the guns fight this much better. */
export const BOARDING_SURPRISE = 1.25

/** Share of the boarders lost when a boarding is beaten off. */
export const REPELLED_LOSS = 0.25

/** A ship that pulls away from boarders slips them this often, scaled by her share of the speed. */
export const SLIP_BOARDERS = 0.6

/** Escaping from afar: the base chance, each mile a day of speed over the enemy, and the bounds. */
export const ESCAPE_BASE = 0.45
export const ESCAPE_PER_MILE = 0.006
/** The enemy closing as you run makes it harder. */
export const ESCAPE_CHASED = 0.15
export const ESCAPE_BOUNDS = { min: 0.1, max: 0.9 } as const

/** Aiming on the roll: a volley fired at the worst moment hits this hard, at the best this hard. */
export const AIM_FACTOR = { worst: 0.7, best: 1.3 } as const

/** The lookout reads the other ship's next move right this often; otherwise he guesses wrong. */
export const LOOKOUT_ACCURACY = 0.7

/** Patching up instead of fighting: share of the hull mended, share of the rigging spliced. */
export const REPAIR_HULL_SHARE = 0.08
export const REPAIR_RIGGING = 0.15
/** Spare timber and canvas run out: this many patch-ups a battle. */
export const REPAIR_LIMIT = 2

/** A pirate whose hull or crew has fallen below this share of what she started with runs for it. */
export const PIRATE_BREAK = 0.3

/** What each kind of ship orders at each range: weights, renormalised over the orders allowed. */
export type OrderWeights = Partial<
  Record<'round' | 'chain' | 'grape' | 'close' | 'open' | 'board' | 'flee' | 'repair', number>
>

export const FOE_ORDERS = {
  pirate: {
    far: { close: 0.75, round: 0.25 },
    near: { close: 0.55, grape: 0.25, round: 0.2 },
    alongside: { board: 0.7, grape: 0.3 },
  },
  trader: {
    far: { flee: 0.7, round: 0.3 },
    near: { open: 0.55, chain: 0.25, round: 0.2 },
    alongside: { open: 0.5, grape: 0.25, board: 0.1, round: 0.15 },
  },
  navy: {
    far: { close: 0.5, round: 0.5 },
    near: { round: 0.5, close: 0.25, chain: 0.15, grape: 0.1 },
    alongside: { board: 0.45, grape: 0.3, round: 0.25 },
  },
} as const satisfies Record<NpcKind, Record<Range, OrderWeights>>

/** A beaten pirate or a merchant tries to get away. */
export const BREAKING_ORDERS = {
  far: { flee: 0.8, round: 0.2 },
  near: { open: 0.7, round: 0.3 },
  alongside: { open: 0.7, grape: 0.3 },
} as const satisfies Record<Range, OrderWeights>

/** Fleeing: the base chance, how much each knot of speed (in nm/day) adds, and the bounds. */
export const FLEE_BASE = 0.5
export const FLEE_PER_MILE = 0.005
export const FLEE_NAVIGATOR = 0.15
export const FLEE_BOUNDS = { min: 0.1, max: 0.9 } as const

/** Tribute the pirates ask: this share of the player's gold and cargo, never less than the floor. */
export const TRIBUTE_SHARE = 0.25
export const TRIBUTE_FLOOR = 50
/** Pirates never ask more than this, however rich the ship: about what a corsair's purse holds. */
export const TRIBUTE_CAP = 1000

/** Taken when beaten: this share of each good in the hold, and of the gold. */
export const DEFEAT_CARGO_SHARE = 0.5
export const DEFEAT_GOLD_SHARE = 1 / 3

/** Gold fished from a sunk ship's wreckage, as a share of her purse. */
export const SUNK_LOOT_SHARE = 0.35

/** A squadron sent to detain a captain in bad standing hears of her this many miles off. */
export const ARREST_SIGHT = 120

/** Chance a squadron with the captain in reach sets off after her that day. */
export const ARREST_SPOT_CHANCE = 0.8

/** Days a squadron keeps after the captain before going back to its station. */
export const ARREST_CHASE_DAYS = 8

/** Days a squadron leaves the captain alone after she pays its fine. */
export const ARREST_FINE_DAYS = 30

/** A warship hears of a pirate this many miles off (lookouts, fishermen, signals) and goes after her. */
export const NAVY_SIGHT = 200

/** Chance a warship with a pirate in sight sets off after her that day. */
export const NAVY_SPOT_CHANCE = 0.8

/** Days a warship keeps after a pirate before going back to her station. */
export const NAVY_CHASE_DAYS = 8

/** A warship this close to her pirate at dusk brings her to battle: her long guns reach far. */
export const NAVY_CATCH_RANGE = 25
