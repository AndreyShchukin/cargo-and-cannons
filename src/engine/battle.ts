import { NO_DECK_PERKS, type DeckPerks } from '../data/deckBattle.ts'
import {
  AIM_FACTOR,
  ARREST_CHASE_DAYS,
  ARREST_SIGHT,
  ARREST_SPOT_CHANCE,
  BATTLE_ROUNDS,
  BOARDING_SURPRISE,
  BREAKING_ORDERS,
  CAPTURE_GOLD_FACTOR,
  CATCH_RANGE,
  CHAIN_HULL_SHARE,
  CHAIN_RIGGING_CAP,
  CHAIN_RIGGING_PER_CANNON,
  CHASE_DAYS,
  DAMAGE_PER_SAILOR_KILLED,
  DEFEAT_CARGO_SHARE,
  DEFEAT_GOLD_SHARE,
  ESCAPE_BASE,
  ESCAPE_BOUNDS,
  ESCAPE_CHASED,
  ESCAPE_PER_MILE,
  FLEE_BASE,
  FLEE_BOUNDS,
  FLEE_NAVIGATOR,
  FLEE_PER_MILE,
  FOE_ORDERS,
  GRAPE_PER_CANNON,
  LOOKOUT_ACCURACY,
  LOST_SIGHT,
  MOVING_TARGET,
  PIRATE_BREAK,
  PIRATE_IDS,
  PIRATE_SIGHT,
  PRIZE_MEN_PER_CHEST,
  PRIZE_RATIONS_PER_MAN,
  RANGE_FACTOR,
  RANGES,
  REPAIR_HULL_SHARE,
  REPAIR_LIMIT,
  REPAIR_RIGGING,
  REPELLED_LOSS,
  RIGGING_FLOOR,
  SHIP_ARMS,
  SLIP_BOARDERS,
  SPOT_CHANCE,
  SUNK_CARGO_SHARE,
  SUNK_LOOT_SHARE,
  TRIBUTE_CAP,
  TRIBUTE_FLOOR,
  TRIBUTE_SHARE,
  VOLLEY_DAMAGE_PER_CANNON,
  type OrderWeights,
  type PirateId,
  type Range,
} from '../data/battle.ts'
import {
  MAX_CARGO_KINDS,
  NPCS,
  navyStateOf,
  type Escort,
  type NpcId,
  type NpcKind,
  type NpcSpec,
} from '../data/fleet.ts'
import type { Ally } from '../data/bellNight.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import type { GeoPoint } from '../data/map.ts'
import type { StateId } from '../data/states.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { chargeCapacity, PRIZE_CHARGES_PER_CANNON } from '../data/supplies.ts'
import { helpOf, type Crew } from './crew.ts'
import {
  giveUpChase,
  headFor,
  isGone,
  isInPort,
  rollLoad,
  type Fleet,
  type NpcShip,
} from './fleet.ts'
import { randomInt, type Rng } from './rng.ts'
import type { Prize } from './prizes.ts'
import type { OwnedShip } from './shipyard.ts'
import { chargesOf, chestsToFill, rationCapacity, type Stores } from './supplies.ts'
import { addToLot, freeHoldSpace, removeFromLot, type Cargo, type Player } from './trade.ts'
import { distanceBetween } from './travel.ts'

/** What the captain can order in a round: a volley of one kind of shot, a move, the boarders away, or patching up. */
export const ORDERS = [
  'round',
  'chain',
  'grape',
  'close',
  'open',
  'board',
  'flee',
  'repair',
] as const

export type Order = (typeof ORDERS)[number]

/** The three kinds of shot: round for the hull, chain for the rigging, grape for the men. */
export const SHOTS = ['round', 'chain', 'grape'] as const satisfies readonly Order[]

export type Shot = (typeof SHOTS)[number]

const isShot = (order: Order): order is Shot => (SHOTS as readonly Order[]).includes(order)

const isMove = (order: Order): boolean => order === 'close' || order === 'open' || order === 'flee'

/** What makes sense at this range: no grape from afar, no closing hull to hull, boarding only alongside, running only from afar. */
export const ordersAt = (range: Range): readonly Order[] =>
  ORDERS.filter((order) => {
    if (order === 'grape') return range !== 'far'
    if (order === 'close') return range !== 'alongside'
    if (order === 'board') return range === 'alongside'
    if (order === 'open') return range !== 'far'
    if (order === 'flee') return range === 'far'
    if (order === 'repair') return range !== 'alongside'
    return true
  })

/** One side of a fight: her hull, her guns, the men who work them and how much of her rigging is left. */
export type Side = { hull: number; cannons: number; sailors: number; rigging: number }

