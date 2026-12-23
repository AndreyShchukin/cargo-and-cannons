import {
  BEDS,
  COURSES,
  PIER,
  SHOTS_EACH,
  TREMBLE,
  WIDEST_AIM,
  type AimGameId,
  type Course,
} from '../../data/aimGames.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/** A coin or a ball lying on the board. */
export type Disc = { x: number; z: number; side: Side }

/** `aim` in radians, to the right of straight ahead for the one who pushes; `power` from 0 to 1. */
export type Shot = { aim: number; power: number }

export type AimGame = {
  turn: Side
  /** Coins or balls sent so far, both sides together. */
  sent: number
  discs: readonly Disc[]
  /** Whose ball has gone through each gate; a gate holds only one. */
  gates: readonly (Side | null)[]
  /** The last shot as it really went and what lay on the board before it, to be shown again. */
  last?: { side: Side; shot: Shot; discs: readonly Disc[]; gates: readonly (Side | null)[] }
}

export const createAimGame = (id: AimGameId, first: Side): AimGame => ({
  turn: first,
  sent: 0,
  discs: [],
  gates: COURSES[id].arches.map(() => null),
})

const STEP = 1 / 120
/** Pictures are kept for every other step: sixty a second. */
const STEPS_PER_FRAME = 2
const LONGEST_RUN = 12 / STEP

type Body = Disc & { vx: number; vz: number; isGone: boolean }

/** Where every coin or ball is at one moment; `isGone` once it has left the board. */
export type RunFrame = readonly { x: number; z: number; isGone: boolean }[]

export type Run = {
  discs: Disc[]
  gates: (Side | null)[]
  /** Pictures of the run, the pushed one last in each; empty unless asked for. */
  frames: RunFrame[]
  /** Moments, in frames, at which something struck something. */
  knocks: number[]
}

const slowed = (body: Body, drag: number) => {
  const speed = Math.sqrt(body.vx * body.vx + body.vz * body.vz)
  const kept = speed <= drag * STEP ? 0 : 1 - (drag * STEP) / speed
  body.vx *= kept
  body.vz *= kept
}

/** Two equal weights meet: they trade the speed along the line between them. */
const collide = (a: Body, b: Body, reach: number, bounce: number): boolean => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const apart = Math.sqrt(dx * dx + dz * dz)
  if (apart >= reach || apart === 0) return false
  const nx = dx / apart
  const nz = dz / apart
  const overlap = (reach - apart) / 2
  a.x -= nx * overlap
  a.z -= nz * overlap
  b.x += nx * overlap
  b.z += nz * overlap
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
  if (closing <= 0) return false
  const push = (closing * (1 + bounce)) / 2
  a.vx -= push * nx
  a.vz -= push * nz
  b.vx += push * nx
  b.vz += push * nz
  return true
}

/** A ball against the end of a wooden pier, which does not give way. */
const strikePier = (ball: Body, x: number, course: Course): boolean => {
  const dx = ball.x - x
  const dz = ball.z - course.archZ
  const reach = course.radius + PIER / 2
  const apart = Math.sqrt(dx * dx + dz * dz)
  if (apart >= reach || apart === 0) return false
  const nx = dx / apart
  const nz = dz / apart
  ball.x = x + nx * reach
  ball.z = course.archZ + nz * reach
  const closing = ball.vx * nx + ball.vz * nz
  if (closing >= 0) return false
  ball.vx -= (1 + course.bounce) * closing * nx
  ball.vz -= (1 + course.bounce) * closing * nz
  return true
}

const meetGates = (ball: Body, gates: (Side | null)[], course: Course): boolean => {
  if (course.arches.length === 0 || ball.z > course.archZ + course.radius + PIER) return false
  let isStruck = false
  for (const [index, { x, half }] of course.arches.entries()) {
    isStruck = strikePier(ball, x - half - PIER / 2, course) || isStruck
    if (index === course.arches.length - 1)
      isStruck = strikePier(ball, x + half + PIER / 2, course) || isStruck
    if (Math.abs(ball.x - x) > half) continue
    // The ball already in the gate stops the next one like a wall.
    if (gates[index] && ball.z < course.archZ + course.radius) {
      ball.z = course.archZ + course.radius
      if (ball.vz < 0) {
        ball.vz *= -course.bounce
        isStruck = true
      }
    } else if (!gates[index] && ball.z <= course.archZ) {
      gates[index] = ball.side
      ball.isGone = true
    }
  }
  return isStruck
}

