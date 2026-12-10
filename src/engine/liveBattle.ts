import { SHIP_ARMS, VOLLEY_DAMAGE_PER_CANNON } from '../data/battle.ts'
import { NPCS, type NpcId, type NpcKind } from '../data/fleet.ts'
import {
  APART_DISTANCE,
  APART_SECONDS,
  BALL_HULL_SHARE,
  BALL_SPEED,
  BALL_SPREAD,
  BATTLE_SECONDS,
  BREAK_SHARE,
  BROADSIDE_ARC,
  FOE_FIRE_RANGE,
  FOE_STANDOFF,
  GUN_RANGE,
  HULL_PER_SAILOR,
  MEN_PER_GUN,
  NO_GO,
  PARTING_DISTANCE,
  POINTS_OF_SAIL,
  RANGE_SPREAD,
  RELOAD_SECONDS,
  RELOAD_SLOWEST,
  RIPPLE_SECONDS,
  SAIL_LEVELS,
  SHIP_BEAM,
  SHIP_LENGTH,
  SPEED_LAG,
  SPEED_SCALE,
  START_DISTANCE,
  TURN_AT_REST,
  TURN_RATE,
} from '../data/liveBattle.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import type { BattleEnd } from './battle.ts'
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
  /** Seconds before she leaves the muzzle: the guns of one side go off in a ripple. */
  wait: number
  by: 'us' | 'them'
  damage: number
}

/** Something for the scene to draw for a moment: gun smoke, a splash, a hit. */
export type Flash = { kind: 'smoke' | 'splash' | 'hit'; x: number; y: number; born: number }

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
  /** Charges of powder and shot left aboard; each gun fired spends one. */
  chargesLeft: number
  chargesUsed: number
  /** Our gunnery skill: multiplies what our balls do. */
  gunnery: number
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
}

