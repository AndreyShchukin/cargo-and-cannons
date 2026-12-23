import {
  ARMS,
  ARMS_AT_ONCE,
  ARM_BALLS,
  ARM_LENGTH,
  ARM_SECONDS,
  ARM_WIDTH,
  BEATEN_CREW,
  BEATEN_HULL,
  BITE,
  CHOP_SECONDS,
  CRUSH,
  GRAB_CHANCE,
  GRAB_REACH,
  GRIPS_AT_ONCE,
  GRIP_SECONDS,
  HEAD_BALLS,
  HEAD_RISES_AT,
  HEAD_SECONDS,
  HEAD_WIDTH,
  KRAKEN_SECONDS,
  LAIR,
  LASH,
  LEFT_BEHIND,
  LOST_PER_EXTRA_ARM,
  LOST_PER_HEAD,
  MAELSTROM,
  RISE_AT,
  SHOT_ON_ARM,
  SHOT_ON_HEAD,
  SLAM,
  THICK_WATER,
  TORN_RIGGING,
} from '../data/kraken.ts'
import type { ShipTypeId } from '../data/ships.ts'
import { NO_PROWESS, type Prowess } from './battle.ts'
import {
  BASE_BALL,
  BROADSIDES,
  FLASH_SECONDS,
  bearingTo,
  broadside,
  clamp,
  distance,
  gunsOn,
  inArc,
  reachOf,
  reloadTime,
  sail,
  smokeOf,
  vessel,
  type Ball,
  type Broadside,
  type Flash,
  type Mark,
  type Vessel,
} from './liveBattle.ts'
import { withRng, type Rng, type RngState } from './rng.ts'

/**
 * The fight with the Kraken, in real time, on the same sea and at the same
 * helm as a battle with a ship. Pure functions: the scene calls `stepKraken`
 * every frame and draws what comes back.
 *
 * Its arms come up about the ship. An arm bends back and strikes a strip of
 * water, which the ship can sail clear of, or seizes the hull, and then the
 * crew has to cut it off with axes, lying flat whenever its tip sweeps the
 * deck. Each time it has lost a couple of arms the head comes up, and only
 * wounds to the head kill it.
 */

export type ArmState =
  | 'below'
  | 'rising'
  | 'up'
  | 'rearing'
  | 'slam'
  | 'down'
  | 'reaching'
  | 'grip'
  | 'diving'
  | 'severed'
  | 'gone'

export type Arm = {
  id: number
  x: number
  y: number
  /** The way it leans or strikes, radians. */
  aim: number
  health: number
  state: ArmState
  /** When it began what it is doing, and when that ends. */
  since: number
  until: number
  /** Where along the ship (yards from her middle, bow positive) and on which side it holds her. */
  hold?: { along: number; side: Broadside }
}

export type HeadState = 'below' | 'rising' | 'up' | 'diving' | 'dying'

export type Head = {
  x: number
  y: number
  health: number
  maxHealth: number
  state: HeadState
  since: number
  until: number
  /** When it last bit. */
  bitAt: number
}

export type KrakenEnd = 'slain' | 'beaten' | 'escaped'

/** The gunners load round ball or chain; grape would only sting it. */
export type KrakenShot = 'round' | 'chain'

/** Something that just happened, for sounds and the banner. */
export type KrakenNews = {
  kind:
    | 'slam'
    | 'missed'
    | 'seized'
    | 'swept'
    | 'ducked'
    | 'severed'
    | 'surfaced'
    | 'bitten'
    | 'torn'
  at: number
  men?: number
}

export type KrakenFight = {
  time: number
  wind: number
  us: Vessel
  arms: readonly Arm[]
  /** What a whole arm can take. */
  armHealth: number
  head: Head
  /** Times the head has come up. */
  headTurns: number
  /** The middle of the beast's water. */
  lair: { x: number; y: number }
  balls: readonly Ball[]
  flashes: readonly Flash[]
  shot: KrakenShot
  chargesLeft: number
  chargesUsed: number
  prowess: Prowess
  /** The crew is at the gripping arm with axes. */
  chopping: boolean
  /** The arm the captain pointed out to the gunners. */
  marked?: number | undefined
  lost: number
  news: readonly KrakenNews[]
  end?: KrakenEnd
  rngState: RngState
}

