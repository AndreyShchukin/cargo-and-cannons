import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import { foeShip, type LiveBattle, type Vessel } from '../../../engine/liveBattle.ts'
import type { Puffs, Rgb } from './puffs.ts'

/**
 * The men fighting on the decks while the ships are lashed together: little
 * figures in our colours and theirs, packed behind the front the engine
 * keeps, rushing, standing in line, firing muskets or falling back as their
 * captain orders. A man who falls stays down a while. The figures only show
 * what the battle already decided; the scene keeps their places between
 * frames so they run rather than jump.
 */
export type DeckCrews = {
  group: Group
  update: (frame: CrewFrame) => void
  /** The foe man nearest this screen point, as a sea point, or undefined when none is close. */
  pick: (x: number, y: number) => { x: number; y: number } | undefined
  dispose: () => void
}

/** How the crews stand in a beat of the fight: rushing, holding, firing, falling back. */
export type DeckOrder = 'press' | 'hold' | 'volley' | 'withdraw'

/**
 * The fight as the figures show it. The turn-based deck battle hands nothing
 * here yet: until the figures learn to stand on its squares (step 2) the
 * decks show no men, and the board is drawn over the sea instead.
 */
export type CrewFight = {
  by: 'us' | 'them'
  with: number
  front: number
  ourMen: number
  order: DeckOrder
  last?: { at: number; won: 'us' | 'them' | 'even'; ours: DeckOrder; theirs: DeckOrder } | undefined
  shot?: { at: number; hit: boolean; x: number; y: number } | undefined
}

export type CrewFrame = {
  battle: LiveBattle
  fight?: CrewFight | undefined
  /** Deck heights by ship: ours first, then the foe's ships in order. */
  decks: readonly number[]
  smoke: Puffs
  glow: Puffs
  project: (x: number, up: number, y: number) => { x: number; y: number }
}

/** Most figures a side shows; a bigger crew has each stand for several men. */
const MOST_FIGURES = 26
const SLOTS = MOST_FIGURES * 2 + 40
/** How tall a man stands, in sea yards: taller than life, so he reads at this distance. */
const HEIGHT = 4.7
/** Seconds a fallen man lies on deck before he is carried off. */
const LIES = 5
/** How close, in screen pixels, a tap must come to a foe to aim at him. */
const PICK_PIXELS = 34

/**
 * How each crew dresses: ours in slate coats, dark breeches and black hats;
 * theirs in brick jackets, loose pale trousers and pale head-cloths. Every
 * third man wears his own colour of coat, so a crowd is not all one block.
 */
const DRESS = {
  us: {
    coats: [new Color('#3d4a50'), new Color('#3d4a50'), new Color('#4d5a4a')],
    breeches: new Color('#2a2622'),
    belt: new Color('#b08a3e'),
    hat: new Color('#1f1c1a'),
  },
  them: {
    coats: [new Color('#8a3a1e'), new Color('#8a3a1e'), new Color('#6e4a2a')],
    breeches: new Color('#d9cfb8'),
    belt: new Color('#3a2418'),
    hat: new Color('#e6dcc4'),
  },
} as const
const SKIN_TONE = new Color('#c4936a')
const SKIN = [SKIN_TONE, new Color('#a87650'), new Color('#d6a77e')]
const STEEL = new Color('#d4d2ca')
const BRASS = new Color('#b8933f')
const STOCK = new Color('#5a3a1c')
const BOOT = new Color('#1c1814')

/** What a man is doing, for how he holds himself. */
type Pose = 'fight' | 'musket' | 'stand' | 'down'

const SMOKE: Rgb = [0.92, 0.9, 0.85]
const FIRE: Rgb = [1, 0.75, 0.38]
const SPARK: Rgb = [1, 0.92, 0.7]

type Side = 'us' | 'them'