/** What happened in one round. */
export type RoundReport = {
  ours: Order
  theirs: Order
  /** The range when the round began and when it ended. */
  from: Range
  to: Range
  /** Hull points each side lost. */
  hullDealt: number
  hullTaken: number
  /** Sailors each side lost. */
  killed: number
  lost: number
  /** Share of the rigging each side lost to chain shot. */
  riggingDealt: number
  riggingTaken: number
  /** Set when a boarding was tried this round: who tried, and whether it carried. */
  /** `melee` when both crews boarded at once; `slipped` when the other ship pulled away in time. */
  /** `sinking` when the boarders' own ship went down under them before they could carry it. */
  boarding?: {
    by: 'us' | 'them'
    carried: boolean
    melee?: boolean
    slipped?: boolean
    sinking?: boolean
  }
  /** Set when someone tried to run for it: who, and whether she got away. */
  escape?: { by: 'us' | 'them'; made: boolean }
  /** Hull points the carpenters mended, when the captain ordered a patch-up. */
  repaired?: number
}

export type BattleEnd = 'sunk' | 'captured' | 'beaten' | 'withdrew' | 'escaped'

export type Battle = {
  /** The ship the player fights. */
  foe: NpcId
  round: number
  maxRounds: number
  range: Range
  enemy: Side
  /** The player's rigging; her hull and crew live on the ship. */
  rigging: number
  log: readonly RoundReport[]
  end?: BattleEnd
  /** What the other captain will order next round, decided as the last one ended. */
  intent?: Order
  /** What the lookout reckons she will do: right most of the time, not always. */
  hint?: Order
  /** Patch-ups made so far this battle. */
  repairs?: number
  /** Set when the battle was fought at the helm: how long it lasted and the men it cost. */
  live?: { seconds: number; lost: number }
}

/**
 * Another ship alongside: a pirate or a warship that has run the player down
 * and waits for her choice, or a ship the player has run down herself.
 */
export type Encounter = {
  foe: NpcId
  /** Set when the player gave chase and attacked; there is no parley then, only the fight. */
  ourAttack?: boolean
  /** Set once the player has chosen to fight, or failed to flee. */
  battle?: Battle
  /** Set when fleeing failed, for the card to say so. */
  fledFailed?: boolean
  /** Set when the battle is over: what was won or lost. */
  spoils?: Spoils
  /** Set when a Spanish warship stops her to search for smuggled goods, not to fight. */
  inspection?: true
  /** Ships sailing with the foe, who join the fight beside her. */
  escorts?: readonly Escort[]
  /** Set when a squadron has come to detain the player for her bad standing with its crown. */
  arrest?: true
  /** Set when that squadron beat her: once the card is read she is taken to gaol. */
  arrested?: true
  /** Set when the battle is over: how each escort came out of it, in order. */
  escortFates?: readonly EscortFate[]
  /** Ships taken in this battle, alone or in a squadron: to tow into port or strip for timber. */
  trophies?: readonly Prize[]
  /** Set when Kruk or the king's squadron is fought in the island's own harbour: its fate hangs on the outcome. */
  harbour?: true
  /** Who comes out to fight beside the captain on the night of the bell. */
  allies?: readonly Ally[]
  /** Set once her carpenters have patched her hull with the trophies' timber. */
  repaired?: true
}

/** How an escort came out of the battle. */
export type EscortFate = 'sunk' | 'captured' | 'fled' | 'afloat'

export const isPirate = (id: NpcId): id is PirateId => (PIRATE_IDS as readonly NpcId[]).includes(id)

export const kindOf = (id: NpcId): NpcKind => NPCS[id].kind

/** Where the player is at dusk, and where she will be at dusk tomorrow if she sails on. */
export type Quarry = {
  at: GeoPoint
  /** Tomorrow's dusk position; undefined when she is safe in port. */
  next?: GeoPoint
  /** False while the seas are quiet: no pirate starts a new chase. */
  canBeSpotted: boolean
  /** True while the navies hunt her for attacking peaceful ships. */
  isWanted: boolean
  /** True while she carries goods bought from smugglers: Spain's guard ships stop her. */
  hasContraband?: boolean
  /** Pirates' chance of spotting her against the usual: a dreaded name keeps them off. */
  dread?: number
  /** Crowns whose squadrons are sent to detain her: she stands in bad odour with them. */
  hostileTo?: readonly StateId[]
  /** The pirates have a harbour from her captain: none of them hunts her any more. */
  isPirateFriend?: boolean
}

export type PursuitOutcome = {
  fleet: Fleet
  /** The hunter who has come alongside, if one has caught up. */
  caught?: NpcId
  /** Set when the one who caught her came to detain her. */
  arrest?: true
}

const isChasingPlayer = (ship: NpcShip): boolean => ship.chase?.target === 'player'

/**
 * Pirates hunt any sail; warships hunt a captain who has turned on peaceful
 * ships, and Spain's guard ships also one carrying smuggled goods.
 */
const huntsPlayer = (ship: NpcShip, quarry: Quarry): boolean => {
  if (isGone(ship) || isInPort(ship)) return false
  const spec: NpcSpec = NPCS[ship.id]
  if (spec.kind === 'pirate') return quarry.canBeSpotted && !quarry.isPirateFriend
  if (spec.kind !== 'navy') return false
  return quarry.isWanted || (quarry.hasContraband === true && spec.inspects === true)
}

