import { HARBOUR_HELD_SHARE } from '../data/raiders.ts'
import {
  REPAIR_HULL_SHARE,
  REPAIR_RIGGING,
  RIGGING_FLOOR,
  SHIP_ARMS,
  VOLLEY_DAMAGE_PER_CANNON,
} from '../data/battle.ts'
import { NPCS, type Escort, type NpcId, type NpcKind } from '../data/fleet.ts'
import type { Ally, AllyColours } from '../data/bellNight.ts'
import {
  ALLIES_AFLOAT,
  ALLY_ASTERN,
  ALLY_LEAVES_AT,
  ALLY_LEAVING_SECONDS,
  ALLY_SPACING,
  APART_DISTANCE,
  APART_SECONDS,
  BALL_HULL_SHARE,
  BOARD_COOLDOWN,
  BOARD_RANGE,
  BALL_SPEED,
  BALL_SPREAD,
  BATTLE_SECONDS,
  BREAK_SHARE,
  BROADSIDE_ARC,
  CHAIN_HULL,
  CHAIN_RIGGING_PER_BALL,
  ESCORT_SPACING,
  FOE_BOARDS_AT,
  FOE_FIRE_RANGE,
  FOE_TACTICS,
  FORT_ASIDE,
  FORT_ASTERN,
  FORT_GUNS,
  FORT_RADIUS,
  FORT_RANGE,
  FORT_RELOAD_SECONDS,
  GRAPE_KILLS,
  GRAPE_SPREAD,
  HAUL_RATE,
  GUN_RANGE,
  HULL_SOFT,
  HULL_PER_SAILOR,
  MEN_PER_GUN,
  NO_GO,
  PARTING_DISTANCE,
  POINTS_OF_SAIL,
  RANGE_SPREAD,
  RELOAD_SECONDS,
  REPAIR_SECONDS,
  RELOAD_SLOWEST,
  RIGGING_SOFT,
  RIPPLE_SECONDS,
  SAIL_LEVELS,
  SHIP_BEAM,
  SHOT_REACH,
  SHIP_LENGTH,
  SPEED_LAG,
  SPEED_SCALE,
  START_DISTANCE,
  TURN_AT_REST,
  TURN_RATE,
  type ShotKind,
} from '../data/liveBattle.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { NO_PROWESS, repairLimit, type BattleEnd, type Prowess } from './battle.ts'
import { withRng, type Rng, type RngState } from './rng.ts'
import { drillAfter, ourCrewMix, startDeckBattle, type DeckBattle, type Drill } from './deckBattle.ts'

/** How many go across when we board: all hands, or half while the rest keep our own deck. */
export type Party = 'all' | 'half'

/**
 * The battle fought at the helm, in real time. Pure functions only: the
 * scene calls `stepLive` every frame with what the captain's hands are doing,
 * and draws whatever comes back.
 *
 * The sea is flat with x to the east and y to the south (as on the screen);
 * headings are radians clockwise from east.
 */

export type Broadside = 'port' | 'starboard'

export const BROADSIDES = ['port', 'starboard'] as const satisfies readonly Broadside[]

export type Vessel = {
  type: ShipTypeId
  x: number
  y: number
  heading: number
  /** Yards a second through the water. */
  speed: number
  /** Her best speed on the map, miles a day, before the wind and sails. */
  top: number
  /** Index into SAIL_LEVELS. */
  sails: number
  /** Helm from -1 (hard to port) to 1 (hard to starboard). */
  helm: number
  hull: number
  maxHull: number
  sailors: number
  /** The men she had when the fight began: a crew cut down to a third has had enough. */
  mustered: number
  cannons: number
  /** What is left of her sails and rigging, 1 whole; torn rigging slows her. */
  rigging: number
  /** Seconds left until each broadside is loaded again; 0 when ready. */
  reload: Record<Broadside, number>
  length: number
  beam: number
}

export type Ball = {
  x: number
  y: number
  vx: number
  vy: number
  /** Yards left to fly before she drops into the sea. */
  left: number
  /** Yards she had to fly when she left the muzzle, for the scene to tell how far she has come. */
  range: number
  /** Seconds before she leaves the muzzle: the guns of one side go off in a ripple. */
  wait: number
  by: 'us' | 'them'
  shot: ShotKind
  /** Hull points a round ball knocks off; chain and grape do their own share. */
  damage: number
}

/** Something for the scene to draw for a moment: gun smoke, a splash, a hit (with the shot that struck). */
export type Flash = {
  kind: 'smoke' | 'splash' | 'hit'
  x: number
  y: number
  born: number
  shot?: ShotKind
}

/** How a foe ship left the fight before the end. */
export type FoeOut = 'sunk' | 'captured' | 'fled'

/** A ship fighting beside the foe: her own hull, men and guns, the lead's way of fighting. */
export type EscortShip = {
  name: string
  ship: Vessel
  /** Fractions of a sailor owed to the next hit. */
  owed: number
  out?: FoeOut | undefined
  /** Battle seconds when she left the fight, for the scene to let her sink from sight. */
  outAt?: number | undefined
}

/** A ship fighting on our side under her own captain. */
export type AllyShip = {
  name: string
  colours: AllyColours
  ship: Vessel
  owed: number
  /** Battle seconds when she had had enough and drew off; the foe leaves her be from then on. */
  leftAt?: number | undefined
}

/** Our fort on its rock: it cannot move, only fire. */
export type Fort = { x: number; y: number; reload: number }

export type LiveBattle = {
  foe: NpcId
  kind: NpcKind
  /** Set when the player gave chase: a foe sailing off is then a prize lost, not an escape. */
  ourAttack: boolean
  /** Set in our own harbour: unless their lead ship is mauled, the town is theirs. */
  isHarbour?: true
  /** The island's fort fights on our side. */
  fort?: Fort
  time: number
  /** The way the wind blows towards, radians. */
  wind: number
  us: Vessel
  /** The ship that brought the fight on: the pirate, the merchant, the flagship. */
  them: Vessel
  /** Ships sailing in company with her; empty in a fight of one against one. */
  escorts: readonly EscortShip[]
  /** Set once the lead ship is sunk, taken or gone while her escorts fight on. */
  leadOut?: FoeOut | undefined
  leadOutAt?: number | undefined
  /** Ships on our side, those that have left the fight among them; missing when we fight alone. */
  allies?: readonly AllyShip[]
  /** Allies still in the harbour, who come out when one of those leaves. */
  reserves?: readonly Ally[]
  balls: readonly Ball[]
  flashes: readonly Flash[]
  /** The kind of shot our gunners load next. */
  shot: ShotKind
  /** The kind the foe's gunners have loaded, for the scene to show. */
  theirShot: ShotKind
  /** Charges of powder and shot left aboard; each gun fired spends one. */
  chargesLeft: number
  chargesUsed: number
  /** What the captain's fighting skills add: gunnery, boarding, escape, repair. */
  prowess: Prowess
  /** What the foe captain's skills add to his own ship: unset for a captain of no note. */
  theirProwess?: Prowess | undefined
  /**
   * Crews locked hand to hand: the fight for the decks, turn by turn. While
   * it lasts the sea battle waits; the scene plays it through `onDeck`.
   */
  grapple?: DeckBattle | undefined
  /** How many of our men went across, when we boarded. */
  party?: Party | undefined
  /** How the last boarding went, for the scene to tell. */
  lastBoarding?: { by: 'us' | 'them'; carried: boolean; at: number; with?: FoeIndex }
  /** Seconds before anyone tries to board again. */
  boardWait: number
  /** Seconds left of the carpenters' patch-up, if one is under way. */
  repairing?: number | undefined
  /** Patch-ups made this battle. */
  repairs: number
  /** Sailors each side has lost. */
  lost: number
  killed: number
  /** Foes taken prisoner on decks we carried: they sign on with us after the battle. */
  prisoners?: number | undefined
  /** How seasoned our crew is: it may change with each fight for the decks. */
  drill?: Drill | undefined
  /** Fractions of a sailor owed to the next hit, so small hits add up. */
  owed: { us: number; them: number }
  /** Seconds the ships have spent out of gunshot of each other. */
  apartFor: number
  rngState: RngState
  end?: BattleEnd
}