export type KrakenHelm = {
  rudder: number
  sails?: number
  fire?: Broadside
  shot?: KrakenShot
  /** The axes are at work; let go and the men lie flat. */
  chop?: boolean
  /** An arm to aim at when it lies in the arc. */
  mark?: number
}

export type KrakenSetup = {
  ship: { type: ShipTypeId; hull: number; cannons: number }
  sailors: number
  speed: number
  charges?: number
  prowess?: Prowess
  /** Arms already cut off, for the trial page: with a couple gone the head comes up at once. */
  armsLost?: number
  /** Start with an arm about to seize the ship, for the trial page. */
  seized?: boolean
  seed: RngState
}

const TAU = Math.PI * 2
const NEWS_KEPT = 4

const between = (rng: Rng, { min, max }: { min: number; max: number }): number =>
  min + rng() * (max - min)

export const startKraken = (setup: KrakenSetup): KrakenFight => {
  const guns = gunsOn(setup.ship.cannons, 'port')
  const [start, rngState] = withRng(setup.seed, (rng) => {
    const wind = rng() * TAU
    return {
      wind,
      heading: wind + (rng() < 0.5 ? 1 : -1) * (Math.PI / 2),
      waits: Array.from({ length: ARMS }, (_, i) => 0.8 + i * 1.1 + rng()),
    }
  })
  const us = vessel(
    setup.ship.type,
    { x: 0, y: 0, heading: start.heading },
    setup.ship.hull,
    setup.sailors,
    setup.ship.cannons,
    setup.speed * THICK_WATER,
  )
  const armHealth = BASE_BALL * (ARM_BALLS.base + ARM_BALLS.perGun * guns)
  const headHealth = BASE_BALL * (HEAD_BALLS.base + HEAD_BALLS.perGun * guns)
  const arms = start.waits.map((until, id): Arm => {
    const waiting: Arm = {
      id,
      x: 0,
      y: 0,
      aim: 0,
      health: armHealth,
      state: 'below',
      since: 0,
      until,
    }
    if (id >= ARMS - (setup.armsLost ?? 0)) return { ...waiting, health: 0, state: 'gone' }
    if (id > 0 || !setup.seized) return waiting
    const root = ahead({ ...us, heading: us.heading + 0.9 }, 2)
    return {
      ...waiting,
      ...root,
      aim: bearingTo(root, us),
      state: 'reaching',
      until: ARM_SECONDS.reaching,
    }
  })
  return {
    time: 0,
    wind: start.wind,
    us,
    arms,
    armHealth,
    head: {
      x: 0,
      y: 0,
      health: headHealth,
      maxHealth: headHealth,
      state: 'below',
      since: 0,
      until: 0,
      bitAt: 0,
    },
    headTurns: 0,
    lair: { x: 0, y: 0 },
    balls: [],
    flashes: [],
    shot: 'chain',
    chargesLeft: setup.charges ?? Infinity,
    chargesUsed: 0,
    prowess: setup.prowess ?? NO_PROWESS,
    chopping: false,
    lost: 0,
    news: [],
    rngState,
  }
}

const STANDING = [
  'up',
  'rearing',
  'slam',
  'down',
  'reaching',
] as const satisfies readonly ArmState[]

/** True while the arm stands out of the water where a ball can strike it. */
export const canBeHit = (arm: Arm): boolean => (STANDING as readonly ArmState[]).includes(arm.state)

export const armsLost = (fight: KrakenFight): number =>
  fight.arms.filter(({ state }) => state === 'severed' || state === 'gone').length

/** The arm the axes go to: the one that has held the ship longest. */
export const grippingArm = (fight: KrakenFight): Arm | undefined =>
  fight.arms
    .filter(({ state }) => state === 'grip')
    .reduce<
      Arm | undefined
    >((first, arm) => (!first || arm.since < first.since ? arm : first), undefined)