/** A warship whose crown wants the player detained, and who is at sea to do it. */
const comesToArrest = (ship: NpcShip, quarry: Quarry): boolean => {
  if (isGone(ship) || isInPort(ship)) return false
  const crown = navyStateOf(ship.id)
  return crown !== undefined && (quarry.hostileTo ?? []).includes(crown)
}

/** Every ship hunting the player turns for home. */
export const callOffChases = (fleet: Fleet, rng: Rng): Fleet =>
  fleet.map((ship) => (isChasingPlayer(ship) ? giveUpChase(ship, rng) : ship))

/** One hunter's choice at dusk: keep after her, give up, or catch sight of her and start. */
const hunterDusk = (ship: NpcShip, quarry: Quarry, rng: Rng): NpcShip => {
  const { next } = quarry
  const miles = distanceBetween(ship.at, quarry.at)
  if (isChasingPlayer(ship) && ship.chase) {
    const days = ship.chase.days + 1
    const { arrest } = ship.chase
    const giveUpAfter = arrest ? ARREST_CHASE_DAYS : CHASE_DAYS
    const lostAt = arrest ? ARREST_SIGHT + LOST_SIGHT : LOST_SIGHT
    // A squadron sent to detain her stops once she is no longer wanted there.
    const called = arrest && !comesToArrest(ship, quarry)
    const isForgiven = quarry.isPirateFriend === true && kindOf(ship.id) === 'pirate'
    if (!next || called || isForgiven || days >= giveUpAfter || miles > lostAt)
      return giveUpChase(ship, rng)
    return headFor({ ...ship, chase: { ...ship.chase, days } }, next)
  }
  if (!ship.chase && next && comesToArrest(ship, quarry) && miles <= ARREST_SIGHT) {
    if (rng() >= ARREST_SPOT_CHANCE) return ship
    return headFor({ ...ship, chase: { target: 'player', days: 0, arrest: true } }, next)
  }
  if (ship.chase || !next || !huntsPlayer(ship, quarry) || miles > PIRATE_SIGHT) return ship
  const spot = kindOf(ship.id) === 'pirate' ? SPOT_CHANCE * (quarry.dread ?? 1) : SPOT_CHANCE
  if (rng() >= spot) return ship
  return headFor({ ...ship, chase: { target: 'player', days: 0 } }, next)
}

/**
 * Dusk at sea for the hunters. One who has closed to within hailing distance
 * brings the player to; the others keep after her, give up, or catch sight
 * of her and set a course for where she will be tomorrow.
 */
export const pursuePlayer = (fleet: Fleet, quarry: Quarry, rng: Rng): PursuitOutcome => {
  const caught = fleet
    .flatMap((ship) =>
      isChasingPlayer(ship) && !(quarry.isPirateFriend && kindOf(ship.id) === 'pirate')
        ? [{ id: ship.id, miles: distanceBetween(ship.at, quarry.at), arrest: ship.chase?.arrest }]
        : [],
    )
    .filter(({ miles }) => miles <= CATCH_RANGE)
    .sort((a, b) => a.miles - b.miles)[0]
  if (caught)
    return {
      fleet: callOffChases(fleet, rng),
      caught: caught.id,
      ...(caught.arrest && { arrest: true as const }),
    }
  return { fleet: fleet.map((ship) => hunterDusk(ship, quarry, rng)) }
}

/** The ships hunting the player now. */
export const huntersOf = (fleet: Fleet): NpcId[] =>
  fleet.flatMap((ship) => (isChasingPlayer(ship) ? [ship.id] : []))

/** Chance of getting away: a faster ship and a navigator help. */
export const fleeChance = (
  foe: NpcId,
  ourSpeed: number,
  crew: Crew,
  prowess: Prowess = NO_PROWESS,
  /** How much faster her captain gets her to sail than the usual. */
  foeSpeedFactor = 1,
): number => {
  const theirSpeed = NPCS[foe].speed * foeSpeedFactor
  const raw = FLEE_BASE + (ourSpeed - theirSpeed) * FLEE_PER_MILE + escapeBonus(crew, prowess)
  return Math.min(FLEE_BOUNDS.max, Math.max(FLEE_BOUNDS.min, raw))
}

/** What the cargo cost the player, the measure the pirates use. */
export const cargoValue = (cargo: Cargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + cargo[goodId].quantity * cargo[goodId].averageCost, 0)

/** The pirates' price for letting the ship pass. */
export const tribute = (player: Player, factor = 1): number =>
  Math.round(
    factor *
      Math.min(
        TRIBUTE_CAP,
        Math.max(
          TRIBUTE_FLOOR,
          Math.round(TRIBUTE_SHARE * (player.gold + cargoValue(player.cargo))),
        ),
      ),
  )

/** Takes a share of every good in the hold. */
export const takeCargo = (cargo: Cargo, share: number): Cargo =>
  Object.fromEntries(
    GOOD_IDS.map((goodId) => {
      const lot = cargo[goodId]
      const taken = Math.min(lot.quantity, Math.ceil(lot.quantity * share))
      return [goodId, taken > 0 ? removeFromLot(lot, taken) : lot]
    }),
  ) as Cargo