const meetSides = (body: Body, course: Course): boolean => {
  if (!course.hasRails) {
    if (Math.abs(body.x) > course.halfWidth || Math.abs(body.z) > course.startZ + 0.4)
      body.isGone = true
    return false
  }
  if (body.z > course.startZ + 0.3) body.isGone = true
  const limit = course.halfWidth - course.radius
  if (Math.abs(body.x) <= limit) return false
  const isOutbound = body.x * body.vx > 0
  body.x = Math.sign(body.x) * limit
  if (isOutbound) body.vx *= -course.bounce
  return isOutbound
}

const rounded = (value: number): number => Math.round(value * 1000) / 1000

/** Which way `side` faces along the board, and where he pushes from. */
export const startOf = (id: AimGameId, side: Side): { z: number; facing: 1 | -1 } => {
  const { startZ, isSharedEnd } = COURSES[id]
  return side === 'us' || isSharedEnd ? { z: startZ, facing: -1 } : { z: -startZ, facing: 1 }
}

type Board = Pick<AimGame, 'discs' | 'gates'>

/** Sends one coin or ball along the board and waits until everything lies still. */
export const runShot = (
  id: AimGameId,
  board: Board,
  side: Side,
  { aim, power }: Shot,
  isFilmed = false,
): Run => {
  const course: Course = COURSES[id]
  const { z, facing } = startOf(id, side)
  const speed = power * course.topSpeed
  const still = board.discs.map((disc): Body => ({ ...disc, vx: 0, vz: 0, isGone: false }))
  const pushed: Body = {
    x: 0,
    z,
    side,
    vx: -facing * Math.sin(aim) * speed,
    vz: facing * Math.cos(aim) * speed,
    isGone: false,
  }
  const bodies = [...still, pushed]
  const gates = [...board.gates]
  const frames: RunFrame[] = []
  const knocks: number[] = []
  for (let step = 0; step < LONGEST_RUN; step++) {
    if (isFilmed && step % STEPS_PER_FRAME === 0)
      frames.push(bodies.map((body) => ({ x: body.x, z: body.z, isGone: body.isGone })))
    let isStruck = false
    let isMoving = false
    for (const body of bodies) {
      if (body.isGone || (body.vx === 0 && body.vz === 0)) continue
      isMoving = true
      body.x += body.vx * STEP
      body.z += body.vz * STEP
      slowed(body, course.drag)
      isStruck = meetSides(body, course) || isStruck
      isStruck = meetGates(body, gates, course) || isStruck
    }
    if (!isMoving) break
    for (const [index, a] of bodies.entries()) {
      if (a.isGone) continue
      for (const b of bodies.slice(index + 1)) {
        if (b.isGone || (a.vx === 0 && a.vz === 0 && b.vx === 0 && b.vz === 0)) continue
        isStruck = collide(a, b, 2 * course.radius, course.bounce) || isStruck
      }
    }
    if (isStruck && isFilmed) knocks.push(Math.floor(step / STEPS_PER_FRAME))
  }
  return {
    discs: bodies
      .filter(
        (body) => !body.isGone && Math.abs(body.z) <= course.deadZ + (course.hasRails ? 1 : 0),
      )
      .filter((body) => body.z <= course.deadZ)
      .map((body) => ({ x: rounded(body.x), z: rounded(body.z), side: body.side })),
    gates,
    frames,
    knocks,
  }
}

/** What a coin lying here is worth: nothing if it touches a line. */
export const bedPoints = (z: number): number => {
  const { radius } = COURSES.shoveGroat
  const off = Math.abs(z)
  return (
    BEDS.find(({ from, to }) => (from === 0 || off - radius >= from) && off + radius <= to)
      ?.points ?? 0
  )
}