export type LiveSetup = {
  foe: NpcId
  ourAttack?: boolean
  ship: { type: ShipTypeId; hull: number; cannons: number }
  sailors: number
  /** The player's speed at sea today, miles a day: crew and navigator already counted. */
  speed: number
  charges?: number
  gunnery?: number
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
    chargesLeft: setup.charges ?? Infinity,
    chargesUsed: 0,
    gunnery: setup.gunnery ?? 1,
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
  ship.top * SPEED_SCALE * pointOfSail(ship.heading, wind) * (SAIL_LEVELS[ship.sails] ?? 1)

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

/** True when the target lies inside this broadside's arc and within reach of the guns. */
export const inArc = (ship: Vessel, side: Broadside, target: Vessel): boolean =>
  distance(ship, target) <= GUN_RANGE &&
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

/**
 * The other captain at the helm: close in, then lie beam-on at her chosen
 * range and fire whenever we sit in her arc. Hurt badly, she runs downwind.
 */
export const foeHelm = (battle: LiveBattle): Helm => {
  const { them, us } = battle
  const d = distance(them, us)
  const toUs = bearingTo(them, us)
  const standoff = GUN_RANGE * FOE_STANDOFF
  let wanted: number
  if (isBroken(battle)) wanted = toUs + Math.PI
  else if (d > standoff * 1.5) wanted = toUs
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
  const fire = isBroken(battle)
    ? undefined
    : BROADSIDES.find(
        (side) =>
          them.reload[side] === 0 &&
          gunsOn(them.cannons, side) > 0 &&
          inArc(them, side, us) &&
          d <= GUN_RANGE * FOE_FIRE_RANGE,
      )
  return { rudder, ...(fire && { fire }) }
}

/** Turns, trims and moves one ship through `dt` seconds. */
const sail = (ship: Vessel, helm: Helm, wind: number, dt: number): Vessel => {
  const sails = clamp(Math.round(helm.sails ?? ship.sails), 0, SAIL_LEVELS.length - 1)
  const rudder = clamp(helm.rudder, -1, 1)
  const fullSpeed = ship.top * SPEED_SCALE
  const way = fullSpeed > 0 ? clamp(ship.speed / fullSpeed, 0, 1) : 0
  const turn = rudder * TURN_RATE * DEG * (TURN_AT_REST + (1 - TURN_AT_REST) * way) * dt
  const heading = ship.heading + turn
  const target = sailingSpeed({ ...ship, heading, sails }, wind)
  const speed = ship.speed + (target - ship.speed) * Math.min(1, dt / SPEED_LAG)
  return {
    ...ship,
    sails,
    helm: rudder,
    heading,
    speed,
    x: ship.x + Math.cos(heading) * speed * dt,
    y: ship.y + Math.sin(heading) * speed * dt,
    reload: {
      port: Math.max(0, ship.reload.port - dt),
      starboard: Math.max(0, ship.reload.starboard - dt),
    },
  }
}

/** A broadside goes off: balls laid along the side, trained on the target if she lies in the arc. */
const broadside = (
  ship: Vessel,
  side: Broadside,
  target: Vessel,
  guns: number,
  damage: number,
  by: Ball['by'],
  rng: Rng,
): Ball[] => {
  const beam = beamOf(ship, side)
  let aim = beam
  if (inArc(ship, side, target)) {
    // The gunners lead a moving target by her speed over the ball's flight.
    const flight = distance(ship, target) / BALL_SPEED
    const ahead = {
      x: target.x + Math.cos(target.heading) * target.speed * flight,
      y: target.y + Math.sin(target.heading) * target.speed * flight,
    }
    const lead = bearingTo(ship, ahead)
    aim = beam + clamp(turnBetween(beam, lead), -BROADSIDE_ARC * DEG, BROADSIDE_ARC * DEG)
  }
  return Array.from({ length: guns }, (_, i) => {
    const along = guns > 1 ? (i / (guns - 1) - 0.5) * ship.length * 0.7 : 0
    const angle = aim + (rng() * 2 - 1) * BALL_SPREAD * DEG
    const reach = GUN_RANGE * (1 + (rng() * 2 - 1) * RANGE_SPREAD)
    return {
      x: ship.x + Math.cos(ship.heading) * along + Math.cos(beam) * ship.beam * 0.5,
      y: ship.y + Math.sin(ship.heading) * along + Math.sin(beam) * ship.beam * 0.5,
      vx: Math.cos(angle) * BALL_SPEED + Math.cos(ship.heading) * ship.speed,
      vy: Math.sin(angle) * BALL_SPEED + Math.sin(ship.heading) * ship.speed,
      left: reach,
      wait: i * RIPPLE_SECONDS,
      by,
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

/** Hull points knocked off and men killed: one sailor for every ten points, the odd share by chance. */
const wound = (
  ship: Vessel,
  damage: number,
  owed: number,
  floor: number,
): { ship: Vessel; killed: number; owed: number } => {
  const hull = Math.max(floor, ship.hull - damage)
  const men = owed + (ship.hull - hull) / HULL_PER_SAILOR
  const killed = Math.min(ship.sailors, Math.floor(men))
  return {
    ship: { ...ship, hull, sailors: ship.sailors - killed },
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
  if (distance(us, them) > PARTING_DISTANCE || battle.apartFor >= APART_SECONDS)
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
  const theirHelm = foeHelm(battle)
  let us = sail(battle.us, helm, battle.wind, dt)
  let them = sail(battle.them, theirHelm, battle.wind, dt)
  const balls: Ball[] = []
  const flashes: Flash[] = battle.flashes.filter((flash) => time - flash.born < FLASH_SECONDS)
  let { chargesLeft, chargesUsed } = battle

  const ourDamage = VOLLEY_DAMAGE_PER_CANNON * BALL_HULL_SHARE * battle.gunnery
  if (helm.fire && us.reload[helm.fire] === 0) {
    const guns = Math.min(gunsOn(us.cannons, helm.fire), Math.max(0, chargesLeft))
    if (guns > 0) {
      balls.push(...broadside(us, helm.fire, them, guns, ourDamage, 'us', rng))
      chargesLeft -= guns
      chargesUsed += guns
      us = { ...us, reload: { ...us.reload, [helm.fire]: reloadTime(us) } }
      flashes.push(...smokeOf(us, helm.fire, time))
    }
  }
  if (theirHelm.fire) {
    const side = theirHelm.fire
    const theirDamage = VOLLEY_DAMAGE_PER_CANNON * BALL_HULL_SHARE
    balls.push(...broadside(them, side, us, gunsOn(them.cannons, side), theirDamage, 'them', rng))
    them = { ...them, reload: { ...them.reload, [side]: reloadTime(them) } }
    flashes.push(...smokeOf(them, side, time))
  }

  let { lost, killed } = battle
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
      flashes.push({ kind: 'hit', x, y, born: time })
      if (ball.by === 'us') {
        const hit = wound(them, ball.damage, owed.them, 0)
        them = hit.ship
        killed += hit.killed
        owed.them = hit.owed
      } else {
        const hit = wound(us, ball.damage, owed.us, 1)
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
    chargesLeft,
    chargesUsed,
    lost,
    killed,
    owed,
    apartFor: distance(us, them) > APART_DISTANCE ? battle.apartFor + dt : 0,
  }
  const end = endOf(next)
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