/** The tribute paid: gold first, then goods for whatever the purse cannot cover. */
export const payTribute = (player: Player, factor = 1): Player => {
  const due = tribute(player, factor)
  if (player.gold >= due) return { ...player, gold: player.gold - due }
  const value = cargoValue(player.cargo)
  const share = value > 0 ? Math.min(1, (due - player.gold) / value) : 0
  return { ...player, gold: 0, cargo: takeCargo(player.cargo, share) }
}

/** The other ship as she comes into battle: whole hull and sails, all her guns and men. */
const freshSide = (foe: NpcId): Side => ({
  hull: SHIP_TYPES[NPCS[foe].type].hull,
  cannons: SHIP_ARMS[foe].cannons,
  sailors: SHIP_ARMS[foe].crew,
  rigging: 1,
})

export const startBattle = (foe: NpcId, rng: Rng): Battle =>
  withIntent(
    {
      foe,
      round: 0,
      maxRounds: randomInt(rng, BATTLE_ROUNDS.min, BATTLE_ROUNDS.max),
      range: 'near',
      enemy: freshSide(foe),
      rigging: 1,
      log: [],
      repairs: 0,
    },
    rng,
  )

/** A pirate or merchant badly hurt stops fighting for the prize and runs; warships never do. */
const isBreaking = (battle: Battle): boolean => {
  const kind = kindOf(battle.foe)
  if (kind === 'navy') return false
  const start = freshSide(battle.foe)
  return (
    battle.enemy.hull < start.hull * PIRATE_BREAK ||
    battle.enemy.sailors < start.sailors * PIRATE_BREAK
  )
}

/** The other captain's order, by the kind of ship she is and the range. */
export const foeOrder = (battle: Battle, rng: Rng): Order => {
  const weights: OrderWeights = isBreaking(battle)
    ? BREAKING_ORDERS[battle.range]
    : FOE_ORDERS[kindOf(battle.foe)][battle.range]
  const allowed = ordersAt(battle.range).filter((order) => (weights[order] ?? 0) > 0)
  const total = allowed.reduce((sum, order) => sum + (weights[order] ?? 0), 0)
  let roll = rng() * total
  for (const order of allowed) {
    roll -= weights[order] ?? 0
    if (roll < 0) return order
  }
  return allowed[allowed.length - 1] ?? 'round'
}

/**
 * The other captain makes up her mind for the next round, and the lookout
 * tries to read it from her deck: right most of the time, else a wrong guess.
 */
const withIntent = (battle: Battle, rng: Rng): Battle => {
  const intent = foeOrder(battle, rng)
  const others = ordersAt(battle.range).filter((order) => order !== intent && order !== 'repair')
  const hint =
    rng() < LOOKOUT_ACCURACY || others.length === 0
      ? intent
      : (others[Math.floor(rng() * others.length)] ?? intent)
  return { ...battle, intent, hint }
}

/** A volley's strength for a shot fired at the given moment of the roll: 0 the worst, 1 the best. */
export const aimFactor = (aim: number): number =>
  AIM_FACTOR.worst + (AIM_FACTOR.best - AIM_FACTOR.worst) * Math.min(1, Math.max(0, aim))

/** A ship's speed in battle: torn rigging slows her, but never below a floor. */
const battleSpeed = (speed: number, rigging: number): number =>
  speed * Math.max(RIGGING_FLOOR, rigging)

/** What one side's volley does: hull knocked off, men killed and rigging torn. */
type Volley = { hull: number; killed: number; rigging: number }

const NO_VOLLEY: Volley = { hull: 0, killed: 0, rigging: 0 }

const volleyOf = (
  side: Side,
  order: Order,
  range: Range,
  targetMoves: boolean,
  aimed = 1,
): Volley => {
  if (!isShot(order) || side.cannons === 0) return NO_VOLLEY
  const aim = (targetMoves ? MOVING_TARGET : 1) * aimed
  const roundShot = side.cannons * VOLLEY_DAMAGE_PER_CANNON * RANGE_FACTOR[range] * aim
  if (order === 'round') {
    const hull = Math.round(roundShot)
    return { hull, killed: Math.round(hull / DAMAGE_PER_SAILOR_KILLED), rigging: 0 }
  }
  if (order === 'chain')
    return {
      hull: Math.round(roundShot * CHAIN_HULL_SHARE),
      killed: 0,
      rigging: Math.min(
        CHAIN_RIGGING_CAP,
        side.cannons * CHAIN_RIGGING_PER_CANNON * RANGE_FACTOR[range] * aim,
      ),
    }
  return { hull: 0, killed: Math.round(side.cannons * GRAPE_PER_CANNON[range] * aim), rigging: 0 }
}

/** Steps along RANGES: closing moves toward `alongside`, opening toward `far`. */
const RANGE_STEP = { close: 1, open: -1 } as const

const shifted = (range: Range, steps: number): Range => {
  const index = Math.min(RANGES.length - 1, Math.max(0, RANGES.indexOf(range) + steps))
  return RANGES[index] ?? range
}