/** How far along its sweep a gripping arm's tip is: 0 quiet, up to 1 as it comes down on the deck. */
export const lashOf = (arm: Arm, time: number): number => {
  if (arm.state !== 'grip') return 0
  const turn = (time - arm.since) % LASH.every
  return clamp((turn - (LASH.every - LASH.warning)) / LASH.warning, 0, 1)
}

/** The middle of what the gunners see of an arm: its root, or half-way along when it lies on the water. */
export const armMark = (arm: Arm): Mark => {
  const out = arm.state === 'down' || arm.state === 'slam' ? ARM_LENGTH * 0.4 : 0
  return {
    x: arm.x + Math.cos(arm.aim) * out,
    y: arm.y + Math.sin(arm.aim) * out,
    heading: 0,
    speed: 0,
  }
}

const headMark = ({ x, y }: Head): Mark => ({ x, y, heading: 0, speed: 0 })

/** What this broadside would be fired at: the head while it is up, else the marked arm, else the nearest in the arc. */
export const krakenTarget = (
  fight: KrakenFight,
  side: Broadside,
  shot: KrakenShot = fight.shot,
): { arm?: number; at: Mark } | undefined => {
  const { us, head } = fight
  const reach = reachOf(shot)
  const arms = fight.arms.filter((arm) => canBeHit(arm) && inArc(us, side, armMark(arm), reach))
  const marked = arms.find(({ id }) => id === fight.marked)
  if (marked) return { arm: marked.id, at: armMark(marked) }
  if (head.state === 'up' && inArc(us, side, head, reach)) return { at: headMark(head) }
  const nearest = arms.reduce<Arm | undefined>(
    (best, arm) => (!best || distance(us, armMark(arm)) < distance(us, armMark(best)) ? arm : best),
    undefined,
  )
  return nearest && { arm: nearest.id, at: armMark(nearest) }
}

/** The strip of water an arm is about to strike, or lies along: from its root along its aim. */
const onStrip = (arm: Arm, x: number, y: number, halfWidth: number): boolean => {
  const dx = x - arm.x
  const dy = y - arm.y
  const along = dx * Math.cos(arm.aim) + dy * Math.sin(arm.aim)
  const across = -dx * Math.sin(arm.aim) + dy * Math.cos(arm.aim)
  return along >= -halfWidth && along <= ARM_LENGTH && Math.abs(across) <= halfWidth
}

/** Points along the keel and out to each side, close enough together that no blow slips between them. */
const hullPoints = (ship: Vessel): { x: number; y: number }[] => {
  const c = Math.cos(ship.heading)
  const s = Math.sin(ship.heading)
  return [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].flatMap((share) =>
    [-0.35, 0, 0.35].map((out) => {
      const along = share * ship.length
      const across = out * ship.beam
      return { x: ship.x + c * along - s * across, y: ship.y + s * along + c * across }
    }),
  )
}

/** True when the arm's blow would fall across the ship where she is now. */
export const isUnderBlow = (arm: Arm, ship: Vessel): boolean =>
  hullPoints(ship).some(({ x, y }) => onStrip(arm, x, y, SLAM.halfWidth))

/** Where a point fixed to the ship lies on the sea. */
export const onShip = (ship: Vessel, along: number, across: number): { x: number; y: number } => ({
  x: ship.x + Math.cos(ship.heading) * along - Math.sin(ship.heading) * across,
  y: ship.y + Math.sin(ship.heading) * along + Math.cos(ship.heading) * across,
})

/** One moment of the fight. */
export const stepKraken = (fight: KrakenFight, helm: KrakenHelm, dt: number): KrakenFight => {
  if (fight.end || dt <= 0) return fight
  const [next, rngState] = withRng(fight.rngState, (rng) => advance(fight, helm, dt, rng))
  return { ...next, rngState }
}

/** The moment as it is worked out: changed in place, then handed back as a new fight. */
type Moment = {
  time: number
  dt: number
  us: Vessel
  arms: Arm[]
  head: Head
  headTurns: number
  lost: number
  news: KrakenNews[]
  flashes: Flash[]
  prowess: Prowess
  rng: Rng
}