type Figure = {
  side: Side
  slot: number
  phase: number
  x: number
  y: number
  /** When he fell, or undefined while he fights. */
  fell?: number
  /** Which way he faces, radians in the sea plane. */
  facing: number
  /** How far his legs have walked, for the swing of his stride. */
  stride: number
  /** How fast he is moving now, 0 standing to 1 running. */
  pace: number
}

/** Men in a rank and how far back each rank stands, by order: a wedge to rush, a long line to hold. */
const FORMATION: Record<DeckOrder, { perRank: number; spread: number; flare: number }> = {
  press: { perRank: 5, spread: 0.6, flare: 0.1 },
  hold: { perRank: 8, spread: 0.95, flare: 0 },
  volley: { perRank: 7, spread: 0.85, flare: 0 },
  withdraw: { perRank: 5, spread: 0.6, flare: 0.05 },
}
const RANK_DEPTH = 0.17

const hash = (n: number): number => {
  const h = Math.sin(n * 78.233) * 43758.5453
  return h - Math.floor(h)
}

export const createDeckCrews = (): DeckCrews => {
  const group = new Group()
  // Three shapes make every part: cylinders for legs, arms, body and hats; spheres for heads; boxes for steel and wood.
  const cylinderGeometry = new CylinderGeometry(1, 1, 1, 8)
  const sphereGeometry = new SphereGeometry(1, 10, 8)
  const boxGeometry = new BoxGeometry(1, 1, 1)
  const material = new MeshLambertMaterial()
  const cylinders = new InstancedMesh(cylinderGeometry, material, SLOTS * 9)
  const spheres = new InstancedMesh(sphereGeometry, material, SLOTS * 3)
  const boxes = new InstancedMesh(boxGeometry, material, SLOTS * 3)
  const meshes = [cylinders, spheres, boxes]
  for (const mesh of meshes) {
    mesh.frustumCulled = false
    mesh.count = 0
    group.add(mesh)
  }
  const counts = { cylinders: 0, spheres: 0, boxes: 0 }

  let figures: Figure[] = []
  /** Men each figure stands for, per side, fixed as the fight begins. */
  let menPer = { us: 1, them: 1 }
  let fightKey: string | undefined
  let shownFront = 0
  let lastTime = 0
  let seenShot: number | undefined
  let foeScreen: { x: number; y: number; sx: number; sy: number }[] = []

  const begin = (fight: CrewFight, ourMen: number, theirMen: number) => {
    menPer = {
      us: Math.max(1, Math.ceil(ourMen / MOST_FIGURES)),
      them: Math.max(1, Math.ceil(theirMen / MOST_FIGURES)),
    }
    const made = (side: Side, count: number): Figure[] =>
      Array.from({ length: count }, (_, slot) => ({
        side,
        slot,
        phase: hash(slot * 3.1 + (side === 'us' ? 0 : 50)) * Math.PI * 2,
        x: Number.NaN,
        y: Number.NaN,
        facing: 0,
        stride: 0,
        pace: 0,
      }))
    figures = [
      ...made('us', Math.ceil(ourMen / menPer.us)),
      ...made('them', Math.ceil(theirMen / menPer.them)),
    ]
    shownFront = fight.front
    seenShot = fight.shot?.at
  }

  const update = ({ battle, fight, decks, smoke, glow, project }: CrewFrame) => {
    const time = battle.time
    const dt = Math.max(0, Math.min(0.1, time - lastTime))
    lastTime = time
    if (!fight) {
      fightKey = undefined
      figures = []
      for (const mesh of meshes) mesh.count = 0
      foeScreen = []
      return
    }
    const them = foeShip(battle, fight.with)
    const key = `${fight.by}:${fight.with}:${battle.lastBoarding?.at ?? -1}`
    if (key !== fightKey) {
      fightKey = key
      begin(fight, fight.ourMen, them.sailors)
    }

    const geometry = deckGeometry(battle.us, them)
    shownFront += (fight.front - shownFront) * Math.min(1, dt * 2.5)

    // Men who fell: the captain's pistol takes the foe he aimed at, the rest fall where the fight is hottest.
    const shot = fight.shot
    if (shot && shot.at !== seenShot) {
      seenShot = shot.at
      if (shot.hit) fell('them', time, { x: shot.x, y: shot.y })
    }
    const standing = (side: Side) => figures.filter((f) => f.side === side && f.fell === undefined).length
    while (standing('us') > Math.ceil(fight.ourMen / menPer.us)) fell('us', time)
    while (standing('them') > Math.ceil(Math.max(0, them.sailors) / menPer.them)) fell('them', time)
    figures = figures.filter((f) => f.fell === undefined || time - f.fell < LIES + 1)

    const last = fight.last && time - fight.last.at < 0.7 ? fight.last : undefined
    const orders: Record<Side, DeckOrder> = {
      us: fight.order,
      // Their men show what they did last, never what they are about to do: that is the lookout's guess.
      them: fight.last?.theirs ?? 'hold',
    }
    const ranks: Record<Side, number> = { us: 0, them: 0 }
    counts.cylinders = 0
    counts.spheres = 0
    counts.boxes = 0
    foeScreen = []
    for (const figure of figures) {
      const side = figure.side
      const dir = side === 'us' ? 1 : -1
      if (figure.fell === undefined) {
        const order = orders[side]
        const form = FORMATION[order]
        const index = ranks[side]++
        const rank = Math.floor(index / form.perRank)
        const file = index % form.perRank
        const lunge = rank === 0 ? Math.sin(time * 8 + figure.phase) * 0.035 : 0
        const surge = last && last.won === side && rank < 2 ? 0.05 : 0
        const backing = order === 'withdraw' ? 0.25 : 0
        const p = clampP(shownFront - dir * (0.05 + rank * RANK_DEPTH + backing - lunge - surge))
        const lateral = ((file + 0.5) / form.perRank) * 2 - 1
        const spread = form.spread + rank * form.flare
        const at = geometry.point(p, lateral * spread + (hash(index + 7) - 0.5) * 0.08)
        if (Number.isNaN(figure.x)) {
          figure.x = at.x
          figure.y = at.y
        } else {
          const ease = Math.min(1, dt * (order === 'press' ? 5 : 3.5))
          const dx = (at.x - figure.x) * ease
          const dy = (at.y - figure.y) * ease
          figure.x += dx
          figure.y += dy
          const moved = Math.hypot(dx, dy)
          figure.stride += moved * 1.4
          const pace = dt > 0 ? Math.min(1, moved / dt / 6) : 0
          figure.pace += (pace - figure.pace) * Math.min(1, dt * 8)
        }
        figure.facing = geometry.across + (dir > 0 ? 0 : Math.PI)
        const deck = deckAt(p, decks, fight.with)
        const fighting = rank === 0
        const aiming = order === 'volley' && rank < 2
        place(figure, deck, time, aiming ? 'musket' : fighting ? 'fight' : 'stand')
        // A volley: smoke and fire along the two front ranks.
        if (last && rank < 2 && (side === 'us' ? last.ours : last.theirs) === 'volley') {
          const age = (time - last.at) / 0.7
          const fx = figure.x + Math.cos(figure.facing) * 2.5
          const fy = figure.y + Math.sin(figure.facing) * 2.5
          smoke.push(fx, deck + 3.2 + age * 3, fy, 3 + age * 7, SMOKE, 0.75 * (1 - age))
          if (age < 0.25) glow.push(fx, deck + 3.2, fy, 2.2, FIRE, 1 - age * 4)
        }
        // Steel on steel where the front ranks meet.
        if (fighting && side === 'us' && hash(Math.floor(time * 6) + figure.slot) > 0.86) {
          const tip = geometry.point(shownFront, lateral * spread)
          glow.push(tip.x, deck + 3, tip.y, 1.4, SPARK, 0.9)
        }
        if (side === 'them') {
          const screen = project(figure.x, deck + HEIGHT * 0.6, figure.y)
          foeScreen.push({ x: figure.x, y: figure.y, sx: screen.x, sy: screen.y })
        }
      } else {
        const deck = deckAt(geometry.toP(figure.x, figure.y), decks, fight.with)
        place(figure, deck, time, 'down')
      }
    }

    // The captain's pistol: a flash on our quarterdeck and a puff where the ball struck.
    if (shot && time - shot.at < 0.6) {
      const age = (time - shot.at) / 0.6
      const from = geometry.captain
      glow.push(from.x, (decks[0] ?? 3) + 4, from.y, 2.4, FIRE, 1 - age)
      smoke.push(from.x, (decks[0] ?? 3) + 4 + age * 2, from.y, 2 + age * 4, SMOKE, 0.7 * (1 - age))
      if (shot.hit) glow.push(shot.x, deckAt(0.5, decks, fight.with) + 3, shot.y, 1.6, SPARK, 1 - age)
    }

    cylinders.count = counts.cylinders
    spheres.count = counts.spheres
    boxes.count = counts.boxes
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  /** The figure of one side who falls: the one nearest the aim, or a man in the front rank. */
  const fell = (side: Side, time: number, near?: { x: number; y: number }) => {
    const standing = figures.filter((f) => f.side === side && f.fell === undefined)
    if (standing.length === 0) return
    let pickedFigure = standing[Math.floor(hash(time * 13.7) * Math.min(4, standing.length))]
    if (near) {
      let best = Number.POSITIVE_INFINITY
      for (const f of standing) {
        const d = Math.hypot(f.x - near.x, f.y - near.y)
        if (d < best) {
          best = d
          pickedFigure = f
        }
      }
    }
    if (pickedFigure) pickedFigure.fell = time
  }

  const root = new Matrix4()
  const frame = new Matrix4()
  const part = new Matrix4()
  const turn = new Quaternion()
  const euler = new Euler(0, 0, 0, 'YXZ')
  const at = new Vector3()
  const size = new Vector3()
  const NO_TURN = new Quaternion()

  /** One part into the buffers: `local` placed on the man's frame, `shape` stretched to size. */
  const put = (
    mesh: 'cylinders' | 'spheres' | 'boxes',
    base: Matrix4,
    offset: readonly [number, number, number],
    scale: readonly [number, number, number],
    color: Color,
  ) => {
    const target = mesh === 'cylinders' ? cylinders : mesh === 'spheres' ? spheres : boxes
    const n = counts[mesh]
    if (n >= target.instanceMatrix.count) return
    part.compose(at.set(...offset), NO_TURN, size.set(...scale))
    part.premultiply(base)
    target.setMatrixAt(n, part)
    target.setColorAt(n, color)
    counts[mesh] = n + 1
  }

  /** A limb hung from a joint: turned forward by `swing` (radians), `side` out from the body. */
  const limb = (base: Matrix4, joint: readonly [number, number, number], swing: number, side: number) => {
    euler.set(-swing, 0, side)
    turn.setFromEuler(euler)
    frame.compose(at.set(...joint), turn, size.set(1, 1, 1))
    return frame.clone().premultiply(base)
  }

  /**
   * Lays one man into the buffers: legs that stride as he runs, a body with a
   * belt, arms that swing a cutlass or level a musket, a head and a hat. A man
   * who falls goes over backwards from his heels and is carried off later.
   */
  const place = (figure: Figure, deck: number, time: number, pose: Pose) => {
    if (Number.isNaN(figure.x)) return
    const yaw = Math.atan2(Math.cos(figure.facing), Math.sin(figure.facing))
    const down = figure.fell === undefined ? 0 : Math.min(1, (time - figure.fell) / 0.45)
    const gone =
      figure.fell === undefined ? 0 : Math.max(0, Math.min(1, (time - figure.fell - LIES) / 1))
    const tilt = (down * Math.PI) / 2
    const bob = pose === 'down' ? 0 : Math.abs(Math.sin(time * 6 + figure.phase)) * 0.12 + figure.pace * 0.15
    const k = (HEIGHT / 4.7) * Math.max(0.01, 1 - gone)
    euler.set(-tilt, yaw, 0)
    turn.setFromEuler(euler)
    root.compose(at.set(figure.x, deck + bob - gone * 1.5, figure.y), turn, size.set(k, k, k))

    const dress = DRESS[figure.side]
    const coat = dress.coats[figure.slot % 3] ?? dress.coats[0]
    const skin = SKIN[figure.slot % 3] ?? SKIN_TONE

    // Legs: a stride when he runs, a fighting stance at the front.
    const walk = pose === 'down' ? 0 : Math.sin(figure.stride) * 0.7 * figure.pace
    const stance = pose === 'fight' ? 0.35 : 0
    for (const [x, swing] of [
      [-0.32, walk + stance],
      [0.32, -walk - stance * 0.6],
    ] as const) {
      const hip = limb(root, [x, 2.05, 0], swing, 0)
      put('cylinders', hip, [0, -0.9, 0], [0.24, 1.8, 0.24], dress.breeches)
      put('cylinders', hip, [0, -1.92, 0.08], [0.27, 0.32, 0.3], BOOT)
    }

    // Body, belt and head.
    const lean = pose === 'fight' ? 0.18 : pose === 'musket' ? 0.08 : 0
    euler.set(lean, 0, 0)
    turn.setFromEuler(euler)
    frame.compose(at.set(0, 2.0, 0), turn, size.set(1, 1, 1))
    const chest = frame.clone().premultiply(root)
    put('cylinders', chest, [0, 0.85, 0], [0.62, 1.7, 0.46], coat)
    put('cylinders', chest, [0, 0.12, 0], [0.66, 0.24, 0.5], dress.belt)
    put('spheres', chest, [0, 2.1, 0.05], [0.44, 0.48, 0.44], skin)
    if (figure.side === 'us') {
      // A broad-brimmed hat.
      put('cylinders', chest, [0, 2.45, 0.05], [0.82, 0.08, 0.82], dress.hat)
      put('cylinders', chest, [0, 2.66, 0.05], [0.42, 0.4, 0.42], dress.hat)
    } else {
      // A head-cloth wound round, its tail hanging behind.
      put('spheres', chest, [0, 2.3, 0.02], [0.5, 0.32, 0.5], dress.hat)
      put('boxes', chest, [0, 2.05, -0.48], [0.18, 0.5, 0.08], dress.hat)
    }

    // Arms: a cutlass hacking at the front, a musket levelled to fire, a blade held ready behind.
    const hack = Math.sin(time * 9 + figure.phase)
    const right =
      pose === 'fight' ? 1.7 + hack * 1.1 : pose === 'musket' ? 1.45 : pose === 'down' ? 0.2 : 0.9
    const left = pose === 'musket' ? 1.35 : pose === 'fight' ? 0.6 + hack * 0.2 : 0.25
    const shoulderR = limb(chest, [0.74, 1.55, 0], right, 0.12)
    const shoulderL = limb(chest, [-0.74, 1.55, 0], left, -0.12)
    put('cylinders', shoulderR, [0, -0.72, 0], [0.19, 1.45, 0.19], coat)
    put('cylinders', shoulderL, [0, -0.72, 0], [0.19, 1.45, 0.19], coat)
    put('spheres', shoulderR, [0, -1.5, 0], [0.2, 0.2, 0.2], skin)
    put('spheres', shoulderL, [0, -1.5, 0], [0.2, 0.2, 0.2], skin)
    if (pose === 'musket') {
      // The musket laid along the arms, stock at the shoulder, muzzle at the enemy.
      put('boxes', chest, [0.35, 1.45, 1.3], [0.16, 0.2, 2.6], STOCK)
      put('boxes', chest, [0.35, 1.52, 2.9], [0.1, 0.1, 1.2], STEEL)
    } else if (pose !== 'down') {
      // A cutlass in the right hand: guard, then a broad blade.
      put('boxes', shoulderR, [0, -1.55, 0.12], [0.45, 0.1, 0.18], BRASS)
      put('boxes', shoulderR, [0, -1.6, 0.95], [0.08, 0.26, 1.5], STEEL)
    }
  }

  const pick = (x: number, y: number) => {
    let best: { x: number; y: number } | undefined
    let bestD = PICK_PIXELS
    for (const f of foeScreen) {
      const d = Math.hypot(f.sx - x, f.sy - y)
      if (d < bestD) {
        bestD = d
        best = { x: f.x, y: f.y }
      }
    }
    return best
  }

  const dispose = () => {
    cylinderGeometry.dispose()
    sphereGeometry.dispose()
    boxGeometry.dispose()
    material.dispose()
    for (const mesh of meshes) mesh.dispose()
  }

  return { group, update, pick, dispose }
}

const clampP = (p: number): number => Math.max(-1, Math.min(1, p))

/** The deck under a point of the fight: ours behind the rail, theirs beyond it. */
const deckAt = (p: number, decks: readonly number[], foe: number): number => {
  const ours = decks[0] ?? 3
  const theirs = decks[foe + 1] ?? 3
  if (Math.abs(p) < 0.08) return Math.max(ours, theirs) + 0.6
  return (p < 0 ? ours : theirs) + 0.6
}

/**
 * The line of the fight across both decks: from our far rail (-1) through the
 * two rails where the hulls touch (0) to theirs (1), and sideways along the
 * ships' length.
 */
const deckGeometry = (us: Vessel, them: Vessel) => {
  const across = Math.atan2(them.y - us.y, them.x - us.x)
  const ux = Math.cos(across)
  const uy = Math.sin(across)
  const vx = Math.cos(us.heading)
  const vy = Math.sin(us.heading)
  const ourFar = { x: us.x - ux * us.beam * 0.4, y: us.y - uy * us.beam * 0.4 }
  const theirFar = { x: them.x + ux * them.beam * 0.4, y: them.y + uy * them.beam * 0.4 }
  const ourRail = { x: us.x + ux * us.beam * 0.5, y: us.y + uy * us.beam * 0.5 }
  const theirRail = { x: them.x - ux * them.beam * 0.5, y: them.y - uy * them.beam * 0.5 }
  const rail = { x: (ourRail.x + theirRail.x) / 2, y: (ourRail.y + theirRail.y) / 2 }
  const length = Math.min(us.length, them.length) * 0.42
  // The waist between the castles is a little aft of midships.
  const waist = -0.12
  const point = (p: number, lateral: number) => {
    const end = p < 0 ? ourFar : theirFar
    const k = Math.abs(p)
    return {
      x: rail.x + (end.x - rail.x) * k + vx * (lateral + waist) * length,
      y: rail.y + (end.y - rail.y) * k + vy * (lateral + waist) * length,
    }
  }
  /** Back from a sea point to where it lies on the line of the fight. */
  const toP = (x: number, y: number): number => {
    const along = (x - rail.x) * ux + (y - rail.y) * uy
    const reach = along < 0 ? Math.hypot(ourFar.x - rail.x, ourFar.y - rail.y) : Math.hypot(theirFar.x - rail.x, theirFar.y - rail.y)
    return clampP(reach > 0 ? along / reach : 0)
  }
  // The captain stands on our quarterdeck, aft of the fight.
  const captain = { x: us.x - vx * us.length * 0.32, y: us.y - vy * us.length * 0.32 }
  return { across, point, toP, captain }
}