/** Chance of running clear from afar, by the speeds after the rigging is torn. */
export const escapeChance = (
  runner: number,
  chaser: number,
  isChased: boolean,
  bonus: number,
): number => {
  const raw =
    ESCAPE_BASE + (runner - chaser) * ESCAPE_PER_MILE + bonus - (isChased ? ESCAPE_CHASED : 0)
  return Math.min(ESCAPE_BOUNDS.max, Math.max(ESCAPE_BOUNDS.min, raw))
}

type Movement = { range: Range; escape?: RoundReport['escape'] }

/**
 * Where the ships lie after both have moved. A ship that closes while the
 * other opens wins the race by her share of the speed; one that runs from
 * afar may get clean away.
 */
const moveShips = (
  range: Range,
  ours: Order,
  theirs: Order,
  speeds: { ours: number; theirs: number },
  bonus: number,
  rng: Rng,
): Movement => {
  const step = (order: Order): number =>
    order === 'close'
      ? RANGE_STEP.close
      : order === 'open' || order === 'flee'
        ? RANGE_STEP.open
        : 0
  const runner = ours === 'flee' ? 'us' : theirs === 'flee' ? 'them' : undefined
  if (runner) {
    const runs = runner === 'us' ? speeds.ours : speeds.theirs
    const chases = runner === 'us' ? speeds.theirs : speeds.ours
    const other = runner === 'us' ? theirs : ours
    const helped = other === 'open' || other === 'flee'
    const made =
      helped || rng() < escapeChance(runs, chases, other === 'close', runner === 'us' ? bonus : 0)
    return made
      ? { range, escape: { by: runner, made } }
      : { range: other === 'close' ? shifted(range, 1) : range, escape: { by: runner, made } }
  }
  const a = step(ours)
  const b = step(theirs)
  if (a !== 0 && b !== 0 && a !== b) {
    // One closes, the other pulls away: the faster is likelier to have her way.
    const closer = a > 0 ? speeds.ours : speeds.theirs
    const opener = a > 0 ? speeds.theirs : speeds.ours
    return { range: shifted(range, rng() < closer / (closer + opener) ? 1 : -1) }
  }
  return { range: shifted(range, a + b) }
}

/**
 * Hand-to-hand the bigger crew wins far more often than her head count alone
 * suggests (the strength of each side goes as the square of its men), so a
 * crew twice the size wins about four times in five.
 */
const handToHand = (ours: number, theirs: number): number => {
  const a = ours * ours
  const b = theirs * theirs
  return a + b > 0 ? a / (a + b) : 0
}

/** Boarders carry the ship by numbers, better when they catch the enemy at the guns. */
const boardingCarries = (
  attackers: number,
  defenders: number,
  theirs: Order,
  rng: Rng,
): boolean => {
  const surprised = theirs === 'round' || theirs === 'chain'
  const strength = attackers * attackers * (surprised ? BOARDING_SURPRISE : 1)
  const total = strength + defenders * defenders
  return total > 0 && rng() < strength / total
}

/** Both sides board at once: each man counts the same, so the odds follow the crews. */
const meleeWon = (ours: number, theirs: number, rng: Rng): boolean =>
  ours + theirs > 0 && rng() < handToHand(ours, theirs)

/** What the captain's fighting skills add; the plain values change nothing. */
export type Prowess = {
  /** Multiplies the damage of our volleys. */
  gunnery: number
  /** Multiplies the weight of our boarders. */
  boarding: number
  /** Added to our chances of getting away. */
  escape: number
  /** Multiplies what one patching round mends. */
  repair: number
  /** Patching rounds allowed above the usual. */
  extraRepairs: number
  /** Multiplies the gold and goods taken as spoils. */
  plunder: number
  /** Multiplies the seconds a broadside takes to reload. */
  reload: number
  /** Multiplies what our grapeshot does to their crew. */
  grape: number
  /** Multiplies how fast the helm brings her round. */
  helm: number
  /** Multiplies the men we lose to their shot. */
  losses: number
  /** Multiplies our volleys while we fight more than one ship. */
  outnumbered: number
  /** Multiplies how far our balls stray from the aim: a drilled gun crew lays them closer. */
  spread: number
  /** Health the ship's surgeon gives back to the worst hurt man each round on the decks. */
  heal: number
  /** What the captain brings to a fight on the decks; none when left out. */
  deck?: DeckPerks
}

export const NO_PROWESS: Prowess = {
  reload: 1,
  grape: 1,
  helm: 1,
  losses: 1,
  outnumbered: 1,
  spread: 1,
  heal: 0,
  gunnery: 1,
  boarding: 1,
  escape: 0,
  repair: 1,
  extraRepairs: 0,
  plunder: 1,
  deck: NO_DECK_PERKS,
}

/** Patching rounds a captain may order in one battle. */
export const repairLimit = (prowess: Prowess = NO_PROWESS): number =>
  REPAIR_LIMIT + prowess.extraRepairs