/** What the captain is doing this frame. */
export type Helm = {
  /** -1 hard to port, 1 hard to starboard, 0 steady. */
  rudder: number
  sails?: number
  fire?: Broadside
  /** Change the shot the gunners load. */
  shot?: ShotKind
  /** Throw the grapnels and send the boarders across. */
  board?: boolean
  /** How many go across when we board: all hands unless told otherwise. */
  party?: Party
  /** Set the carpenters to patch the hull and rigging. */
  repair?: boolean
}

export type LiveSetup = {
  foe: NpcId
  ourAttack?: boolean
  /** We stand between them and our town: see `isHarbour` of the battle. */
  isHarbour?: true
  /** The island has a fort, and its guns reach the harbour. */
  hasFort?: boolean
  ship: { type: ShipTypeId; hull: number; cannons: number }
  sailors: number
  /** The player's speed at sea today, miles a day: crew and navigator already counted. */
  speed: number
  charges?: number
  prowess?: Prowess
  /** The foe captain's skills, for his own ship; her escorts' captains are plain men. */
  theirProwess?: Prowess
  /** Ships sailing with the foe, who join the fight beside her. */
  escorts?: readonly Escort[]
  /** Ships that come out to fight beside us, the first of them at once. */
  allies?: readonly Ally[]
  /** Start with the foe lying close abeam, near enough to board: for the trial page. */
  alongside?: boolean
  /** How seasoned our crew is; all green when left out. */
  drill?: Drill
  seed: RngState
}

/** Which foe ship: 0 is the lead, 1 and on her escorts in order. */
export type FoeIndex = number

const TAU = Math.PI * 2
const DEG = Math.PI / 180

