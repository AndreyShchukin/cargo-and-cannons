import {
  BufferAttribute,
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { ARM_LENGTH, HEAD_SECONDS } from '../../../data/kraken.ts'
import { lashOf, type Arm, type Head } from '../../../engine/kraken.ts'
import type { Vessel } from '../../../engine/liveBattle.ts'
import { RINGS, SKIN, createSkin, createTentacle, mottle, type Tentacle } from './tentacle.ts'

/** The Kraken as it stands in the scene: eight arms, and the head with the arms that hang about it. */
export type KrakenBody = {
  group: Group
  update: (moment: BodyMoment) => void
  /** Where an arm's crook stands, for its bar and for a finger to find it. */
  crook: (id: number) => Vector3 | undefined
  dispose: () => void
}

export type BodyMoment = {
  arms: readonly Arm[]
  head: Head
  ship: Vessel
  deck: number
  time: number
  dt: number
}

const UP = new Vector3(0, 1, 0)
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
const ease = (v: number): number => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}

/** The slope of an arm at each point along it, radians up from the water, leaning towards where it aims. */
type Slope = (s: number) => number

/** The end of the arm rolled up: how far it has turned by `s`. */
const curl = (s: number, from: number, turn: number): number => {
  const t = clamp01((s - from) / (1 - from))
  return turn * t * t
}

const slopeOf = (arm: Arm, time: number): Slope => {
  const phase = arm.id * 1.9
  const sway = (s: number) => 0.17 * Math.sin(time * 1.5 + phase - s * 4.2) * (0.35 + s)
  if (arm.state === 'rearing') return (s) => 1.95 + 0.55 * s - curl(s, 0.68, 3.4) + sway(s) * 0.4
  if (arm.state === 'reaching')
    return (s) => 1.7 - 1.75 * s ** 1.2 - curl(s, 0.8, 1.2) + sway(s) * 0.6
  return (s) => 1.95 - 1.15 * s ** 1.4 - curl(s, 0.6, 4.6 + Math.sin(time * 0.9 + phase)) + sway(s)
}

type Curve = { points: Vector3[]; belly: Vector3[] }

const emptyCurve = (): Curve => ({
  points: Array.from({ length: RINGS }, () => new Vector3()),
  belly: Array.from({ length: RINGS }, () => new Vector3(0, 1, 0)),
})

const forward = new Vector3()
const sideways = new Vector3()

/** Lays a curve from a root along slopes in the upright plane that faces `aim`. */
const layBySlope = (
  curve: Curve,
  root: { x: number; y: number },
  aim: number,
  length: number,
  sunk: number,
  slope: Slope,
  drift: (s: number) => number,
): void => {
  forward.set(Math.cos(aim), 0, Math.sin(aim))
  sideways.set(-Math.sin(aim), 0, Math.cos(aim))
  let out = 0
  let up = -6 - sunk
  const step = length / (RINGS - 1)
  for (let ring = 0; ring < RINGS; ring++) {
    const s = ring / (RINGS - 1)
    const angle = slope(s)
    curve.points[ring]
      ?.set(root.x, up, root.y)
      .addScaledVector(forward, out)
      .addScaledVector(sideways, drift(s))
    curve.belly[ring]
      ?.copy(forward)
      .multiplyScalar(Math.sin(angle))
      .addScaledVector(UP, -Math.cos(angle))
    out += Math.cos(angle) * step
    up += Math.sin(angle) * step
  }
}

/** An arm struck down flat: it arches out of the sea and lies along the water. */
const layFlat = (curve: Curve, arm: Arm, time: number, sunk: number): void => {
  forward.set(Math.cos(arm.aim), 0, Math.sin(arm.aim))
  sideways.set(-Math.sin(arm.aim), 0, Math.cos(arm.aim))
  for (let ring = 0; ring < RINGS; ring++) {
    const s = ring / (RINGS - 1)
    const arch = 15 * Math.exp(-(((s - 0.13) / 0.11) ** 2))
    const wave = Math.sin(s * 9 - time * 3 + arm.id) * 3.5 * s
    curve.points[ring]
      ?.set(arm.x, 1.6 + arch - (s < 0.04 ? 8 : 0) - sunk, arm.y)
      .addScaledVector(forward, s * ARM_LENGTH * 0.96)
      .addScaledVector(sideways, wave)
    curve.belly[ring]?.set(0, -1, 0)
  }
}