export type RoundInput = {
  battle: Battle
  ship: OwnedShip
  crew: Crew
  order: Order
  /** The player's speed at sea today, in miles a day, before the rigging is torn. */
  speed: number
  /** When on the roll the guns were fired, 0 (worst) to 1 (best); half-way when not aimed. */
  aim?: number
  prowess?: Prowess
  /** Charges of powder and shot aboard; each cannon fired spends one. Unlimited when left out. */
  charges?: number
}

/** The round's outcome for the player's side, and the charges the guns spent. */
export type RoundResult = { battle: Battle; ship: OwnedShip; crew: Crew; chargesUsed: number }

/**
 * One round: both captains give an order. Guns fire first (grape thins the
 * boarders before they cross), then the ships move, then boarders cross, and
 * maybe it is over.
 */
export const fightRound = (
  {
    battle,
    ship,
    crew,
    order,
    speed,
    aim = 0.5,
    prowess = NO_PROWESS,
    charges = Infinity,
  }: RoundInput,
  rng: Rng,
): RoundResult => {
  if (battle.end) return { battle, ship, crew, chargesUsed: 0 }
  const from = battle.range
  const repairs = battle.repairs ?? 0
  const canRepair = order !== 'repair' || repairs < repairLimit(prowess)
  const ours: Order = ordersAt(from).includes(order) && canRepair ? order : 'round'
  const theirs =
    battle.intent && ordersAt(from).includes(battle.intent) ? battle.intent : foeOrder(battle, rng)
  // Only as many guns fire as there are charges for.
  const firing = isShot(ours) ? Math.min(ship.cannons, Math.max(0, charges)) : ship.cannons
  const us: Side = {
    hull: ship.hull,
    cannons: firing,
    sailors: crew.sailors,
    rigging: battle.rigging,
  }
  const dealt = volleyOf(us, ours, from, isMove(theirs), aimFactor(aim) * prowess.gunnery)
  const taken = volleyOf(battle.enemy, theirs, from, isMove(ours))
  let killed = Math.min(battle.enemy.sailors, dealt.killed)
  let lost = Math.min(crew.sailors, taken.killed)
  const torn = Math.max(0, battle.rigging - taken.rigging)
  const ourRigging = ours === 'repair' ? Math.min(1, torn + REPAIR_RIGGING * prowess.repair) : torn
  const theirRigging = Math.max(0, battle.enemy.rigging - dealt.rigging)
  const speeds = {
    ours: battleSpeed(speed, ourRigging),
    theirs: battleSpeed(NPCS[battle.foe].speed, theirRigging),
  }
  const moved = moveShips(from, ours, theirs, speeds, escapeBonus(crew, prowess), rng)
  let range = moved.range
  const ourMen = crew.sailors - lost
  const theirMen = battle.enemy.sailors - killed
  let boarding: RoundReport['boarding']
  let end: BattleEnd | undefined
  if (ours === 'board' && theirs === 'board') {
    // Both crews swarm across at once: hand to hand, the bigger crew is likelier to win.
    const won = meleeWon(ourMen * prowess.boarding, theirMen, rng)
    boarding = { by: won ? 'us' : 'them', carried: true, melee: true }
    end = won ? 'captured' : 'beaten'
  } else if (theirs === 'board' && battle.enemy.hull - dealt.hull <= 0) {
    // Our broadside sends her to the bottom as her men come over the side: there is no ship left to fight for.
    boarding = { by: 'them', carried: false, sinking: true }
  } else if (ours === 'board' || theirs === 'board') {
    const by = ours === 'board' ? 'us' : 'them'
    const defence = by === 'us' ? theirs : ours
    const attackers = by === 'us' ? ourMen * prowess.boarding : theirMen
    const defenders = by === 'us' ? theirMen : ourMen
    const runnerSpeed = by === 'us' ? speeds.theirs : speeds.ours
    const boarderSpeed = by === 'us' ? speeds.ours : speeds.theirs
    const slipped =
      defence === 'open' && rng() < SLIP_BOARDERS * (runnerSpeed / (runnerSpeed + boarderSpeed)) * 2
    if (slipped) {
      boarding = { by, carried: false, slipped: true }
      range = 'near'
    } else {
      const carried = boardingCarries(attackers, defenders, defence, rng)
      boarding = { by, carried }
      if (carried) end = by === 'us' ? 'captured' : 'beaten'
      else if (by === 'us') lost += Math.ceil(ourMen * REPELLED_LOSS)
      else killed += Math.ceil(attackers * REPELLED_LOSS)
    }
    if (!slipped && defence === 'open') range = 'alongside'
  }
  const enemy: Side = {
    ...battle.enemy,
    hull: Math.max(0, battle.enemy.hull - dealt.hull),
    sailors: Math.max(0, battle.enemy.sailors - killed),
    rigging: theirRigging,
  }
  const battered = Math.max(1, ship.hull - taken.hull)
  const maxHull = SHIP_TYPES[ship.type].hull
  const repaired =
    ours === 'repair' && battered > 1
      ? Math.min(maxHull - battered, Math.round(maxHull * REPAIR_HULL_SHARE * prowess.repair))
      : 0
  const hull = battered + repaired
  const sailors = Math.max(0, crew.sailors - lost)
  const round = battle.round + 1
  if (!end && enemy.hull === 0) end = 'sunk'
  if (!end && battered === 1 && taken.hull > 0) end = 'beaten'
  if (!end && moved.escape?.made) end = moved.escape.by === 'us' ? 'escaped' : 'withdrew'
  if (!end && round >= battle.maxRounds) end = 'withdrew'
  const report: RoundReport = {
    ours,
    theirs,
    from,
    to: range,
    hullDealt: dealt.hull,
    hullTaken: taken.hull,
    killed,
    lost,
    riggingDealt: battle.enemy.rigging - theirRigging,
    riggingTaken: battle.rigging - torn,
    ...(boarding && { boarding }),
    ...(moved.escape && { escape: moved.escape }),
    ...(ours === 'repair' && { repaired }),
  }
  const next: Battle = {
    ...battle,
    round,
    range,
    enemy,
    rigging: ourRigging,
    log: [...battle.log, report],
    repairs: repairs + (ours === 'repair' ? 1 : 0),
  }
  const { intent: _spent, hint: _read, ...settled } = next
  return {
    battle: end ? { ...settled, end } : withIntent(next, rng),
    ship: { ...ship, hull },
    crew: { ...crew, sailors },
    chargesUsed: isShot(ours) ? firing : 0,
  }
}