const advance = (fight: KrakenFight, helm: KrakenHelm, dt: number, rng: Rng): KrakenFight => {
  const time = fight.time + dt
  const held = fight.arms.some(({ state }) => state === 'grip')
  const now: Moment = {
    time,
    dt,
    us: sail(fight.us, helm, fight.wind, dt, held, false, fight.prowess.helm),
    arms: [...fight.arms],
    head: fight.head,
    headTurns: fight.headTurns,
    lost: fight.lost,
    news: [...fight.news],
    flashes: fight.flashes.filter(({ born }) => time - born < FLASH_SECONDS),
    prowess: fight.prowess,
    rng,
  }
  const chopping = helm.chop === true && held
  if (chopping) chop(now, fight)
  now.arms.forEach((arm, index) => {
    now.arms[index] = moveArm(now, arm, chopping)
  })
  moveHead(now, fight)

  const shot = helm.shot ?? fight.shot
  const marked = helm.mark ?? fight.marked
  let { chargesLeft, chargesUsed } = fight
  const fired: Ball[] = []
  if (helm.fire && !chopping && now.us.reload[helm.fire] === 0) {
    const side = helm.fire
    const guns = Math.min(gunsOn(now.us.cannons, side), Math.max(0, chargesLeft))
    const seen = { ...fight, us: now.us, arms: now.arms, head: now.head, marked }
    // With nothing in the arc the guns go off square to the beam, and the balls fall in the sea.
    const target =
      krakenTarget(seen, side, shot)?.at ?? headMark({ ...now.head, x: Infinity, y: Infinity })
    if (guns > 0) {
      const damage = BASE_BALL * fight.prowess.gunnery
      fired.push(
        ...broadside(now.us, side, target, guns, damage, 'us', shot, fight.prowess.spread, rng),
      )
      chargesLeft -= guns
      chargesUsed += guns
      const reload = reloadTime(now.us) * fight.prowess.reload
      now.us = { ...now.us, reload: { ...now.us.reload, [side]: reload } }
      now.flashes.push(...smokeOf(now.us, side, time))
    }
  }
  const balls = flyBalls(now, [...fight.balls, ...fired])

  const lairWay = distance(fight.lair, now.us)
  const step = lairWay > 0 ? Math.min(1, (LAIR.follows * dt) / lairWay) : 0
  const next: KrakenFight = {
    ...fight,
    time,
    us: now.us,
    arms: now.arms,
    head: now.head,
    headTurns: now.headTurns,
    lair: {
      x: fight.lair.x + (now.us.x - fight.lair.x) * step,
      y: fight.lair.y + (now.us.y - fight.lair.y) * step,
    },
    balls,
    flashes: now.flashes,
    shot,
    chargesLeft,
    chargesUsed,
    chopping,
    marked: now.arms.some((arm) => arm.id === marked && canBeHit(arm)) ? marked : undefined,
    lost: now.lost,
    news: now.news.slice(-NEWS_KEPT),
  }
  const end = endOf(next)
  return end ? { ...next, end, chopping: false } : next
}

const endOf = (fight: KrakenFight): KrakenEnd | undefined => {
  const { us, head } = fight
  if (head.state === 'dying') return 'slain'
  if (us.hull <= us.maxHull * BEATEN_HULL || us.sailors <= us.mustered * BEATEN_CREW)
    return 'beaten'
  if (!grippingArm(fight) && distance(fight.lair, us) > LAIR.radius) return 'escaped'
  if (fight.time >= KRAKEN_SECONDS) return 'escaped'
  return undefined
}

/** How near the ship is to getting clear, 0 to 1, once she is well on the way. */
export const clearing = (fight: KrakenFight): number | undefined => {
  const share = distance(fight.lair, fight.us) / LAIR.radius
  return share < LAIR.warns ? undefined : clamp((share - LAIR.warns) / (1 - LAIR.warns), 0, 1)
}