/** An arm round the ship: up her side, over the deck, under the keel, and its tip free above the rail. */
const layAround = (curve: Curve, arm: Arm, ship: Vessel, deck: number, time: number): void => {
  const side = arm.hold?.side === 'port' ? -1 : 1
  const along = arm.hold?.along ?? 0
  const c = Math.cos(ship.heading)
  const s0 = Math.sin(ship.heading)
  const lash = lashOf(arm, time)
  // The tip draws back outboard as a warning, then comes down across the deck.
  const back = ease(lash / 0.75)
  const strike = ease((lash - 0.78) / 0.22)
  const lean = -0.15 + Math.sin(time * 1.7 + arm.id) * 0.16 - back * 0.55 + strike * 2.1
  const wrap = 0.62
  const middle = deck * 0.35
  const wide = ship.beam / 2 + 3.6
  const high = deck * 0.65 + 5.4
  const squeeze = 1 - 0.03 * Math.sin(time * 3)
  const put = (ring: number, x: number, up: number, z: number, nx: number, nz: number) => {
    // Ship's measure to the sea's: x along the keel, z out to starboard.
    curve.points[ring]?.set(ship.x + c * x - s0 * z, up, ship.y + s0 * x + c * z)
    curve.belly[ring]?.set(-s0 * nz, nx, c * nz)
  }
  let tipOut = 0
  let tipUp = 0
  for (let ring = 0; ring < RINGS; ring++) {
    const s = ring / (RINGS - 1)
    const round = -0.7 + (Math.min(s, wrap) / wrap) * (Math.PI * 2 + 0.75)
    const z = side * Math.cos(round) * wide * squeeze
    const up = middle + Math.sin(round) * high * squeeze
    const x = along + (s - 0.24) * 34
    if (s <= wrap) put(ring, x, up, z, -Math.sin(round), -side * Math.cos(round))
    else {
      const t = (s - wrap) / (1 - wrap)
      const angle = lean * Math.min(1, t * 1.6) + curl(t, 0.55, 1.6) * (1 - strike)
      const step = ARM_LENGTH / (RINGS - 1)
      tipOut += Math.sin(angle) * step
      tipUp += Math.cos(angle) * step
      put(ring, x, up + tipUp, z - side * tipOut, -Math.sin(angle), -side * Math.cos(angle))
    }
  }
}

/** How fast the shown arm follows the one it is becoming: a blow lands at once, the rest flows. */
const followRate = (arm: Arm): number => {
  if (arm.state === 'slam') return 16
  if (arm.state === 'down') return 18
  if (arm.state === 'grip') return 9
  return 5
}

const sunkOf = (arm: Arm, time: number): number => {
  const share = clamp01((time - arm.since) / Math.max(0.01, arm.until - arm.since))
  if (arm.state === 'rising') return (1 - ease(share)) * ARM_LENGTH
  if (arm.state === 'diving') return ease(share) * ARM_LENGTH
  if (arm.state === 'severed') return share ** 2 * 40
  return 0
}

const isShown = (arm: Arm): boolean => arm.state !== 'below' && arm.state !== 'gone'

/** Small arms about the head: this many, this long. */
const MANE = 7
const MANE_LENGTH = 62

