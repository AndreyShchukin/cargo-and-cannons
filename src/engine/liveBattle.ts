import {
  BOARDING_SURPRISE,
  REPAIR_HULL_SHARE,
  REPAIR_RIGGING,
  REPELLED_LOSS,
  RIGGING_FLOOR,
  SHIP_ARMS,
  VOLLEY_DAMAGE_PER_CANNON,
} from '../data/battle.ts'
import { NPCS, type NpcId, type NpcKind } from '../data/fleet.ts'
import {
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
  FOE_BOARDS_AT,
  FOE_FIRE_RANGE,
  FOE_TACTICS,
  GRAPE_KILLS,
  GRAPE_SPREAD,
  GRAPPLE_SECONDS,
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

export type LiveBattle = {
  foe: NpcId
  kind: NpcKind
  /** Set when the player gave chase: a foe sailing off is then a prize lost, not an escape. */
  ourAttack: boolean
  time: number
  /** The way the wind blows towards, radians. */
  wind: number
  us: Vessel
  them: Vessel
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
  /** Crews locked hand to hand: who boarded, and seconds until the deck is carried or the boarders thrown back. */
  grapple?: { by: 'us' | 'them'; left: number; surprised: boolean } | undefined
  /** How the last boarding went, for the scene to tell. */
  lastBoarding?: { by: 'us' | 'them'; carried: boolean; at: number }
  /** Seconds before anyone tries to board again. */
  boardWait: number
  /** Seconds left of the carpenters' patch-up, if one is under way. */
  repairing?: number | undefined
  /** Patch-ups made this battle. */
  repairs: number
  /** Sailors each side has lost. */
  lost: number
  killed: number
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
  /** Set the carpenters to patch the hull and rigging. */
  repair?: boolean
}

export type LiveSetup = {
  foe: NpcId
  ourAttack?: boolean
  ship: { type: ShipTypeId; hull: number; cannons: number }
  sailors: number
  /** The player's speed at sea today, miles a day: crew and navigator already counted. */
  speed: number
  charges?: number
  prowess?: Prowess
  seed: RngState
}

const TAU = Math.PI * 2
const DEG = Math.PI / 180

/** The angle from `a` to `b`, between -π and π. */
export const turnBetween = (a: number, b: number): number => {
  const d = (((b - a) % TAU) + TAU) % TAU
  return d > Math.PI ? d - TAU : d
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** How long and broad a hull of this type sits on the battle sea. */
const hullSize = (type: ShipTypeId): { length: number; beam: number } => {
  const scale = Math.sqrt(SHIP_TYPES[type].hull / 110)
  return {
    length: SHIP_LENGTH * clamp(scale, 0.75, 1.5),
    beam: SHIP_BEAM * clamp(scale, 0.75, 1.5),
  }
}

const vessel = (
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
  cannons,
  rigging: 1,
  reload: { port: 0, starboard: 0 },
  ...hullSize(type),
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
  const them = vessel(
    spec.type,
    {
      x: Math.cos(bearing) * START_DISTANCE,
      y: Math.sin(bearing) * START_DISTANCE,
      heading: bearing + Math.PI,
    },
    SHIP_TYPES[spec.type].hull,
    arms.crew,
    arms.cannons,
    spec.speed,
  )
  return {
    foe: setup.foe,
    kind: spec.kind,
    ourAttack: setup.ourAttack === true,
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
    them: { ...them, heading: aimOffWind(them.heading, start.wind) },
    balls: [],
    flashes: [],
    shot: 'round',
    theirShot: 'round',
    chargesLeft: setup.charges ?? Infinity,
    chargesUsed: 0,
    prowess: setup.prowess ?? NO_PROWESS,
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

const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(b.x - a.x, b.y - a.y)

const bearingTo = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.atan2(b.y - a.y, b.x - a.x)

/** How far this kind of shot carries. */
export const reachOf = (shot: ShotKind): number => GUN_RANGE * SHOT_REACH[shot]

/** True when the target lies inside this broadside's arc and within reach of the shot. */
export const inArc = (
  ship: Vessel,
  side: Broadside,
  target: Vessel,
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
  return (
    them.hull < them.maxHull * BREAK_SHARE ||
    them.sailors < SHIP_ARMS[battle.foe].crew * BREAK_SHARE
  )
}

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
const sail = (
  ship: Vessel,
  helm: Helm,
  wind: number,
  dt: number,
  /** Grappled to the other ship: she loses way fast and cannot steer. */
  held = false,
  /** The gun crews are busy elsewhere and the reload stands still. */
  idleGuns = false,
): Vessel => {
  const sails = clamp(Math.round(helm.sails ?? ship.sails), 0, SAIL_LEVELS.length - 1)
  const rudder = held ? 0 : clamp(helm.rudder, -1, 1)
  const fullSpeed = ship.top * SPEED_SCALE
  const way = fullSpeed > 0 ? clamp(ship.speed / fullSpeed, 0, 1) : 0
  const turn = rudder * TURN_RATE * DEG * (TURN_AT_REST + (1 - TURN_AT_REST) * way) * dt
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
export const canBoard = (battle: LiveBattle): boolean =>
  !battle.grapple && battle.boardWait === 0 && distance(battle.us, battle.them) <= BOARD_RANGE

/** A captain who outnumbers us enough, by her kind's boldness, sends her boarders across. */
export const foeBoards = (battle: LiveBattle): boolean => canBoard(battle) && outnumbers(battle)

/** Our ship is battered enough, and the foe's crew strong enough for her kind's boldness, to carry our deck. */
const outnumbers = (battle: LiveBattle): boolean => {
  if (isRunning(battle)) return false
  const { us } = battle
  const softened = us.hull < us.maxHull * HULL_SOFT[battle.kind] || us.rigging < RIGGING_SOFT
  if (!softened) return false
  const ours = battle.us.sailors * battle.prowess.boarding
  return battle.them.sailors ** 2 >= FOE_BOARDS_AT[battle.kind] * ours ** 2
}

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

type Melee = { us: Vessel; them: Vessel; lost: number; killed: number; end?: BattleEnd }

/**
 * The boarders and defenders fight it out: strength goes as the square of the
 * men (a crew twice the size wins about four times in five), better for
 * boarders who catch the enemy at the guns. Thrown back, the boarders leave a
 * quarter of their number behind.
 */
const melee = (battle: LiveBattle, by: 'us' | 'them', surprised: boolean, rng: Rng): Melee => {
  const { us, them } = battle
  const attackers = by === 'us' ? us.sailors * battle.prowess.boarding : them.sailors
  const defenders = by === 'us' ? them.sailors : us.sailors * battle.prowess.boarding
  const strength = attackers ** 2 * (surprised ? BOARDING_SURPRISE : 1)
  const total = strength + defenders ** 2
  const carried = total > 0 && rng() < strength / total
  const ourMen = us.sailors
  const theirMen = them.sailors
  // Both sides bleed: the losers far more.
  const ourLoss = Math.min(
    ourMen,
    Math.ceil(ourMen * ((by === 'us') === carried ? 0.1 : REPELLED_LOSS)),
  )
  const theirLoss = Math.min(
    theirMen,
    Math.ceil(theirMen * ((by === 'them') === carried ? 0.1 : REPELLED_LOSS)),
  )
  return {
    us: { ...us, sailors: us.sailors - ourLoss },
    them: { ...them, sailors: them.sailors - theirLoss },
    lost: ourLoss,
    killed: theirLoss,
    ...(carried && { end: by === 'us' ? 'captured' : 'beaten' }),
  }
}

/** Degrees either side of the aim each ball of this kind of shot may stray. */
export const spreadOf = (shot: ShotKind): number => (shot === 'grape' ? GRAPE_SPREAD : BALL_SPREAD)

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
export const aimOf = (ship: Vessel, side: Broadside, target: Vessel, shot: ShotKind): Aim => {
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
const broadside = (
  ship: Vessel,
  side: Broadside,
  target: Vessel,
  guns: number,
  damage: number,
  by: Ball['by'],
  shot: ShotKind,
  rng: Rng,
): Ball[] => {
  const beam = beamOf(ship, side)
  const range = reachOf(shot)
  const spread = spreadOf(shot)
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

const FLASH_SECONDS = 1.6

/** What an ordinary ball does; the gunnery skill scales every kind of shot from it. */
const BASE_BALL = VOLLEY_DAMAGE_PER_CANNON * BALL_HULL_SHARE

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
): { ship: Vessel; killed: number; owed: number } => {
  const struck =
    ball.shot === 'round' ? ball.damage : ball.shot === 'chain' ? ball.damage * CHAIN_HULL : 0
  const hull = Math.max(floor, ship.hull - struck)
  const swept = ball.shot === 'grape' ? GRAPE_KILLS * (ball.damage / BASE_BALL) : 0
  const men = owed + (ship.hull - hull) / HULL_PER_SAILOR + swept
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

/** How the battle stands after this moment, if it is over. */
const endOf = (battle: LiveBattle): BattleEnd | undefined => {
  const { us, them } = battle
  if (them.hull <= 0) return 'sunk'
  if (them.sailors <= 0) return 'captured'
  if (us.hull <= 1 || us.sailors <= 0) return 'beaten'
  if (distance(us, them) > PARTING_DISTANCE || battle.apartFor >= apartNeeded(battle))
    return battle.ourAttack || isBroken(battle) ? 'withdrew' : 'escaped'
  if (battle.time >= BATTLE_SECONDS) return 'withdrew'
  return undefined
}

/** One moment of the battle: both helms, the guns, the balls in flight, and maybe the end. */
export const stepLive = (battle: LiveBattle, helm: Helm, dt: number): LiveBattle => {
  if (battle.end || dt <= 0) return battle
  const [next, rngState] = withRng(battle.rngState, (rng) => advance(battle, helm, dt, rng))
  return { ...next, rngState }
}

const advance = (battle: LiveBattle, helm: Helm, dt: number, rng: Rng): LiveBattle => {
  const time = battle.time + dt
  const held = battle.grapple !== undefined
  const theirHelm: Helm = held ? { rudder: 0 } : foeHelm(battle)
  let us = sail(battle.us, helm, battle.wind, dt, held, battle.repairing !== undefined)
  let them = sail(battle.them, theirHelm, battle.wind, dt, held)
  const balls: Ball[] = []
  const flashes: Flash[] = battle.flashes.filter((flash) => time - flash.born < FLASH_SECONDS)
  let { chargesLeft, chargesUsed, lost, killed } = battle
  let grapple = battle.grapple
  let lastBoarding = battle.lastBoarding
  let boardWait = Math.max(0, battle.boardWait - dt)
  let boardEnd: BattleEnd | undefined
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

  // Grapnels away: ours when the captain calls it, theirs when they outnumber us.
  if (grapple) {
    const left = grapple.left - dt
    if (left > 0) grapple = { ...grapple, left }
    else {
      const fought = melee({ ...battle, us, them }, grapple.by, grapple.surprised, rng)
      us = fought.us
      them = fought.them
      lost += fought.lost
      killed += fought.killed
      boardEnd = fought.end
      lastBoarding = { by: grapple.by, carried: fought.end !== undefined, at: time }
      grapple = undefined
      boardWait = BOARD_COOLDOWN
    }
  } else if (helm.board && canBoard(battle)) {
    const atTheGuns = them.reload.port > 0 || them.reload.starboard > 0
    grapple = { by: 'us', left: GRAPPLE_SECONDS, surprised: atTheGuns }
    repairing = undefined
  } else if (foeBoards(battle)) {
    const atTheGuns = us.reload.port > 0 || us.reload.starboard > 0 || repairing !== undefined
    grapple = { by: 'them', left: GRAPPLE_SECONDS, surprised: atTheGuns }
    repairing = undefined
  }
  const gunsQuiet = grapple !== undefined

  const shot = helm.shot ?? battle.shot
  const ourDamage = BASE_BALL * battle.prowess.gunnery
  if (helm.fire && !gunsQuiet && repairing === undefined && us.reload[helm.fire] === 0) {
    const guns = Math.min(gunsOn(us.cannons, helm.fire), Math.max(0, chargesLeft))
    if (guns > 0) {
      balls.push(...broadside(us, helm.fire, them, guns, ourDamage, 'us', shot, rng))
      chargesLeft -= guns
      chargesUsed += guns
      us = { ...us, reload: { ...us.reload, [helm.fire]: reloadTime(us) } }
      flashes.push(...smokeOf(us, helm.fire, time))
    }
  }
  if (theirHelm.fire && !gunsQuiet) {
    const side = theirHelm.fire
    const theirShot = theirHelm.shot ?? 'round'
    const guns = gunsOn(them.cannons, side)
    balls.push(...broadside(them, side, us, guns, BASE_BALL, 'them', theirShot, rng))
    them = { ...them, reload: { ...them.reload, [side]: reloadTime(them) } }
    flashes.push(...smokeOf(them, side, time))
  }

  const owed = { ...battle.owed }
  const flying: Ball[] = []
  for (const ball of [...battle.balls, ...balls]) {
    if (ball.wait > 0) {
      flying.push({ ...ball, wait: Math.max(0, ball.wait - dt) })
      continue
    }
    const x = ball.x + ball.vx * dt
    const y = ball.y + ball.vy * dt
    const left = ball.left - Math.hypot(ball.vx, ball.vy) * dt
    const target = ball.by === 'us' ? them : us
    if (strikes(target, x, y)) {
      flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
      if (ball.by === 'us') {
        const hit = wound(them, ball, owed.them, 0)
        them = hit.ship
        killed += hit.killed
        owed.them = hit.owed
      } else {
        const hit = wound(us, ball, owed.us, 1)
        us = hit.ship
        lost += hit.killed
        owed.us = hit.owed
      }
      continue
    }
    if (left <= 0) {
      flashes.push({ kind: 'splash', x, y, born: time })
      continue
    }
    flying.push({ ...ball, x, y, left })
  }

  const next: LiveBattle = {
    ...battle,
    time,
    us,
    them,
    balls: flying,
    flashes,
    shot,
    theirShot: theirHelm.shot ?? battle.theirShot,
    chargesLeft,
    chargesUsed,
    lost,
    killed,
    owed,
    boardWait,
    repairs,
    grapple,
    repairing,
    ...(lastBoarding && { lastBoarding }),
    apartFor: distance(us, them) > APART_DISTANCE ? battle.apartFor + dt : 0,
  }
  const end = boardEnd ?? endOf(next)
  return end ? { ...next, end } : next
}

/** Smoke rolling from the gun ports along one side. */
const smokeOf = (ship: Vessel, side: Broadside, time: number): Flash[] => {
  const beam = beamOf(ship, side)
  return [-0.3, 0, 0.3].map((share) => ({
    kind: 'smoke' as const,
    x: ship.x + Math.cos(ship.heading) * ship.length * share + Math.cos(beam) * ship.beam,
    y: ship.y + Math.sin(ship.heading) * ship.length * share + Math.sin(beam) * ship.beam,
    born: time,
  }))
}

/** Distance between the two ships, for the scene's camera and the HUD. */
export const separation = (battle: LiveBattle): number => distance(battle.us, battle.them)