const hurt = (now: Moment, by: { hull?: number; rigging?: number; men?: number }): number => {
  const { us } = now
  const men = Math.min(us.sailors, Math.ceil((by.men ?? 0) * us.mustered * now.prowess.losses))
  now.us = {
    ...us,
    hull: Math.max(1, us.hull - (by.hull ?? 0) * us.maxHull),
    rigging: Math.max(0, us.rigging - (by.rigging ?? 0)),
    sailors: us.sailors - men,
  }
  now.lost += men
  return men
}

/** The axes: more men aboard cut faster, a drilled boarding crew faster still. */
const chop = (now: Moment, fight: KrakenFight): void => {
  const target = grippingArm(fight)
  if (!target) return
  const hands = clamp(fight.us.sailors / Math.max(1, fight.us.mustered), 0.5, 1)
  const cut = (fight.armHealth / CHOP_SECONDS) * hands * fight.prowess.boarding * now.dt
  now.arms = now.arms.map((arm) =>
    arm.id === target.id ? { ...arm, health: arm.health - cut } : arm,
  )
}

const begin = (arm: Arm, state: ArmState, time: number, seconds: number): Arm => ({
  ...arm,
  state,
  since: time,
  until: time + seconds,
})

/** Where the ship will be in so many seconds, as she goes now. */
const ahead = (ship: Vessel, seconds: number): { x: number; y: number } => ({
  x: ship.x + Math.cos(ship.heading) * ship.speed * seconds,
  y: ship.y + Math.sin(ship.heading) * ship.speed * seconds,
})

/** Off either beam or the bow of where she will be, so an arm rarely comes up astern where no gun bears. */
const risingPlace = (now: Moment): { x: number; y: number } => {
  const { us, rng } = now
  const at = ahead(us, ARM_SECONDS.rising + 1.5)
  const side = rng() < 0.5 ? -1 : 1
  const bearing = us.heading + side * (0.45 + rng() * 1.4)
  const off = between(rng, RISE_AT)
  return { x: at.x + Math.cos(bearing) * off, y: at.y + Math.sin(bearing) * off }
}

const severed = (now: Moment, arm: Arm): Arm => {
  now.news.push({ kind: 'severed', at: now.time })
  return begin({ ...arm, health: 0 }, 'severed', now.time, ARM_SECONDS.severed)
}