const createHead = (skin: MeshPhongMaterial) => {
  const owned: (BufferGeometry | Material)[] = []
  const keep = <T extends BufferGeometry | Material>(thing: T): T => {
    owned.push(thing)
    return thing
  }
  const group = new Group()
  // The mantle: a ball drawn up and back into a long hood, with folds and warts.
  const mantle = keep(new SphereGeometry(1, 72, 54))
  const at = mantle.attributes.position
  const colour = new BufferAttribute(new Float32Array((at?.count ?? 0) * 3), 3)
  const ink = new Color()
  if (at) {
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i)
      const y = at.getY(i)
      const z = at.getZ(i)
      const turn = Math.atan2(z, x)
      const fold = 1 + 0.035 * Math.sin(turn * 7 + y * 5) + 0.03 * Math.sin(y * 13 + turn * 2)
      const wart = 1 + (mottle(Math.round(turn * 11), Math.round(y * 18)) - 0.5) * 0.05
      const lift = (y + 1) / 2
      // Narrow at the brow, full in the hood, pointed at the crown.
      const full = (0.72 + 0.5 * Math.sin(Math.min(1, lift * 1.05) * Math.PI * 0.85)) * fold * wart
      const crown = lift > 0.7 ? 1 - ((lift - 0.7) / 0.3) ** 2 * 0.22 : 1
      at.setXYZ(i, x * 19 * full * crown - lift ** 2 * 26, -10 + lift * 62, z * 19 * full * crown)
      ink.copy(SKIN.flank).lerp(SKIN.back, clamp01(lift * 1.6))
      const front = clamp01(x * 1.3) * (1 - lift)
      ink.lerp(SKIN.belly, front * 0.45)
      // Soft blotches that run round the hood without a seam.
      const blotch =
        Math.sin(x * 7 + Math.sin(y * 6 + z * 3) * 2) *
        Math.sin(z * 8 + y * 9 + Math.sin(x * 5) * 1.6)
      if (blotch > 0.15) ink.lerp(SKIN.spot, Math.min(0.75, (blotch - 0.15) * 1.7))
      else if (blotch < -0.6) ink.lerp(SKIN.belly, (-0.6 - blotch) * 0.9)
      colour.setXYZ(i, ink.r, ink.g, ink.b)
    }
  }
  mantle.setAttribute('color', colour)
  mantle.computeVertexNormals()
  group.add(new Mesh(mantle, skin))

  const ball = keep(new SphereGeometry(1, 24, 18))
  const lidShape = keep(new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5))
  const plain = keep(
    new MeshPhongMaterial({ color: SKIN.back, shininess: 46, specular: new Color('#7f8f8c') }),
  )
  const amber = keep(
    new MeshPhongMaterial({
      color: '#d9982f',
      emissive: new Color('#a8641a'),
      shininess: 120,
      specular: new Color('#fff3d0'),
    }),
  )
  const black = keep(new MeshBasicMaterial({ color: '#120d0a' }))
  const horn = keep(
    new MeshPhongMaterial({ color: '#3a2a20', shininess: 70, specular: new Color('#a09a88') }),
  )
  const lids: Mesh[] = []
  for (const side of [-1, 1]) {
    const socket = new Group()
    socket.position.set(11.5, 14, side * 11.5)
    socket.rotation.y = -side * 0.62
    const brow = new Mesh(ball, plain)
    brow.scale.set(5.6, 7.2, 7.2)
    brow.position.x = -1.6
    const eye = new Mesh(ball, amber)
    eye.scale.setScalar(5.4)
    // An octopus looks out through a bar lying level.
    const pupil = new Mesh(ball, black)
    pupil.scale.set(1.2, 1.25, 3.1)
    pupil.position.x = 4.75
    const lid = new Mesh(lidShape, plain)
    lid.scale.setScalar(6.1)
    lids.push(lid)
    socket.add(brow, eye, pupil, lid)
    group.add(socket)
  }
  const beak = new Mesh(keep(new ConeGeometry(5, 13, 16)), horn)
  beak.position.set(17, 0.5, 0)
  beak.rotation.z = -Math.PI / 2 - 0.35
  group.add(beak)

  return {
    group,
    /** 0 wide open, 1 shut. */
    blink: (shut: number) => {
      for (const lid of lids) lid.rotation.z = 0.55 - shut * 1.5
    },
    dispose: () => {
      for (const thing of owned) thing.dispose()
    },
  }
}