/** A lot of goods taken from a beaten merchant. */
export type Haul = { goodId: GoodId; quantity: number }

/** What the end of a battle does to the player's purse, hold and store room. */
export type Spoils = {
  gold: number
  cargoTaken: boolean
  /** Goods taken from a merchant's hold, or fished out of the water if she sank. */
  goods?: readonly Haul[]
  /** Units of her cargo left behind: the player's hold had no room. */
  leftBehind?: number
  /** Set when the merchant sailed with nothing in her hold. */
  emptyHold?: true
  /** Rations taken from a pirate's or warship's store room. */
  provisions?: number
  /** Chests of medicine taken from her surgeon. */
  medicine?: number
  /** Charges of powder and shot taken from a captured ship's magazine. */
  charges?: number
  /** Of the gold: prize money for the escorts beaten, and the squadron's war chest. */
  escortGold?: number
  chest?: number
}

/**
 * Dearest good, in base price, a merchant carries by chance. A hold full of
 * velvet would make one prize worth more than a galleon.
 */
const DEAREST_CHANCE_CARGO = 200

/** Splits a merchant's cargo into one to three goods, the largest lot first. */
const merchantCargo = (units: number, rng: Rng): Haul[] => {
  if (units <= 0) return []
  const kinds = randomInt(rng, 1, MAX_CARGO_KINDS)
  const pool = GOOD_IDS.filter((goodId) => GOODS[goodId].basePrice <= DEAREST_CHANCE_CARGO)
  const picked = Array.from({ length: kinds }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0])
    .filter((goodId): goodId is GoodId => goodId !== undefined)
  const weights = picked.map(() => 0.5 + rng())
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let left = units
  return picked
    .map((goodId, index) => {
      const quantity =
        index === picked.length - 1 ? left : Math.round((units * (weights[index] ?? 0)) / total)
      left -= quantity
      return { goodId, quantity }
    })
    .filter(({ quantity }) => quantity > 0)
    .sort((a, b) => b.quantity - a.quantity)
}

/** What her hold carries: her one freight when she has one, else a merchant's mixed cargo. */
const holdOf = (units: number, rng: Rng, freight?: GoodId): Haul[] =>
  freight === undefined
    ? merchantCargo(units, rng)
    : units > 0
      ? [{ goodId: freight, quantity: units }]
      : []

/** A captured cruiser's stores: food for her crew, a few chests of medicine, her magazine. */
const cruiserStores = (foe: NpcId, rng: Rng) => {
  const { crew, cannons } = SHIP_ARMS[foe]
  return {
    provisions: crew * randomInt(rng, PRIZE_RATIONS_PER_MAN.min, PRIZE_RATIONS_PER_MAN.max),
    medicine: randomInt(rng, 1, Math.max(1, Math.ceil(crew / PRIZE_MEN_PER_CHEST))),
    charges:
      cannons * randomInt(rng, PRIZE_CHARGES_PER_CANNON.min, PRIZE_CHARGES_PER_CANNON.max),
  }
}

/**
 * Everything the beaten ship had, before the player's hold and store room
 * have their say. Taken whole, she gives up her purse (half again what she
 * is listed to carry), her cargo or her stores; sunk, only a share of the
 * gold and a few bales are fished out. A merchant's `load` is how full she
 * sailed; a save from before it was kept rolls one.
 */