/** One arm's moment: what it does next once it is done with what it was doing. */
const moveArm = (now: Moment, arm: Arm, chopping: boolean): Arm => {
  const { time, rng, us } = now
  if (arm.state === 'gone') return arm
  if (arm.health <= 0 && arm.state !== 'severed') return severed(now, arm)
  if (arm.state === 'grip') return holdOn(now, arm, chopping)
  // An arm that stands watches the ship; one about to strike has chosen its strip of water.
  const watching = arm.state === 'up' || arm.state === 'rising' || arm.state === 'reaching'
  const turned = watching ? { ...arm, aim: bearingTo(arm, us) } : arm
  if (time < arm.until) return turned
  switch (arm.state) {
    case 'below': {
      const about = now.arms.filter(
        ({ state }) => !['below', 'severed', 'gone'].includes(state),
      ).length
      const lost = now.arms.filter(({ health }) => health <= 0).length
      const most = ARMS_AT_ONCE + Math.floor(lost / LOST_PER_EXTRA_ARM)
      // While the head is up the arms mostly gather about it.
      if (about >= (now.head.state === 'below' ? most : 2)) return { ...arm, until: time + 0.5 }
      const place = risingPlace(now)
      return begin(
        { ...arm, ...place, aim: bearingTo(place, us) },
        'rising',
        time,
        ARM_SECONDS.rising,
      )
    }
    case 'rising':
      return begin(turned, 'up', time, between(rng, ARM_SECONDS.up))
    case 'up': {
      const off = distance(arm, us)
      if (off > LEFT_BEHIND) return begin(turned, 'diving', time, ARM_SECONDS.diving)
      const gripping = now.arms.filter(
        ({ state }) => state === 'grip' || state === 'reaching',
      ).length
      if (off < GRAB_REACH && gripping < GRIPS_AT_ONCE && rng() < GRAB_CHANCE)
        return begin(turned, 'reaching', time, ARM_SECONDS.reaching)
      const at = ahead(us, ARM_SECONDS.rearing * 0.75)
      // No blow falls on a ship held fast: she could not sail clear of it.
      if (gripping === 0 && distance(arm, at) < ARM_LENGTH)
        return begin({ ...arm, aim: bearingTo(arm, at) }, 'rearing', time, ARM_SECONDS.rearing)
      return begin(turned, 'up', time, ARM_SECONDS.up.min * 0.5)
    }
    case 'rearing':
      return begin(arm, 'slam', time, ARM_SECONDS.slam)
    case 'slam': {
      if (isUnderBlow(arm, us)) {
        const men = hurt(now, SLAM)
        now.news.push({ kind: 'slam', at: time, men })
      } else now.news.push({ kind: 'missed', at: time })
      return begin(arm, 'down', time, ARM_SECONDS.down)
    }
    case 'down':
      return begin(arm, rng() < 0.5 ? 'up' : 'diving', time, ARM_SECONDS.diving)
    case 'reaching': {
      if (distance(arm, us) > GRAB_REACH)
        return begin(turned, 'up', time, between(rng, ARM_SECONDS.up))
      const dx = arm.x - us.x
      const dy = arm.y - us.y
      const along = dx * Math.cos(us.heading) + dy * Math.sin(us.heading)
      const across = -dx * Math.sin(us.heading) + dy * Math.cos(us.heading)
      const others = now.arms.flatMap(({ state, hold }) =>
        state === 'grip' && hold ? [hold.along] : [],
      )
      const most = us.length * 0.24
      const wanted = clamp(along, -most, most)
      // Two arms never lie over each other: the second takes the other end of the ship.
      const place = others.some((taken) => Math.abs(taken - wanted) < most)
        ? (others[0] ?? 0) > 0
          ? -most
          : most
        : wanted
      const hold = { along: place, side: across < 0 ? ('port' as const) : ('starboard' as const) }
      now.news.push({ kind: 'seized', at: time })
      return begin({ ...turned, hold }, 'grip', time, GRIP_SECONDS)
    }
    case 'diving':
      return begin(arm, 'below', time, between(rng, ARM_SECONDS.below))
    case 'severed':
      return begin(arm, 'gone', time, 0)
  }
}

/** An arm round the hull: it crushes her, sweeps the deck, and in the end tears loose. */
const holdOn = (now: Moment, arm: Arm, chopping: boolean): Arm => {
  const { time, dt, us } = now
  hurt(now, { hull: CRUSH * dt })
  const beat = (at: number) => Math.floor((at - arm.since) / LASH.every)
  if (beat(time) > beat(time - dt) && time - dt > arm.since) {
    const men = chopping ? hurt(now, { men: LASH.men }) : 0
    now.news.push(chopping ? { kind: 'swept', at: time, men } : { kind: 'ducked', at: time })
  }
  // The root goes with the ship while the arm holds her.
  const side = arm.hold?.side === 'port' ? -1 : 1
  const root = onShip(us, arm.hold?.along ?? 0, side * (us.beam / 2 + 9))
  const held = { ...arm, ...root, aim: bearingTo(root, us) }
  if (time < arm.until) return held
  hurt(now, { rigging: TORN_RIGGING })
  now.news.push({ kind: 'torn', at: time })
  return begin(held, 'diving', time, ARM_SECONDS.diving)
}

const beginHead = (head: Head, state: HeadState, time: number, seconds: number): Head => ({
  ...head,
  state,
  since: time,
  until: time + seconds,
})