export const createKrakenBody = (count: number): KrakenBody => {
  const skin = createSkin()
  const group = new Group()
  const limbs = Array.from({ length: count }, (_, id) => ({
    tentacle: createTentacle(skin, 5.6, id),
    shown: emptyCurve(),
    fresh: true,
  }))
  const mane = Array.from({ length: MANE }, (_, i): { tentacle: Tentacle; curve: Curve } => ({
    tentacle: createTentacle(skin, 4.6, 40 + i),
    curve: emptyCurve(),
  }))
  const head = createHead(skin)
  group.add(
    ...limbs.map(({ tentacle }) => tentacle.group),
    ...mane.map(({ tentacle }) => tentacle.group),
    head.group,
  )
  const wanted = emptyCurve()

  const layArm = (arm: Arm, moment: BodyMoment): void => {
    const { time, ship, deck } = moment
    const sunk = sunkOf(arm, time)
    if (arm.state === 'grip') layAround(wanted, arm, ship, deck, time)
    else if (arm.state === 'slam' || arm.state === 'down') layFlat(wanted, arm, time, sunk)
    else if (arm.state === 'severed') layFlat(wanted, arm, time * 0.3, sunk)
    else {
      const drift = (s: number) => Math.sin(time * 1.1 + arm.id * 2.3 - s * 3) * 9 * s
      layBySlope(wanted, arm, arm.aim, ARM_LENGTH, sunk, slopeOf(arm, time), drift)
    }
  }

  const layHead = ({ head: at, ship, time }: BodyMoment): void => {
    const share = clamp01((time - at.since) / HEAD_SECONDS.rising)
    const visible = at.state !== 'below' && !(at.state === 'dying' && time - at.since > 5)
    head.group.visible = visible
    for (const { tentacle } of mane) tentacle.group.visible = visible
    if (!visible) return
    const down =
      at.state === 'rising'
        ? 1 - ease(share)
        : at.state === 'diving'
          ? ease(share)
          : at.state === 'dying'
            ? ease((time - at.since) / 4.5)
            : 0
    const facing = Math.atan2(ship.y - at.y, ship.x - at.x)
    head.group.position.set(at.x, 8 - down * 84 + Math.sin(time * 1.2) * 1.4, at.y)
    head.group.rotation.set(
      0,
      -facing,
      Math.sin(time * 0.8) * 0.05 + (at.state === 'dying' ? down * 0.8 : 0),
    )
    const breath = 1 + Math.sin(time * 2.1) * 0.018
    head.group.scale.set(breath, 1, breath)
    head.blink(at.state === 'dying' ? 1 : Math.sin(time * 0.7) > 0.985 ? 1 : 0)
    mane.forEach(({ tentacle, curve }, i) => {
      const spread = ((i + 0.5) / MANE - 0.5) * Math.PI * 1.9
      const aim = facing + spread
      const root = { x: at.x + Math.cos(aim) * 17, y: at.y + Math.sin(aim) * 17 }
      const beat = time * 1.3 + i * 2.1
      layBySlope(
        curve,
        root,
        aim,
        MANE_LENGTH,
        down * 70,
        (s) =>
          1.15 +
          Math.sin(beat) * 0.12 -
          1.5 * s +
          curl(s, 0.45, 4.4) +
          Math.sin(beat - s * 5) * 0.2,
        (s) => Math.sin(beat * 0.8 - s * 3) * 7 * s,
      )
      tentacle.bend(curve.points, curve.belly)
    })
  }

  return {
    group,
    update: (moment) => {
      for (const arm of moment.arms) {
        const limb = limbs[arm.id]
        if (!limb) continue
        const visible = isShown(arm)
        limb.tentacle.group.visible = visible
        if (!visible) {
          limb.fresh = true
          continue
        }
        layArm(arm, moment)
        const share = limb.fresh ? 1 : 1 - Math.exp(-moment.dt * followRate(arm))
        limb.fresh = false
        for (let ring = 0; ring < RINGS; ring++) {
          const point = wanted.points[ring]
          const belly = wanted.belly[ring]
          if (point) limb.shown.points[ring]?.lerp(point, share)
          if (belly) limb.shown.belly[ring]?.lerp(belly, share)
        }
        limb.tentacle.bend(limb.shown.points, limb.shown.belly)
      }
      layHead(moment)
    },
    crook: (id) => {
      const limb = limbs[id]
      return limb?.tentacle.group.visible ? limb.shown.points[Math.round(RINGS * 0.55)] : undefined
    },
    dispose: () => {
      for (const { tentacle } of [...limbs, ...mane]) tentacle.dispose()
      head.dispose()
      skin.dispose()
    },
  }
}