/** The angle from `a` to `b`, between -π and π. */
export const turnBetween = (a: number, b: number): number => {
  const d = (((b - a) % TAU) + TAU) % TAU
  return d > Math.PI ? d - TAU : d
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** How long and broad a hull of this type sits on the battle sea. */
const hullSize = (type: ShipTypeId): { length: number; beam: number } => {
  const scale = Math.sqrt(SHIP_TYPES[type].hull / 110)
  return {
    length: SHIP_LENGTH * clamp(scale, 0.75, 1.5),
    beam: SHIP_BEAM * clamp(scale, 0.75, 1.5),
  }
}

export const vessel = (
  type: ShipTypeId,
  at: { x: number; y: number; heading: number },
  hull: number,
  sailors: number,
  cannons: number,
  top: number,
): Vessel => ({
  type,
  ...at,
  speed: top * SPEED_SCALE * 0.6,
  top,
  sails: SAIL_LEVELS.length - 1,
  helm: 0,
  hull,
  maxHull: SHIP_TYPES[type].hull,
  sailors,
  mustered: sailors,
  cannons,
  rigging: 1,
  reload: { port: 0, starboard: 0 },
  ...hullSize(type),
})

/** The rock with the fort, on our side of the water when the foe comes from this bearing. */
const fortBehind = (bearing: number): Fort => ({
  x: -Math.cos(bearing) * FORT_ASTERN - Math.sin(bearing) * FORT_ASIDE,
  y: -Math.sin(bearing) * FORT_ASTERN + Math.cos(bearing) * FORT_ASIDE,
  reload: 0,
})

/** An ally on the battle sea, sails set, her bow where ours points. */
const allyShip = (
  { name, colours, type, crew, cannons, speed }: Ally,
  at: { x: number; y: number; heading: number },
): AllyShip => ({
  name,
  colours,
  ship: vessel(type, at, SHIP_TYPES[type].hull, crew, cannons, speed),
  owed: 0,
})

/** The first allies in line abreast of us, on either side in turn, a little astern. */
const alliesAbreast = (allies: readonly Ally[], heading: number): AllyShip[] =>
  allies.slice(0, ALLIES_AFLOAT).map((ally, i) => {
    const across = (i % 2 === 0 ? 1 : -1) * (1 + Math.floor(i / 2)) * ALLY_SPACING
    return allyShip(ally, {
      x: -Math.sin(heading) * across - Math.cos(heading) * 40,
      y: Math.cos(heading) * across - Math.sin(heading) * 40,
      heading,
    })
  })

/** Both ships on the battle sea: the foe ahead, the wind from somewhere off the beam. */
export const startLive = (setup: LiveSetup): LiveBattle => {
  const [start, rngState] = withRng(setup.seed, (rng) => {
    const wind = rng() * TAU
    // We sail with the wind on the beam, so the helm is free from the first moment.
    const heading = wind + (rng() < 0.5 ? 1 : -1) * (Math.PI / 2)
    const offset = (rng() - 0.5) * 0.8
    return { wind, heading, offset }
  })
  const spec = NPCS[setup.foe]
  const arms = SHIP_ARMS[setup.foe]
  const bearing = start.heading + start.offset
  const abeam = start.heading + Math.PI / 2
  const them = vessel(
    spec.type,
    setup.alongside
      ? { x: Math.cos(abeam) * 60, y: Math.sin(abeam) * 60, heading: start.heading }
      : {
          x: Math.cos(bearing) * START_DISTANCE,
          y: Math.sin(bearing) * START_DISTANCE,
          heading: bearing + Math.PI,
        },
    SHIP_TYPES[spec.type].hull,
    arms.crew,
    arms.cannons,
    spec.speed,
  )
  // Escorts keep station abeam of their leader, one on each side.
  const escorts = (setup.escorts ?? []).map((escort, i): EscortShip => {
    const side = (i % 2 === 0 ? 1 : -1) * (1 + Math.floor(i / 2))
    const across = bearing + Math.PI / 2
    const ship = vessel(
      escort.type,
      {
        x: them.x + Math.cos(across) * ESCORT_SPACING * side + Math.cos(bearing) * 40,
        y: them.y + Math.sin(across) * ESCORT_SPACING * side + Math.sin(bearing) * 40,
        heading: bearing + Math.PI,
      },
      SHIP_TYPES[escort.type].hull,
      escort.crew,
      escort.cannons,
      escort.speed,
    )
    return { name: escort.name, ship: { ...ship, heading: aimOffWind(ship.heading, start.wind) }, owed: 0 }
  })
  return {
    foe: setup.foe,
    kind: spec.kind,
    ourAttack: setup.ourAttack === true,
    ...(setup.isHarbour && { isHarbour: true }),
    ...(setup.hasFort && { fort: fortBehind(bearing) }),
    time: 0,
    wind: start.wind,
    us: vessel(
      setup.ship.type,
      { x: 0, y: 0, heading: start.heading },
      setup.ship.hull,
      setup.sailors,
      setup.ship.cannons,
      setup.speed,
    ),
    them: setup.alongside ? them : { ...them, heading: aimOffWind(them.heading, start.wind) },
    escorts,
    ...(setup.allies &&
      setup.allies.length > 0 && {
        allies: alliesAbreast(setup.allies, start.heading),
        reserves: setup.allies.slice(ALLIES_AFLOAT),
      }),
    balls: [],
    flashes: [],
    shot: 'round',
    theirShot: 'round',
    chargesLeft: setup.charges ?? Infinity,
    chargesUsed: 0,
    prowess: setup.prowess ?? NO_PROWESS,
    ...(setup.theirProwess && { theirProwess: setup.theirProwess }),
    ...(setup.drill && { drill: setup.drill }),
    boardWait: 0,
    repairs: 0,
    lost: 0,
    killed: 0,
    owed: { us: 0, them: 0 },
    apartFor: 0,
    rngState,
  }
}

/** Share of her best speed a ship makes with the wind at this angle off her bow. */
export const pointOfSail = (heading: number, wind: number): number => {
  const offWind = Math.abs(turnBetween(heading, wind + Math.PI)) / DEG
  for (let i = 1; i < POINTS_OF_SAIL.length; i++) {
    const [a, sa] = POINTS_OF_SAIL[i - 1] ?? [0, 0]
    const [b, sb] = POINTS_OF_SAIL[i] ?? [180, 1]
    if (offWind <= b) return sa + ((sb - sa) * (offWind - a)) / (b - a)
  }
  return POINTS_OF_SAIL[POINTS_OF_SAIL.length - 1]?.[1] ?? 1
}

/** The speed the sails would settle at on this heading. */
export const sailingSpeed = (ship: Vessel, wind: number): number =>
  ship.top *
  SPEED_SCALE *
  pointOfSail(ship.heading, wind) *
  (SAIL_LEVELS[ship.sails] ?? 1) *
  Math.max(RIGGING_FLOOR, ship.rigging)

/** Guns along each side: the odd one goes to port. */
export const gunsOn = (cannons: number, side: Broadside): number =>
  side === 'port' ? Math.ceil(cannons / 2) : Math.floor(cannons / 2)

/** Seconds a broadside takes to reload with the men aboard. */
export const reloadTime = (ship: Vessel): number => {
  const needed = Math.max(1, ship.cannons * MEN_PER_GUN)
  return RELOAD_SECONDS / clamp(ship.sailors / needed, 1 / RELOAD_SLOWEST, 1)
}

/** The way a broadside points: square off the side. */
export const beamOf = (ship: Vessel, side: Broadside): number =>
  ship.heading + (side === 'port' ? -Math.PI / 2 : Math.PI / 2)

export const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(b.x - a.x, b.y - a.y)

export const bearingTo = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.atan2(b.y - a.y, b.x - a.x)

/** How far this kind of shot carries. */
export const reachOf = (shot: ShotKind): number => GUN_RANGE * SHOT_REACH[shot]

/** True when the target lies inside this broadside's arc and within reach of the shot. */
export const inArc = (
  ship: Vessel,
  side: Broadside,
  target: { x: number; y: number },
  reach: number = GUN_RANGE,
): boolean =>
  distance(ship, target) <= reach &&
  Math.abs(turnBetween(beamOf(ship, side), bearingTo(ship, target))) <= BROADSIDE_ARC * DEG

/** The heading nearest `wanted` that does not point the ship into the wind. */
const aimOffWind = (wanted: number, wind: number): number => {
  const from = wind + Math.PI
  const off = turnBetween(from, wanted)
  if (Math.abs(off) >= NO_GO * DEG) return wanted
  return from + (off >= 0 ? 1 : -1) * NO_GO * DEG
}

/** The ship has had enough: a pirate or merchant badly hurt; a warship never gives up. */
export const isBroken = (battle: LiveBattle): boolean => {
  if (battle.kind === 'navy') return false
  const { them } = battle
  return them.hull < them.maxHull * BREAK_SHARE || them.sailors < them.mustered * BREAK_SHARE
}

/** Every foe ship, the lead first, afloat or not. */
export const foeShips = (battle: LiveBattle): readonly Vessel[] => [
  battle.them,
  ...battle.escorts.map(({ ship }) => ship),
]

/** Battle seconds when this foe ship left the fight, if she has. */
export const outAtOf = (battle: LiveBattle, index: FoeIndex): number | undefined =>
  index === 0 ? battle.leadOutAt : battle.escorts[index - 1]?.outAt

/** How this foe ship left the fight, if she has. */
export const outOf = (battle: LiveBattle, index: FoeIndex): FoeOut | undefined =>
  index === 0 ? battle.leadOut : battle.escorts[index - 1]?.out

/** The foe ships still fighting, by index. */
export const foesAfloat = (battle: LiveBattle): FoeIndex[] =>
  foeShips(battle)
    .map((_, index) => index)
    .filter((index) => outOf(battle, index) === undefined)

export const foeShip = (battle: LiveBattle, index: FoeIndex): Vessel =>
  index === 0 ? battle.them : (battle.escorts[index - 1]?.ship ?? battle.them)

/** The battle as one foe ship sees it, with her in the place of the lead: for her helm and her guns. */
export const asSeenBy = (battle: LiveBattle, index: FoeIndex): LiveBattle =>
  index === 0 ? battle : { ...battle, them: foeShip(battle, index) }

/** Our allies still in the fight. */
export const alliesFighting = ({ allies = [] }: LiveBattle): AllyShip[] =>
  allies.filter(({ leftAt }) => leftAt === undefined)

/** Whether an ally is still to be seen: fighting, or drawing off just now. */
export const isAllySeen = ({ time }: LiveBattle, { leftAt }: AllyShip): boolean =>
  leftAt === undefined || time - leftAt < ALLY_LEAVING_SECONDS

/** The nearest of these ships to a point, if there are any. */
const nearestOf = (at: Vessel, ships: readonly Vessel[]): Vessel | undefined => {
  let best: Vessel | undefined
  for (const ship of ships) if (!best || distance(at, ship) < distance(at, best)) best = ship
  return best
}

/** The ship on our side this foe fights: ours, unless one of our friends lies nearer. */
export const markOf = (battle: LiveBattle, index: FoeIndex): Vessel =>
  nearestOf(foeShip(battle, index), [battle.us, ...alliesFighting(battle).map(({ ship }) => ship)]) ??
  battle.us

/** The battle as the foe's helmsman sees it, with the ship he fights in the place of ours. */
const asFoughtBy = (battle: LiveBattle, index: FoeIndex): LiveBattle => {
  const seen = asSeenBy(battle, index)
  const us = markOf(battle, index)
  // Only our own decks are ever boarded: against a friend she keeps her distance and her guns.
  return us === battle.us ? seen : { ...seen, us, boardWait: BOARD_COOLDOWN }
}

/** The battle as an ally sees it: a warship against the nearest foe. */
const asAlly = (battle: LiveBattle, { ship }: AllyShip): LiveBattle | undefined => {
  const foe = nearestOf(
    ship,
    foesAfloat(battle).map((index) => foeShip(battle, index)),
  )
  return foe && { ...battle, kind: 'navy', them: ship, us: foe, boardWait: BOARD_COOLDOWN }
}

/** The foe ship still fighting that lies nearest us, if any is. */
export const nearestFoe = (battle: LiveBattle): FoeIndex | undefined => {
  let best: FoeIndex | undefined
  let bestDistance = Infinity
  for (const index of foesAfloat(battle)) {
    const d = distance(battle.us, foeShip(battle, index))
    if (d < bestDistance) {
      bestDistance = d
      best = index
    }
  }
  return best
}

/**
 * The ship a broadside is trained on: the nearest foe inside its arc and
 * reach, or else the nearest one of all.
 */
export const targetOf = (battle: LiveBattle, side: Broadside, shot: ShotKind = battle.shot): Vessel => {
  const reach = reachOf(shot)
  let best: Vessel | undefined
  for (const index of foesAfloat(battle)) {
    const ship = foeShip(battle, index)
    if (!inArc(battle.us, side, ship, reach)) continue
    if (!best || distance(battle.us, ship) < distance(battle.us, best)) best = ship
  }
  if (best) return best
  const nearest = nearestFoe(battle)
  return nearest === undefined ? battle.them : foeShip(battle, nearest)
}

/** True when some foe ship still fighting lies in this broadside's arc and the shot's reach. */
export const anyInArc = (battle: LiveBattle, side: Broadside, shot: ShotKind = battle.shot): boolean =>
  foesAfloat(battle).some((index) =>
    inArc(battle.us, side, foeShip(battle, index), reachOf(shot)),
  )

/** The best heading to run away on: as straight away as the wind allows, at good speed. */
const runningHeading = (ship: Vessel, away: number, wind: number): number => {
  let best = away
  let score = -Infinity
  for (let i = 0; i < 24; i++) {
    const heading = away + ((i - 12) / 12) * Math.PI
    const off = Math.cos(turnBetween(heading, away))
    if (off <= 0) continue
    // A little weight on the present heading keeps her from yawing back and forth.
    const value =
      pointOfSail(heading, wind) * off + 0.08 * Math.cos(turnBetween(heading, ship.heading))
    if (value > score) {
      score = value
      best = heading
    }
  }
  return best
}

/** The shot the foe's gunners load for the range and what they want of us. */
export const foeShot = (battle: LiveBattle): ShotKind => {
  const d = distance(battle.them, battle.us)
  const near = (shot: ShotKind) => d < reachOf(shot) * FOE_FIRE_RANGE
  switch (battle.kind) {
    case 'pirate':
      if (near('grape')) return 'grape'
      return near('chain') && battle.us.rigging > 0.55 ? 'chain' : 'round'
    case 'trader':
      // A merchant only wants to cripple her pursuer's sails.
      return near('chain') && battle.us.rigging > 0.4 ? 'chain' : 'round'
    case 'navy':
      if (near('grape') && battle.us.sailors > battle.them.sailors / 3) return 'grape'
      return 'round'
  }
}

/** True when the foe wants nothing but to get away: a merchant always, a pirate badly hurt. */
export const isRunning = (battle: LiveBattle): boolean =>
  FOE_TACTICS[battle.kind].runs || isBroken(battle)

/**
 * The other captain at the helm, by her trade: a pirate closes to grapeshot
 * range, a warship lies off and pounds the hull, a merchant runs and fires
 * only when the chaser crosses her beam. Hurt badly, a pirate runs too.
 */
export const foeHelm = (battle: LiveBattle): Helm => {
  const { them, us } = battle
  const d = distance(them, us)
  const toUs = bearingTo(them, us)
  const standoff = GUN_RANGE * FOE_TACTICS[battle.kind].standoff
  const running = isRunning(battle)
  let wanted: number
  if (running) wanted = runningHeading(them, toUs + Math.PI, battle.wind)
  else if (d > standoff * 1.5 || (outnumbers(battle) && battle.boardWait === 0)) {
    // Steer for where we will be: a boarder lays herself alongside.
    const lead = Math.min(4, d / Math.max(20, them.speed))
    wanted = bearingTo(them, {
      x: us.x + Math.cos(us.heading) * us.speed * lead,
      y: us.y + Math.sin(us.heading) * us.speed * lead,
    })
  }
  else {
    const left = toUs - Math.PI / 2
    const right = toUs + Math.PI / 2
    const beamOn =
      Math.abs(turnBetween(them.heading, left)) < Math.abs(turnBetween(them.heading, right))
        ? left
        : right
    // Edge in when too far, out when too close.
    const drift = clamp((d - standoff) / standoff, -0.6, 0.6) * (Math.PI / 4)
    wanted = beamOn + (beamOn === left ? drift : -drift)
  }
  const heading = aimOffWind(wanted, battle.wind)
  const rudder = clamp(turnBetween(them.heading, heading) / (25 * DEG), -1, 1)
  const shot = foeShot(battle)
  // A broken pirate saves her powder for the getaway; a merchant fires as she runs.
  const fire =
    isBroken(battle) && battle.kind !== 'trader'
      ? undefined
      : BROADSIDES.find(
          (side) =>
            them.reload[side] === 0 &&
            gunsOn(them.cannons, side) > 0 &&
            inArc(them, side, us, reachOf(shot) * FOE_FIRE_RANGE),
        )
  return { rudder, shot, ...(fire && { fire }) }
}

/** Turns, trims and moves one ship through `dt` seconds. */
export const sail = (
  ship: Vessel,
  helm: Helm,
  wind: number,
  dt: number,
  /** Grappled to the other ship: she loses way fast and cannot steer. */
  held = false,
  /** The gun crews are busy elsewhere and the reload stands still. */
  idleGuns = false,
  /** A sharper helm turns her faster. */
  turnFactor = 1,
): Vessel => {
  const sails = clamp(Math.round(helm.sails ?? ship.sails), 0, SAIL_LEVELS.length - 1)
  const rudder = held ? 0 : clamp(helm.rudder, -1, 1)
  const fullSpeed = ship.top * SPEED_SCALE
  const way = fullSpeed > 0 ? clamp(ship.speed / fullSpeed, 0, 1) : 0
  const turn =
    rudder * TURN_RATE * turnFactor * DEG * (TURN_AT_REST + (1 - TURN_AT_REST) * way) * dt
  const heading = ship.heading + turn
  const target = held ? 0 : sailingSpeed({ ...ship, heading, sails }, wind)
  const lag = held ? SPEED_LAG / 4 : SPEED_LAG
  const speed = ship.speed + (target - ship.speed) * Math.min(1, dt / lag)
  return {
    ...ship,
    sails,
    helm: rudder,
    heading,
    speed,
    x: ship.x + Math.cos(heading) * speed * dt,
    y: ship.y + Math.sin(heading) * speed * dt,
    reload: idleGuns
      ? ship.reload
      : {
          port: Math.max(0, ship.reload.port - dt),
          starboard: Math.max(0, ship.reload.starboard - dt),
        },
  }
}

/** True when the ships lie close enough to throw grapnels and nobody is locked already. */
export const canBoard = (battle: LiveBattle): boolean => boardTarget(battle) !== undefined

/** The nearest foe ship still fighting that lies close enough to board. */
export const boardTarget = (battle: LiveBattle): FoeIndex | undefined => {
  const nearest = nearestFoe(battle)
  if (nearest === undefined || !canGrapple(battle, foeShip(battle, nearest))) return undefined
  return nearest
}

const canGrapple = (battle: LiveBattle, ship: Vessel): boolean =>
  !battle.grapple && battle.boardWait === 0 && distance(battle.us, ship) <= BOARD_RANGE

/** A captain who outnumbers us enough, by her kind's boldness, sends her boarders across. */
export const foeBoards = (battle: LiveBattle): boolean =>
  canGrapple(battle, battle.them) && outnumbers(battle)

/** Our ship is battered enough, and the foe's crew strong enough for her kind's boldness, to carry our deck. */
const outnumbers = (battle: LiveBattle): boolean => {
  if (isRunning(battle)) return false
  const { us } = battle
  const softened = us.hull < us.maxHull * HULL_SOFT[battle.kind] || us.rigging < RIGGING_SOFT
  if (!softened) return false
  const ours = battle.us.sailors * battle.prowess.boarding
  const theirs = battle.them.sailors * theirs_(battle).boarding
  return theirs ** 2 >= FOE_BOARDS_AT[battle.kind] * ours ** 2
}

/** The foe captain's skills, as they work for the ship at `index`: the lead's alone. */
const theirs_ = (battle: LiveBattle, index: FoeIndex = 0): Prowess =>
  index === 0 ? (battle.theirProwess ?? NO_PROWESS) : NO_PROWESS

/** Patch-ups still allowed this battle. */
export const repairsLeft = (battle: LiveBattle): number =>
  Math.max(0, repairLimit(battle.prowess) - battle.repairs)

/** True when the carpenters can start a patch-up now. */
export const canRepair = (battle: LiveBattle): boolean =>
  !battle.grapple &&
  battle.repairing === undefined &&
  repairsLeft(battle) > 0 &&
  (battle.us.hull < battle.us.maxHull || battle.us.rigging < 1)

/** Seconds out of gunshot the player needs to get clean away: a slippery captain needs fewer. */
export const apartNeeded = (battle: LiveBattle): number =>
  APART_SECONDS * Math.max(0.4, 1 - battle.prowess.escape)

/** Degrees either side of the aim each ball of this kind of shot may stray. */
export const spreadOf = (shot: ShotKind): number => (shot === 'grape' ? GRAPE_SPREAD : BALL_SPREAD)

/** What guns are trained on: a ship, or anything else that stands or moves on the water. */
export type Mark = Pick<Vessel, 'x' | 'y' | 'heading' | 'speed'>

export type Aim = {
  /** The way the guns are trained, radians. */
  angle: number
  /** Where the gunners lead the target to, when she lies in the arc. */
  lead?: { x: number; y: number }
}

/**
 * Where a broadside would be trained if it went off now: square off the side,
 * or on the target if she lies in the arc, led by her speed over the ball's flight.
 */
export const aimOf = (ship: Vessel, side: Broadside, target: Mark, shot: ShotKind): Aim => {
  const beam = beamOf(ship, side)
  if (!inArc(ship, side, target, reachOf(shot))) return { angle: beam }
  const flight = distance(ship, target) / BALL_SPEED
  const lead = {
    x: target.x + Math.cos(target.heading) * target.speed * flight,
    y: target.y + Math.sin(target.heading) * target.speed * flight,
  }
  const angle =
    beam + clamp(turnBetween(beam, bearingTo(ship, lead)), -BROADSIDE_ARC * DEG, BROADSIDE_ARC * DEG)
  return { angle, lead }
}

/** A broadside goes off: balls laid along the side, trained on the target if she lies in the arc. */
export const broadside = (
  ship: Vessel,
  side: Broadside,
  target: Mark,
  guns: number,
  damage: number,
  by: Ball['by'],
  shot: ShotKind,
  /** How far the balls stray against the usual: less from a drilled gun crew. */
  stray: number,
  rng: Rng,
): Ball[] => {
  const beam = beamOf(ship, side)
  const range = reachOf(shot)
  const spread = spreadOf(shot) * stray
  const aim = aimOf(ship, side, target, shot).angle
  return Array.from({ length: guns }, (_, i) => {
    const along = guns > 1 ? (i / (guns - 1) - 0.5) * ship.length * 0.7 : 0
    const angle = aim + (rng() * 2 - 1) * spread * DEG
    const reach = range * (1 + (rng() * 2 - 1) * RANGE_SPREAD)
    return {
      x: ship.x + Math.cos(ship.heading) * along + Math.cos(beam) * ship.beam * 0.5,
      y: ship.y + Math.sin(ship.heading) * along + Math.sin(beam) * ship.beam * 0.5,
      vx: Math.cos(angle) * BALL_SPEED + Math.cos(ship.heading) * ship.speed,
      vy: Math.sin(angle) * BALL_SPEED + Math.sin(ship.heading) * ship.speed,
      left: reach,
      range: reach,
      wait: i * RIPPLE_SECONDS,
      by,
      shot,
      damage,
    }
  })
}

/** True when a point lies on the ship's hull. */
export const strikes = (ship: Vessel, x: number, y: number): boolean => {
  const dx = x - ship.x
  const dy = y - ship.y
  const along = dx * Math.cos(ship.heading) + dy * Math.sin(ship.heading)
  const across = -dx * Math.sin(ship.heading) + dy * Math.cos(ship.heading)
  const halfLength = ship.length / 2
  if (Math.abs(along) > halfLength || Math.abs(across) > ship.beam / 2) return false
  // The bow tapers to a point: the forward third narrows.
  const taper = along > halfLength / 3 ? 1 - (along - halfLength / 3) / (halfLength * (2 / 3)) : 1
  return Math.abs(across) <= (ship.beam / 2) * Math.max(0.15, taper)
}

export const FLASH_SECONDS = 1.6

/** What an ordinary ball does; the gunnery skill scales every kind of shot from it. */
export const BASE_BALL = VOLLEY_DAMAGE_PER_CANNON * BALL_HULL_SHARE

/**
 * What one ball does where it strikes: round shot smashes the hull (and the
 * men behind it, one for every ten points), chain tears the rigging and
 * scratches the hull, grape sweeps the deck. Odd fractions of a sailor carry
 * over to the next hit.
 */
const wound = (
  ship: Vessel,
  ball: Ball,
  owed: number,
  floor: number,
  /** Discipline aboard: the share of the men a hit would kill that it does. */
  losses = 1,
): { ship: Vessel; killed: number; owed: number } => {
  const struck =
    ball.shot === 'round' ? ball.damage : ball.shot === 'chain' ? ball.damage * CHAIN_HULL : 0
  const hull = Math.max(floor, ship.hull - struck)
  const swept = ball.shot === 'grape' ? GRAPE_KILLS * (ball.damage / BASE_BALL) : 0
  const men = owed + ((ship.hull - hull) / HULL_PER_SAILOR + swept) * losses
  const killed = Math.min(ship.sailors, Math.floor(men))
  const rigging =
    ball.shot === 'chain'
      ? Math.max(0, ship.rigging - CHAIN_RIGGING_PER_BALL * (ball.damage / BASE_BALL))
      : ship.rigging
  return {
    ship: { ...ship, hull, rigging, sailors: ship.sailors - killed },
    killed,
    owed: men - Math.floor(men),
  }
}

/** The lead ship's fate, once she is sunk or taken: that is what the battle comes to for the spoils. */
const leadTaken = (battle: LiveBattle): BattleEnd | undefined =>
  battle.leadOut === 'sunk' || battle.leadOut === 'captured' ? battle.leadOut : undefined

/** Nobody was sunk or taken in the harbour: whether the pirates still have a mind to land. */
const harbourEnd = (battle: LiveBattle): BattleEnd => (isMauled(battle) ? 'withdrew' : 'escaped')

/** The lead ship has lost enough of her hull or her crew to leave the harbour alone. */
const isMauled = ({ them }: LiveBattle): boolean =>
  them.hull <= them.maxHull * (1 - HARBOUR_HELD_SHARE) ||
  them.sailors <= them.mustered * (1 - HARBOUR_HELD_SHARE)

/** How the battle stands after this moment, if it is over. */
const endOf = (battle: LiveBattle): BattleEnd | undefined => {
  const { us } = battle
  const afloat = foesAfloat(battle)
  const lead = leadTaken(battle)
  if (afloat.length === 0) return lead ?? 'withdrew'
  if (us.hull <= 1 || us.sailors <= 0) return 'beaten'
  const apart = battle.isHarbour && !isMauled(battle) ? closestFight(battle) : separation(battle)
  if (apart > PARTING_DISTANCE || battle.apartFor >= apartNeeded(battle)) {
    if (battle.isHarbour) return lead ?? harbourEnd(battle)
    const allBroken = afloat.every((index) => isBroken(asSeenBy(battle, index)))
    return lead ?? (battle.ourAttack || allBroken ? 'withdrew' : 'escaped')
  }
  if (battle.time >= BATTLE_SECONDS) return lead ?? (battle.isHarbour ? harbourEnd(battle) : 'withdrew')
  return undefined
}

/** Puts a foe ship back into the battle after she has moved, fired or been struck. */
const withFoe = (
  battle: LiveBattle,
  index: FoeIndex,
  change: { ship?: Vessel; owed?: number; out?: FoeOut },
): LiveBattle => {
  if (index === 0) {
    return {
      ...battle,
      ...(change.ship && { them: change.ship }),
      ...(change.owed !== undefined && { owed: { ...battle.owed, them: change.owed } }),
      ...(change.out && { leadOut: change.out, leadOutAt: battle.time }),
    }
  }
  return {
    ...battle,
    escorts: battle.escorts.map((escort, i) =>
      i === index - 1
        ? {
            ...escort,
            ...(change.ship && { ship: change.ship }),
            ...(change.owed !== undefined && { owed: change.owed }),
            ...(change.out && { out: change.out, outAt: battle.time }),
          }
        : escort,
    ),
  }
}

const owedBy = (battle: LiveBattle, index: FoeIndex): number =>
  index === 0 ? battle.owed.them : (battle.escorts[index - 1]?.owed ?? 0)

/** A foe ship that is sunk, taken or has run far off leaves the fight. */
const outNow = (battle: LiveBattle, index: FoeIndex): FoeOut | undefined => {
  const ship = foeShip(battle, index)
  if (ship.hull <= 0) return 'sunk'
  if (ship.sailors <= 0) return 'captured'
  if (distance(battle.us, ship) > PARTING_DISTANCE && isRunning(asSeenBy(battle, index)))
    return 'fled'
  return undefined
}

/** A ship that runs up to the fort's rock slides along it. */
const clearOfRock = (ship: Vessel, fort: Fort | undefined): Vessel => {
  if (!fort) return ship
  const away = distance(fort, ship)
  const room = FORT_RADIUS + ship.beam
  if (away >= room) return ship
  const angle = away > 0 ? bearingTo(fort, ship) : ship.heading
  return { ...ship, x: fort.x + Math.cos(angle) * room, y: fort.y + Math.sin(angle) * room }
}

/** The fort's moment: it loads, and fires all its guns at the nearest foe within reach. */
const fortFires = (
  battle: LiveBattle,
  fort: Fort,
  dt: number,
  rng: Rng,
): { fort: Fort; balls: Ball[] } => {
  const reload = Math.max(0, fort.reload - dt)
  const target = foesAfloat(battle)
    .map((index) => foeShip(battle, index))
    .filter((ship) => distance(fort, ship) <= FORT_RANGE)
    .sort((a, b) => distance(fort, a) - distance(fort, b))[0]
  if (reload > 0 || !target) return { fort: { ...fort, reload }, balls: [] }
  const flight = distance(fort, target) / BALL_SPEED
  const aim = bearingTo(fort, {
    x: target.x + Math.cos(target.heading) * target.speed * flight,
    y: target.y + Math.sin(target.heading) * target.speed * flight,
  })
  const balls = Array.from({ length: FORT_GUNS }, (_, i): Ball => {
    const angle = aim + (rng() * 2 - 1) * BALL_SPREAD * DEG
    const along = (i / (FORT_GUNS - 1) - 0.5) * FORT_RADIUS
    return {
      x: fort.x + Math.cos(aim) * FORT_RADIUS * 0.5 - Math.sin(aim) * along,
      y: fort.y + Math.sin(aim) * FORT_RADIUS * 0.5 + Math.cos(aim) * along,
      vx: Math.cos(angle) * BALL_SPEED,
      vy: Math.sin(angle) * BALL_SPEED,
      left: FORT_RANGE * 1.1,
      range: FORT_RANGE * 1.1,
      wait: i * RIPPLE_SECONDS,
      by: 'us',
      shot: 'round',
      damage: BASE_BALL,
    }
  })
  return { fort: { ...fort, reload: FORT_RELOAD_SECONDS }, balls }
}

/** Every ally's moment: she sails, steers for the nearest foe and fires; one who has left makes for home. */
const sailAllies = (
  battle: LiveBattle,
  dt: number,
  rng: Rng,
  isFiring: boolean,
): { allies: readonly AllyShip[]; balls: Ball[]; flashes: Flash[] } => {
  const time = battle.time + dt
  const balls: Ball[] = []
  const flashes: Flash[] = []
  const allies = (battle.allies ?? []).map((ally): AllyShip => {
    if (!isAllySeen(battle, ally)) return ally
    const seen = asAlly(battle, ally)
    if (!seen) return { ...ally, ship: sail(ally.ship, { rudder: 0, sails: 0 }, battle.wind, dt) }
    const { ship } = ally
    if (ally.leftAt !== undefined) {
      const heading = runningHeading(ship, bearingTo(ship, seen.us) + Math.PI, battle.wind)
      const rudder = clamp(turnBetween(ship.heading, heading) / (25 * DEG), -1, 1)
      return { ...ally, ship: clearOfRock(sail(ship, { rudder }, battle.wind, dt), battle.fort) }
    }
    const helm = foeHelm(seen)
    const moved = clearOfRock(sail(ship, helm, battle.wind, dt), battle.fort)
    const side = helm.fire
    if (!side || !isFiring) return { ...ally, ship: moved }
    balls.push(
      ...broadside(moved, side, seen.us, gunsOn(ship.cannons, side), BASE_BALL, 'us', helm.shot ?? 'round', 1, rng),
    )
    flashes.push(...smokeOf(moved, side, time))
    return {
      ...ally,
      ship: { ...moved, reload: { ...moved.reload, [side]: reloadTime(moved) } },
    }
  })
  return { allies, balls, flashes }
}

const isSpent = ({ ship }: AllyShip): boolean =>
  ship.hull < ship.maxHull * ALLY_LEAVES_AT || ship.sailors < ship.mustered * ALLY_LEAVES_AT

/** Friends who have had enough draw off, and once they are away the next ones come out of the harbour. */
const relieved = (
  battle: LiveBattle,
  allies: readonly AllyShip[],
): { allies: readonly AllyShip[]; reserves: readonly Ally[] } => {
  const now = allies.map((ally) =>
    ally.leftAt === undefined && isSpent(ally) ? { ...ally, leftAt: battle.time } : ally,
  )
  const reserves = battle.reserves ?? []
  const [next, ...waiting] = reserves
  const seen = now.filter((ally) => isAllySeen(battle, ally)).length
  if (!next || seen >= ALLIES_AFLOAT) return { allies: now, reserves }
  const { us } = battle
  const foe = foeShip(battle, nearestFoe(battle) ?? 0)
  const heading = bearingTo(us, foe)
  const at = {
    x: us.x - Math.cos(heading) * ALLY_ASTERN,
    y: us.y - Math.sin(heading) * ALLY_ASTERN,
    heading: aimOffWind(heading, battle.wind),
  }
  return { allies: [...now, allyShip(next, at)], reserves: waiting }
}

/** One moment of the battle: every helm, the guns, the balls in flight, and maybe the end. */
export const stepLive = (battle: LiveBattle, helm: Helm, dt: number): LiveBattle => {
  if (battle.end || dt <= 0) return battle
  const [next, rngState] = withRng(battle.rngState, (rng) => advance(battle, helm, dt, rng))
  return { ...next, rngState }
}

const advance = (battle: LiveBattle, helm: Helm, dt: number, rng: Rng): LiveBattle => {
  const time = battle.time + dt
  // While the crews fight for the decks the sea battle waits; only the grapnel lines draw the ships together.
  if (battle.grapple) return haulAlongside(battle, dt)
  const afloat = foesAfloat(battle)
  // Each foe captain decides from the same moment; a ship out of the fight drifts with her sails furled.
  const helms = foeShips(battle).map((_, index): Helm | undefined => {
    if (!afloat.includes(index)) return undefined
    return foeHelm(asFoughtBy(battle, index))
  })
  const marks = foeShips(battle).map((_, index) => markOf(battle, index))
  const steered = sail(
    battle.us,
    helm,
    battle.wind,
    dt,
    false,
    battle.repairing !== undefined,
    battle.prowess.helm,
  )
  let us = clearOfRock(steered, battle.fort)
  let next: LiveBattle = battle
  foeShips(battle).forEach((ship, index) => {
    const turn = theirs_(battle, index).helm
    const moved = clearOfRock(
      sail(ship, helms[index] ?? { rudder: 0, sails: 0 }, battle.wind, dt, false, false, turn),
      battle.fort,
    )
    next = withFoe(next, index, { ship: moved })
  })
  const balls: Ball[] = []
  const flashes: Flash[] = battle.flashes.filter((flash) => time - flash.born < FLASH_SECONDS)
  let { chargesLeft, chargesUsed, lost, killed } = battle
  let grapple: DeckBattle | undefined
  const lastBoarding = battle.lastBoarding
  let boardWait = Math.max(0, battle.boardWait - dt)
  let { repairing, repairs } = battle

  // The carpenters at work: a share of the hull and rigging mended over the patch-up.
  if (repairing !== undefined) {
    const share = Math.min(dt, repairing) / REPAIR_SECONDS
    us = {
      ...us,
      hull: Math.min(
        us.maxHull,
        us.hull + us.maxHull * REPAIR_HULL_SHARE * battle.prowess.repair * share,
      ),
      rigging: Math.min(1, us.rigging + REPAIR_RIGGING * battle.prowess.repair * share),
    }
    repairing = repairing - dt > 0 ? repairing - dt : undefined
  } else if (helm.repair && canRepair(battle)) {
    repairing = REPAIR_SECONDS
    repairs += 1
  }

  // Grapnels away: ours when the captain calls it, theirs when one of them outnumbers us.
  const ours = helm.board ? boardTarget(battle) : undefined
  const theirs = afloat.find((index) => foeBoards(asSeenBy(battle, index)))
  const party: Party = helm.party ?? 'all'
  if (ours !== undefined || theirs !== undefined) {
    const by = ours !== undefined ? 'us' : 'them'
    const index = ours ?? theirs ?? 0
    const across = by === 'us' && party === 'half' ? Math.ceil(us.sailors / 2) : us.sailors
    grapple = startDeckBattle({
      by,
      with: index,
      kind: battle.kind,
      ourMen: across,
      theirMen: foeShip(next, index).sailors,
      ourWeight: battle.prowess.boarding / theirs_(battle, index).boarding,
      ourMix: ourCrewMix(us.cannons, across, battle.prowess.boarding),
      ...(battle.prowess.deck && { perks: battle.prowess.deck }),
      ...(battle.drill && { ourDrill: battle.drill }),
      heal: { us: battle.prowess.heal, them: theirs_(battle, index).heal },
      seed: Math.floor(rng() * 2 ** 31),
    })
    repairing = undefined
  }

  const shot = helm.shot ?? battle.shot
  // Against a lead ship with escorts a flag captain's gunners lay on harder.
  const ourDamage =
    BASE_BALL *
    battle.prowess.gunnery *
    (battle.escorts.length > 0 ? battle.prowess.outnumbered : 1) *
    (shot === 'grape' ? battle.prowess.grape : 1)
  if (helm.fire && !grapple && repairing === undefined && us.reload[helm.fire] === 0) {
    const guns = Math.min(gunsOn(us.cannons, helm.fire), Math.max(0, chargesLeft))
    const target = targetOf({ ...next, us }, helm.fire, shot)
    if (guns > 0) {
      balls.push(...broadside(us, helm.fire, target, guns, ourDamage, 'us', shot, battle.prowess.spread, rng))
      chargesLeft -= guns
      chargesUsed += guns
      us = { ...us, reload: { ...us.reload, [helm.fire]: reloadTime(us) * battle.prowess.reload } }
      flashes.push(...smokeOf(us, helm.fire, time))
    }
  }
  // Every foe still fighting fires when her helm says so; only the ship locked alongside us is silent.
  for (const index of afloat) {
    const theirHelm = helms[index]
    if (!theirHelm?.fire || grapple) continue
    const side = theirHelm.fire
    const theirShot = theirHelm.shot ?? 'round'
    const mark = marks[index]
    const target = mark && mark !== battle.us ? mark : us
    const ship = foeShip(next, index)
    const skill = theirs_(battle, index)
    const damage = BASE_BALL * skill.gunnery * (theirShot === 'grape' ? skill.grape : 1)
    balls.push(...broadside(ship, side, target, gunsOn(ship.cannons, side), damage, 'them', theirShot, skill.spread, rng))
    const reload = reloadTime(ship) * skill.reload
    next = withFoe(next, index, { ship: { ...ship, reload: { ...ship.reload, [side]: reload } } })
    flashes.push(...smokeOf(ship, side, time))
  }

  if (battle.fort && !grapple) {
    const fired = fortFires(next, battle.fort, dt, rng)
    next = { ...next, fort: fired.fort }
    balls.push(...fired.balls)
    for (const { x, y } of fired.balls) flashes.push({ kind: 'smoke', x, y, born: time })
  }

  const sailed = sailAllies(next, dt, rng, grapple === undefined)
  let allies = sailed.allies
  balls.push(...sailed.balls)
  flashes.push(...sailed.flashes)

  let owedUs = battle.owed.us
  const flying: Ball[] = []
  for (const ball of [...battle.balls, ...balls]) {
    if (ball.wait > 0) {
      flying.push({ ...ball, wait: Math.max(0, ball.wait - dt) })
      continue
    }
    const x = ball.x + ball.vx * dt
    const y = ball.y + ball.vy * dt
    const left = ball.left - Math.hypot(ball.vx, ball.vy) * dt
    if (ball.by === 'us') {
      const struck = afloat.find((index) => strikes(foeShip(next, index), x, y))
      if (struck !== undefined) {
        flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
        const losses = theirs_(battle, struck).losses
        const hit = wound(foeShip(next, struck), ball, owedBy(next, struck), 0, losses)
        next = withFoe(next, struck, { ship: hit.ship, owed: hit.owed })
        killed += hit.killed
        continue
      }
    } else if (strikes(us, x, y)) {
      flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
      const hit = wound(us, ball, owedUs, 1, battle.prowess.losses)
      us = hit.ship
      lost += hit.killed
      owedUs = hit.owed
      continue
    } else {
      const struck = allies.findIndex(({ ship, leftAt }) => leftAt === undefined && strikes(ship, x, y))
      const ally = allies[struck]
      if (ally) {
        flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
        const hit = wound(ally.ship, ball, ally.owed, 1)
        allies = allies.with(struck, { ...ally, ship: hit.ship, owed: hit.owed })
        continue
      }
    }
    if (left <= 0) {
      flashes.push({ kind: 'splash', x, y, born: time })
      continue
    }
    flying.push({ ...ball, x, y, left })
  }

  next = {
    ...next,
    time,
    us,
    ...(battle.allies && relieved({ ...next, us, time }, allies)),
    balls: flying,
    flashes,
    shot,
    theirShot: helms[0]?.shot ?? battle.theirShot,
    chargesLeft,
    chargesUsed,
    lost,
    killed,
    owed: { ...next.owed, us: owedUs },
    boardWait,
    repairs,
    grapple,
    ...(grapple && { party: grapple.by === 'us' ? party : 'all' }),
    repairing,
    ...(lastBoarding && { lastBoarding }),
  }
  for (const index of foesAfloat(next)) {
    const out = outNow(next, index)
    if (out) next = withFoe(next, index, { out })
  }
  next = {
    ...next,
    apartFor: (isMauled(next) ? separation(next) : closestFight(next)) > APART_DISTANCE ? battle.apartFor + dt : 0,
  }
  const end = endOf(next)
  return end ? { ...next, end } : next
}

/** The lashed ship drawn alongside while the crews fight; the clock runs for the sea, nothing else stirs. */
const haulAlongside = (battle: LiveBattle, dt: number): LiveBattle => {
  const grapple = battle.grapple
  if (!grapple) return battle
  const time = battle.time + dt
  // The sea still runs (the swell, the smoke drifting off) but nothing else happens: shot in the air falls short.
  return {
    ...withFoe(battle, grapple.with, { ship: hauled(battle.us, foeShip(battle, grapple.with), dt) }),
    time,
    balls: [],
    flashes: battle.flashes.filter((flash) => time - flash.born < FLASH_SECONDS),
  }
}

/**
 * A move in the fight for the decks: the scene hands the deck battle to
 * `change` (deploy, a command, cutting free) and gets the sea battle back
 * with the dead counted off both crews. When the decks are decided the
 * ships are carried, lost or parted, and the sea fight takes up again.
 */
export const onDeck = (battle: LiveBattle, change: (deck: DeckBattle) => DeckBattle): LiveBattle => {
  const deck = battle.grapple
  if (!deck || battle.end) return battle
  const after = change(deck)
  const fell = { us: after.dead.us - deck.dead.us, them: after.dead.them - deck.dead.them }
  const index = deck.with
  const foe = foeShip(battle, index)
  let next: LiveBattle = {
    ...withFoe(battle, index, { ship: { ...foe, sailors: Math.max(0, foe.sailors - fell.them) } }),
    us: { ...battle.us, sailors: Math.max(0, battle.us.sailors - fell.us) },
    lost: battle.lost + fell.us,
    killed: battle.killed + fell.them,
    grapple: after,
  }
  if (after.phase !== 'over' || !after.end) return next
  // A half party beaten back leaves the rest of the crew at the rail: the grapnels are cut, the ships part.
  const repulsed = after.end === 'theirs' && deck.by === 'us' && battle.party === 'half'
  const end = repulsed ? 'apart' : after.end
  next = {
    ...next,
    grapple: undefined,
    party: undefined,
    drill: drillAfterDeck(battle.drill, battle.us.sailors - deck.mustered.us, after),
    boardWait: BOARD_COOLDOWN,
    lastBoarding: { by: deck.by, carried: end !== 'apart', at: battle.time, with: index },
  }
  if (end === 'ours') {
    next = withFoe(next, index, { out: 'captured' })
    if (after.prisoners > 0) next = { ...next, prisoners: (next.prisoners ?? 0) + after.prisoners }
  }
  if (end === 'theirs') return { ...next, end: 'beaten' }
  const over = endOf(next)
  return over ? { ...next, end: over } : next
}

/**
 * The crew's drill once the decks are decided: the men who went across come
 * back as their bands ended the fight, the men who stayed aboard are as they were.
 */
const drillAfterDeck = (before: Drill | undefined, stayed: number, deck: DeckBattle): Drill | undefined => {
  const fought = drillAfter(deck)
  const across = deck.fighters.filter((f) => f.side === 'us').reduce((sum, f) => sum + f.men, 0) +
    deck.ourBands.reduce((sum, b) => sum + b.men, 0)
  const home = Math.max(0, stayed)
  const men = home + across
  if (men === 0) return before
  const share = (rank: keyof Drill) => ((before?.[rank] ?? 0) * home + (fought?.[rank] ?? 0) * across) / men
  return { seasoned: share('seasoned'), veteran: share('veteran') }
}

/**
 * A ship lashed to ours drawn in alongside: she turns to lie parallel, bow by
 * bow or bow by stern, whichever is nearer, and closes till the hulls touch.
 */
const hauled = (us: Vessel, them: Vessel, dt: number): Vessel => {
  const ease = Math.min(1, HAUL_RATE * dt)
  const across = bearingTo(us, them)
  const side = Math.sin(turnBetween(us.heading, across)) >= 0 ? 1 : -1
  const gap = (us.beam + them.beam) / 2 + 0.5
  const along = Math.cos(turnBetween(us.heading, across)) * distance(us, them) * 0.5
  const at = {
    x: us.x + Math.cos(us.heading) * along + Math.cos(us.heading + (side * Math.PI) / 2) * gap,
    y: us.y + Math.sin(us.heading) * along + Math.sin(us.heading + (side * Math.PI) / 2) * gap,
  }
  const same = Math.abs(turnBetween(them.heading, us.heading)) < Math.PI / 2
  const heading = same ? us.heading : us.heading + Math.PI
  return {
    ...them,
    x: them.x + (at.x - them.x) * ease,
    y: them.y + (at.y - them.y) * ease,
    heading: them.heading + turnBetween(them.heading, heading) * ease,
  }
}

/** The guns are worked only while no one is fighting on deck: then the whole battle waits on the boarding. */
export const gunsManned = (grapple: DeckBattle | undefined): boolean => grapple === undefined

/** Smoke rolling from the gun ports along one side. */
export const smokeOf = (ship: Vessel, side: Broadside, time: number): Flash[] => {
  const beam = beamOf(ship, side)
  return [-0.3, 0, 0.3].map((share) => ({
    kind: 'smoke' as const,
    x: ship.x + Math.cos(ship.heading) * ship.length * share + Math.cos(beam) * ship.beam,
    y: ship.y + Math.sin(ship.heading) * ship.length * share + Math.sin(beam) * ship.beam,
    born: time,
  }))
}

/** How near the fight is to anybody on our side: while our friends hold, the battle goes on without us too. */
const closestFight = (battle: LiveBattle): number =>
  alliesFighting(battle).reduce(
    (closest, { ship }) =>
      foesAfloat(battle).reduce(
        (nearest, index) => Math.min(nearest, distance(ship, foeShip(battle, index))),
        closest,
      ),
    separation(battle),
  )

/** Distance to the nearest foe still fighting (or to the lead, once none is), for the scene's camera and the HUD. */
export const separation = (battle: LiveBattle): number => {
  const nearest = nearestFoe(battle)
  return distance(battle.us, foeShip(battle, nearest ?? 0))
}