export const pointsOf = (id: AimGameId, { discs, gates }: Board, side: Side): number =>
  id === 'shoveGroat'
    ? discs.reduce((sum, disc) => sum + (disc.side === side ? bedPoints(disc.z) : 0), 0)
    : gates.reduce(
        (sum, owner, index) =>
          sum + (owner === side ? (COURSES.trouMadame.arches[index]?.points ?? 0) : 0),
        0,
      )

/** What each side still has to send. */
export const shotsLeft = ({ turn, sent }: AimGame, side: Side): number => {
  const left = 2 * SHOTS_EACH - sent
  return side === turn ? Math.ceil(left / 2) : Math.floor(left / 2)
}

export const aimWinner = (id: AimGameId, game: AimGame): Winner | undefined => {
  if (game.sent < 2 * SHOTS_EACH) return undefined
  const lead = pointsOf(id, game, 'us') - pointsOf(id, game, 'them')
  return lead > 0 ? 'us' : lead < 0 ? 'them' : 'draw'
}

/** A bell-shaped draw round zero, from three even ones. */
const waver = (random: Rng): number => (random() + random() + random() - 1.5) * 2

const strayed = (shot: Shot, by: { aim: number; power: number }, random: Rng): Shot => ({
  aim: shot.aim + waver(random) * by.aim,
  power: Math.max(0, Math.min(1, shot.power * (1 + waver(random) * by.power))),
})

/** A hard push is a wild one. */
const trembleAt = (power: number) => ({ aim: TREMBLE.aim * (0.5 + power), power: TREMBLE.power })

const isSensible = ({ aim, power }: Shot): boolean =>
  Number.isFinite(aim) && Math.abs(aim) <= WIDEST_AIM && power > 0 && power <= 1

/** The side to move pushes; its hand trembles a little. */
export const pushDisc = (
  id: AimGameId,
  game: AimGame,
  wanted: Shot,
  random: Rng,
): AimGame | undefined => {
  if (!isSensible(wanted) || aimWinner(id, game)) return undefined
  const { turn: side, discs, gates } = game
  const shot = strayed(wanted, trembleAt(wanted.power), random)
  const run = runShot(id, game, side, shot)
  return {
    turn: otherSide(side),
    sent: game.sent + 1,
    discs: run.discs,
    gates: run.gates,
    last: { side, shot, discs, gates },
  }
}

/** Powers worth trying: from just reaching the first strip or the gates to well past them. */
const USEFUL_POWER = { shoveGroat: [0.5, 0.75], trouMadame: [0.62, 0.8] } as const

/** The best of a few shots thought over, each imagined going slightly wrong as well. */
export const chooseShot = (
  id: AimGameId,
  game: AimGame,
  eyes: { aim: number; power: number; looks: number },
  random: Rng,
): Shot => {
  const [low, high] = USEFUL_POWER[id]
  const widest = id === 'shoveGroat' ? 0.3 : 0.44
  const worthOf = (shot: Shot): number =>
    [-1, 0, 1].reduce((sum, off) => {
      const imagined = {
        aim: shot.aim + off * TREMBLE.aim,
        power: shot.power * (1 + off * TREMBLE.power),
      }
      const after = runShot(id, game, game.turn, imagined)
      return sum + pointsOf(id, after, game.turn) - pointsOf(id, after, otherSide(game.turn))
    }, 0)
  let best: { shot: Shot; worth: number } | undefined
  for (let look = 0; look < eyes.looks; look++) {
    const shot = { aim: (random() * 2 - 1) * widest, power: low + random() * (high - low) }
    const worth = worthOf(shot)
    if (!best || worth > best.worth) best = { shot, worth }
  }
  const { aim, power } = strayed(best?.shot ?? { aim: 0, power: 0.65 }, eyes, random)
  return {
    aim: Math.max(-WIDEST_AIM, Math.min(WIDEST_AIM, aim)),
    power: Math.max(0.05, power),
  }
}
