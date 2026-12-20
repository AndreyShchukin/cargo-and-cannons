import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
} from 'three'
import type { DeckOrder } from '../../../engine/deckFight.ts'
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

export type CrewFrame = {
  battle: LiveBattle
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
const HEIGHT = 4.2
/** Seconds a fallen man lies on deck before he is carried off. */
const LIES = 5
/** How close, in screen pixels, a tap must come to a foe to aim at him. */
const PICK_PIXELS = 34

const OUR_COAT = new Color('#3d4a50')
const OUR_SASH = new Color('#2c3438')
const THEIR_COAT = new Color('#8a3a1e')
const SKIN = new Color('#c4936a')
const STEEL = new Color('#c9c6bd')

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
  const bodyGeometry = new CylinderGeometry(0.62, 0.9, HEIGHT * 0.72, 7)
  const headGeometry = new SphereGeometry(0.62, 8, 6)
  const bladeGeometry = new BoxGeometry(0.22, 0.22, 2.6)
  const bodyMaterial = new MeshLambertMaterial()
  const headMaterial = new MeshLambertMaterial({ color: SKIN })
  const bladeMaterial = new MeshLambertMaterial({ color: STEEL })
  const bodies = new InstancedMesh(bodyGeometry, bodyMaterial, SLOTS)
  const heads = new InstancedMesh(headGeometry, headMaterial, SLOTS)
  const blades = new InstancedMesh(bladeGeometry, bladeMaterial, SLOTS)
  for (const mesh of [bodies, heads, blades]) {
    mesh.frustumCulled = false
    mesh.count = 0
    group.add(mesh)
  }
  const dummy = new Object3D()
  dummy.rotation.order = 'YXZ'

  let figures: Figure[] = []
  /** Men each figure stands for, per side, fixed as the fight begins. */
  let menPer = { us: 1, them: 1 }
  let fightKey: string | undefined
  let shownFront = 0
  let lastTime = 0
  let seenShot: number | undefined
  let foeScreen: { x: number; y: number; sx: number; sy: number }[] = []

  const begin = (battle: LiveBattle, ourMen: number, theirMen: number) => {
    const fight = battle.grapple
    if (!fight) return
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
      }))
    figures = [
      ...made('us', Math.ceil(ourMen / menPer.us)),
      ...made('them', Math.ceil(theirMen / menPer.them)),
    ]
    shownFront = fight.front
    seenShot = fight.shot?.at
  }

  const update = ({ battle, decks, smoke, glow, project }: CrewFrame) => {
    const fight = battle.grapple
    const time = battle.time
    const dt = Math.max(0, Math.min(0.1, time - lastTime))
    lastTime = time
    if (!fight) {
      fightKey = undefined
      figures = []
      bodies.count = 0
      heads.count = 0
      blades.count = 0
      foeScreen = []
      return
    }
    const them = foeShip(battle, fight.with)
    const key = `${fight.by}:${fight.with}:${battle.lastBoarding?.at ?? -1}`
    if (key !== fightKey) {
      fightKey = key
      begin(battle, fight.ourMen, them.sailors)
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
    let n = 0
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
          figure.x += (at.x - figure.x) * ease
          figure.y += (at.y - figure.y) * ease
        }
        figure.facing = geometry.across + (dir > 0 ? 0 : Math.PI)
        const deck = deckAt(p, decks, fight.with)
        const fighting = rank === 0
        n = place(n, figure, deck, time, fighting)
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
        n = place(n, figure, deck, time, false)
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

    bodies.count = n
    heads.count = n
    blades.count = n
    bodies.instanceMatrix.needsUpdate = true
    heads.instanceMatrix.needsUpdate = true
    blades.instanceMatrix.needsUpdate = true
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true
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

  /** Lays one figure's body, head and blade into the instance buffers. */
  const place = (n: number, figure: Figure, deck: number, time: number, fighting: boolean): number => {
    if (n >= SLOTS || Number.isNaN(figure.x)) return n
    const yaw = Math.atan2(Math.cos(figure.facing), Math.sin(figure.facing))
    const down = figure.fell === undefined ? 0 : Math.min(1, (time - figure.fell) / 0.45)
    const gone =
      figure.fell === undefined ? 0 : Math.max(0, Math.min(1, (time - figure.fell - LIES) / 1))
    const tilt = (down * Math.PI) / 2
    // He falls backwards, away from the enemy.
    const backX = -Math.cos(figure.facing)
    const backY = -Math.sin(figure.facing)
    const bob = figure.fell === undefined ? Math.abs(Math.sin(time * 6 + figure.phase)) * 0.25 : 0
    const sink = gone * 1.5
    const bodyHalf = HEIGHT * 0.36
    const reach = (h: number) => ({
      x: figure.x + backX * h * Math.sin(tilt),
      up: deck + bob - sink + h * Math.cos(tilt),
      y: figure.y + backY * h * Math.sin(tilt),
    })
    const scale = 1 - gone

    const body = reach(bodyHalf)
    dummy.position.set(body.x, body.up, body.y)
    dummy.rotation.set(-tilt, yaw, 0)
    dummy.scale.setScalar(Math.max(0.01, scale))
    dummy.updateMatrix()
    bodies.setMatrixAt(n, dummy.matrix)
    bodies.setColorAt(n, figure.side === 'us' ? (figure.slot % 3 === 0 ? OUR_SASH : OUR_COAT) : THEIR_COAT)

    const head = reach(HEIGHT * 0.86)
    dummy.position.set(head.x, head.up, head.y)
    dummy.updateMatrix()
    heads.setMatrixAt(n, dummy.matrix)

    // The blade: held up, swung at the enemy by the men in the front rank.
    const swing = fighting ? Math.sin(time * 9 + figure.phase) * 0.9 : 0.5
    const hand = reach(HEIGHT * 0.55)
    dummy.position.set(
      hand.x + Math.cos(figure.facing) * 1.1,
      hand.up + 0.4,
      hand.y + Math.sin(figure.facing) * 1.1,
    )
    dummy.rotation.set(-0.6 + swing - tilt, yaw, 0)
    dummy.updateMatrix()
    blades.setMatrixAt(n, dummy.matrix)
    return n + 1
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
    bodyGeometry.dispose()
    headGeometry.dispose()
    bladeGeometry.dispose()
    bodyMaterial.dispose()
    headMaterial.dispose()
    bladeMaterial.dispose()
    bodies.dispose()
    heads.dispose()
    blades.dispose()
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