/** The head: up after every couple of arms lost, drawing the sea towards its beak. */
const moveHead = (now: Moment, fight: KrakenFight): void => {
  const { time, dt, rng } = now
  const { head } = now
  const lost = now.arms.filter(({ health }) => health <= 0).length
  if (head.state === 'up' || head.state === 'rising') {
    const off = distance(head, now.us)
    if (off < MAELSTROM.reach && !now.arms.some(({ state }) => state === 'grip')) {
      const bearing = bearingTo(now.us, head)
      const pull = MAELSTROM.pull * dt * Math.min(1, off / BITE.reach - 0.6)
      now.us = {
        ...now.us,
        x: now.us.x + Math.cos(bearing) * pull,
        y: now.us.y + Math.sin(bearing) * pull,
      }
    }
    if (head.state === 'up' && off < BITE.reach && time - head.bitAt > BITE.every) {
      const men = hurt(now, BITE)
      now.news.push({ kind: 'bitten', at: time, men })
      now.head = { ...head, bitAt: time }
    }
  }
  if (time < head.until) return
  switch (head.state) {
    case 'below': {
      // Once for every couple of arms lost; with no arms left it keeps coming up.
      const due = lost >= ARMS || fight.headTurns < Math.floor(lost / LOST_PER_HEAD)
      if (!due) return
      const { us } = now
      const at = ahead(us, HEAD_SECONDS.rising)
      const bearing = us.heading + (rng() < 0.5 ? -1 : 1) * (0.9 + rng() * 0.6)
      const place = {
        x: at.x + Math.cos(bearing) * HEAD_RISES_AT,
        y: at.y + Math.sin(bearing) * HEAD_RISES_AT,
      }
      now.headTurns = fight.headTurns + 1
      now.news.push({ kind: 'surfaced', at: time })
      now.head = beginHead({ ...head, ...place }, 'rising', time, HEAD_SECONDS.rising)
      return
    }
    case 'rising':
      now.head = beginHead(head, 'up', time, HEAD_SECONDS.up)
      return
    case 'up':
      now.head = beginHead(head, 'diving', time, HEAD_SECONDS.diving)
      return
    case 'diving':
      now.head = beginHead(head, 'below', time, HEAD_SECONDS.below)
      return
    case 'dying':
      return
  }
}

/** The balls in the air: into an arm, into the head, or into the sea. */
const flyBalls = (now: Moment, balls: readonly Ball[]): Ball[] => {
  const { time, dt } = now
  const flying: Ball[] = []
  for (const ball of balls) {
    if (ball.wait > 0) {
      flying.push({ ...ball, wait: Math.max(0, ball.wait - dt) })
      continue
    }
    const x = ball.x + ball.vx * dt
    const y = ball.y + ball.vy * dt
    const left = ball.left - Math.hypot(ball.vx, ball.vy) * dt
    const kind: KrakenShot = ball.shot === 'chain' ? 'chain' : 'round'
    const { head } = now
    if ((head.state === 'up' || head.state === 'rising') && distance(head, { x, y }) < HEAD_WIDTH) {
      now.flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
      const health = Math.max(0, head.health - ball.damage * SHOT_ON_HEAD[kind])
      now.head =
        health > 0 ? { ...head, health } : beginHead({ ...head, health }, 'dying', time, Infinity)
      continue
    }
    const struck = now.arms.findIndex((arm) => {
      if (!canBeHit(arm) || arm.health <= 0) return false
      return arm.state === 'down' || arm.state === 'slam'
        ? onStrip(arm, x, y, ARM_WIDTH)
        : distance(arm, { x, y }) < ARM_WIDTH
    })
    const arm = now.arms[struck]
    if (arm) {
      now.flashes.push({ kind: 'hit', x, y, born: time, shot: ball.shot })
      const health = arm.health - ball.damage * SHOT_ON_ARM[kind]
      now.arms[struck] = health > 0 ? { ...arm, health } : severed(now, arm)
      continue
    }
    if (left <= 0) {
      now.flashes.push({ kind: 'splash', x, y, born: time })
      continue
    }
    flying.push({ ...ball, x, y, left })
  }
  return flying
}

/** True when anything lies in this broadside's arc. */
export const krakenAimed = (fight: KrakenFight): Record<Broadside, boolean> => ({
  port: krakenTarget(fight, BROADSIDES[0]) !== undefined,
  starboard: krakenTarget(fight, BROADSIDES[1]) !== undefined,
})