export const battleSpoils = (
  battle: Battle,
  rng: Rng,
  plunder = 1,
  load?: number,
  freight?: GoodId,
): Spoils => {
  const { purse } = SHIP_ARMS[battle.foe]
  const isTrader = kindOf(battle.foe) === 'trader'
  const cargoUnits = () =>
    Math.round(SHIP_TYPES[NPCS[battle.foe].type].hold * (load ?? rollLoad(rng)) * plunder)
  if (battle.end === 'captured') {
    const gold = Math.round(randomInt(rng, purse.min, purse.max) * CAPTURE_GOLD_FACTOR * plunder)
    if (!isTrader) return { gold, cargoTaken: false, ...cruiserStores(battle.foe, rng) }
    const goods = holdOf(cargoUnits(), rng, freight)
    return goods.length > 0 ? { gold, cargoTaken: false, goods } : { gold, cargoTaken: false, emptyHold: true }
  }
  if (battle.end === 'sunk') {
    const gold = Math.round(randomInt(rng, purse.min, purse.max) * SUNK_LOOT_SHARE * plunder)
    if (!isTrader) return { gold, cargoTaken: false }
    const goods = holdOf(Math.round(cargoUnits() * SUNK_CARGO_SHARE), rng, freight)
    return goods.length > 0 ? { gold, cargoTaken: false, goods } : { gold, cargoTaken: false }
  }
  if (battle.end === 'beaten') return { gold: 0, cargoTaken: true }
  return { gold: 0, cargoTaken: false }
}

/** The goods that fit in the free hold, the dearest first, and how many units are left behind. */
const stowGoods = (
  goods: readonly Haul[],
  room: number,
): { goods: Haul[]; leftBehind: number } => {
  let free = Math.max(0, room)
  const dearestFirst = [...goods].sort(
    (a, b) => GOODS[b.goodId].basePrice - GOODS[a.goodId].basePrice,
  )
  const stowed = dearestFirst
    .map(({ goodId, quantity }) => {
      const taken = Math.min(quantity, free)
      free -= taken
      return { goodId, quantity: taken }
    })
    .filter(({ quantity }) => quantity > 0)
  const total = goods.reduce((sum, { quantity }) => sum + quantity, 0)
  const kept = stowed.reduce((sum, { quantity }) => sum + quantity, 0)
  return { goods: stowed, leftBehind: total - kept }
}

/**
 * Only what fits is taken: goods as far as the hold has room, food,
 * medicine and charges as far as the store room does. The card shows these.
 */
export const stowSpoils = (
  spoils: Spoils,
  player: Player,
  stores: Stores,
  ship: OwnedShip,
): Spoils => {
  const { goods: _all, leftBehind: _left, provisions, medicine, charges, ...rest } = spoils
  const hold = spoils.goods ? stowGoods(spoils.goods, freeHoldSpace(player)) : undefined
  const room = {
    provisions: Math.max(0, rationCapacity(ship.type) - stores.provisions),
    medicine: chestsToFill(stores, ship.type),
    charges: Math.max(0, chargeCapacity(ship.type) - chargesOf(stores, ship.cannons)),
  }
  const fitted = (taken: number | undefined, free: number) =>
    taken === undefined ? undefined : Math.min(taken, free)
  const food = fitted(provisions, room.provisions)
  const chests = fitted(medicine, room.medicine)
  const shot = fitted(charges, room.charges)
  return {
    ...rest,
    ...(hold && hold.goods.length > 0 && { goods: hold.goods }),
    ...(hold && hold.leftBehind > 0 && { leftBehind: hold.leftBehind }),
    ...(food !== undefined && { provisions: food }),
    ...(chests !== undefined && { medicine: chests }),
    ...(shot !== undefined && { charges: shot }),
  }
}

/** Units of goods the spoils bring into the hold. */
export const goodsTaken = (spoils: Spoils): number =>
  (spoils.goods ?? []).reduce((sum, { quantity }) => sum + quantity, 0)

/** The purse and hold after the battle: plunder won, or half the cargo and a third of the gold lost. */
export const settleBattle = (player: Player, spoils: Spoils): Player => {
  if (spoils.cargoTaken)
    return {
      ...player,
      gold: Math.floor(player.gold * (1 - DEFEAT_GOLD_SHARE)),
      cargo: takeCargo(player.cargo, DEFEAT_CARGO_SHARE),
    }
  const won = { ...player, gold: player.gold + spoils.gold }
  const { goods } = stowGoods(spoils.goods ?? [], freeHoldSpace(player))
  const cargo = goods.reduce<Cargo>(
    (hold, { goodId, quantity }) => ({ ...hold, [goodId]: addToLot(hold[goodId], quantity, 0) }),
    won.cargo,
  )
  return { ...won, cargo }
}

/** The chance of running clear this round if the enemy does not close, as the card shows it. */
export const escapeOdds = (
  battle: Battle,
  speed: number,
  crew: Crew,
  prowess: Prowess = NO_PROWESS,
): number =>
  escapeChance(
    battleSpeed(speed, battle.rigging),
    battleSpeed(NPCS[battle.foe].speed, battle.enemy.rigging),
    false,
    escapeBonus(crew, prowess),
  )

/** What a navigator and a slippery captain add to the chance of running clear. */
const escapeBonus = (crew: Crew, prowess: Prowess): number =>
  FLEE_NAVIGATOR * helpOf(crew, 'navigator') + prowess.escape
