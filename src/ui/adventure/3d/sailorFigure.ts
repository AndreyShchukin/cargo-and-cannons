import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three'

/** A jointed man in three dimensions, about two yards tall, who can swim, walk, swing an axe and stand like stone. */

export type SailorLook = {
  skin: string
  /** Undefined for a diver stripped to the waist. */
  shirt?: string
  breeches: string
  hair: string
  hat?: { colour: string; band: string }
  sash?: string
  boots?: string
  /** One of the dead: seen through, with a light of its own. */
  isGhost?: boolean
}

export type SailorPose =
  | { kind: 'swim'; phase: number; effort: number }
  /** `lamp`: the right arm carries a lantern, held high at 1. */
  | { kind: 'walk'; phase: number; effort: number; laden?: boolean; lamp?: number }
  | { kind: 'hew'; phase: number }
  | { kind: 'stoop'; phase: number }
  | { kind: 'freeze' }
  /** Holds something out in his right hand; `reach` 0 to 1. */
  | { kind: 'offer'; phase: number; reach: number }

export type SailorFigure = {
  group: Group
  /** What he carries hangs here. */
  hands: Group
  pose: (pose: SailorPose) => void
  /** How plainly a ghost is seen, 0 to 1. */
  fade: (opacity: number) => void
  dispose: () => void
}

type Limb = { root: Group; joint: Group }

export const createSailor = (look: SailorLook): SailorFigure => {
  const owned: (BufferGeometry | Material)[] = []
  const paints: MeshLambertMaterial[] = []
  const paint = (color: string) => {
    const material = new MeshLambertMaterial({ color })
    if (look.isGhost) {
      material.transparent = true
      material.emissive.set(color).multiplyScalar(0.55)
    }
    paints.push(material)
    owned.push(material)
    return material
  }
  const piece = (
    parent: Group,
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0,
  ): Mesh => {
    owned.push(geometry)
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const skin = paint(look.skin)
  const cloth = look.shirt ? paint(look.shirt) : skin
  const breeches = paint(look.breeches)
  const hair = paint(look.hair)
  const boots = look.boots ? paint(look.boots) : skin

  // He faces +x and stands with his soles at 0.
  const group = new Group()
  const body = new Group()
  group.add(body)
  const chest = new Group()
  chest.position.y = 1
  body.add(chest)
  const trunk = piece(chest, new CapsuleGeometry(0.24, 0.42, 4, 10), cloth, 0, 0.36)
  trunk.scale.set(0.82, 1, 1.18)
  const hips = piece(body, new CapsuleGeometry(0.22, 0.1, 4, 10), breeches, 0, 1)
  hips.scale.set(0.85, 1, 1.1)
  if (look.sash)
    piece(body, new CylinderGeometry(0.25, 0.25, 0.12, 12), paint(look.sash), 0, 1.13).scale.set(
      0.88,
      1,
      1.12,
    )

  const head = new Group()
  head.position.set(0.02, 0.86, 0)
  chest.add(head)
  piece(head, new CylinderGeometry(0.09, 0.1, 0.16, 8), skin, 0, -0.04)
  piece(head, new SphereGeometry(0.17, 14, 12), skin, 0.02, 0.16).scale.set(1, 1.15, 0.92)
  const crown = piece(
    head,
    new SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, 1.7),
    hair,
    -0.015,
    0.18,
  )
  crown.rotation.z = 0.35
  piece(head, new SphereGeometry(0.07, 8, 6), hair, -0.17, 0.05)
  piece(head, new BoxGeometry(0.06, 0.05, 0.05), skin, 0.2, 0.15)
  if (look.hat) {
    const felt = paint(look.hat.colour)
    const brim = piece(head, new CylinderGeometry(0.36, 0.36, 0.035, 18), felt, 0, 0.27)
    brim.rotation.z = -0.06
    piece(head, new CylinderGeometry(0.16, 0.19, 0.2, 14), felt, 0, 0.37)
    piece(head, new CylinderGeometry(0.193, 0.196, 0.05, 14), paint(look.hat.band), 0, 0.31)
  }

  const limb = (
    parent: Group,
    at: readonly [number, number, number],
    upper: { length: number; radius: number; material: Material },
    lower: { length: number; radius: number; material: Material },
    foot: Material,
    isLeg: boolean,
  ): Limb => {
    const root = new Group()
    root.position.set(...at)
    parent.add(root)
    piece(
      root,
      new CapsuleGeometry(upper.radius, upper.length, 3, 8),
      upper.material,
      0,
      -upper.length / 2,
    )
    const joint = new Group()
    joint.position.y = -upper.length
    root.add(joint)
    piece(
      joint,
      new CapsuleGeometry(lower.radius, lower.length, 3, 8),
      lower.material,
      0,
      -lower.length / 2,
    )
    if (isLeg) piece(joint, new BoxGeometry(0.28, 0.1, 0.13), foot, 0.06, -lower.length - 0.05)
    else piece(joint, new SphereGeometry(0.075, 8, 6), foot, 0, -lower.length - 0.06)
    return { root, joint }
  }
  const arm = (side: 1 | -1): Limb =>
    limb(
      chest,
      [0, 0.62, side * 0.32],
      { length: 0.32, radius: 0.085, material: cloth },
      { length: 0.3, radius: 0.068, material: skin },
      skin,
      false,
    )
  const leg = (side: 1 | -1): Limb =>
    limb(
      body,
      [0, 0.94, side * 0.13],
      { length: 0.42, radius: 0.115, material: breeches },
      { length: 0.4, radius: 0.085, material: look.boots ? boots : skin },
      boots,
      true,
    )
  const arms = [arm(-1), arm(1)] as const
  const legs = [leg(-1), leg(1)] as const
  const hands = new Group()
  hands.position.set(0.42, 0.25, 0)
  chest.add(hands)

  const axe = new Group()
  piece(axe, new CylinderGeometry(0.028, 0.034, 0.95, 6), paint('#7a5230'), 0, 0.2)
  piece(axe, new BoxGeometry(0.3, 0.2, 0.04), paint('#c9cbc4'), 0.12, 0.6)
  axe.rotation.z = -1.4
  axe.position.y = -0.36
  axe.visible = false
  arms[1].joint.add(axe)

  /** Forward is a positive swing; the knee bends back and the elbow forward. */
  const setLeg = (which: 0 | 1, swing: number, bend: number) => {
    legs[which].root.rotation.z = swing
    legs[which].joint.rotation.z = -bend
  }
  const setArm = (which: 0 | 1, swing: number, bend: number, out = 0.12) => {
    arms[which].root.rotation.set((which === 0 ? 1 : -1) * out, 0, swing)
    arms[which].joint.rotation.z = bend
  }

  return {
    group,
    hands,
    pose: (pose) => {
      body.rotation.z = 0
      body.position.set(0, 0, 0)
      chest.rotation.z = 0
      head.rotation.z = 0
      axe.visible = pose.kind === 'hew'
      if (pose.kind === 'swim') {
        // Laid out along the way he goes, a frog's stroke: pull and kick together, then glide.
        const { phase, effort } = pose
        const flat = 0.35 + effort * 0.95
        body.rotation.z = -flat
        // Turned about his middle, not his heels.
        body.position.set(-Math.sin(flat), 1 - Math.cos(flat), 0)
        head.rotation.z = flat * 0.65
        const pull = (1 + Math.sin(phase)) / 2
        const kick = (1 + Math.sin(phase + 0.9)) / 2
        setArm(0, 2.9 - pull * 2.2, 0.25 + pull * 0.8, 0.15 + pull * 0.9)
        setArm(1, 2.9 - pull * 2.2, 0.25 + pull * 0.8, 0.15 + pull * 0.9)
        setLeg(0, 0.1 + kick * 0.7, 0.2 + kick * 1.3)
        setLeg(1, 0.1 + (1 - kick) * 0.35, 0.2 + (1 - kick) * 0.6)
      } else if (pose.kind === 'walk') {
        const { phase, effort } = pose
        const swing = Math.sin(phase) * 0.75 * effort
        body.position.y = Math.abs(Math.cos(phase)) * 0.06 * effort
        chest.rotation.z = -0.12 * effort - (pose.laden ? 0.08 : 0)
        setLeg(0, swing, 0.1 + Math.max(0, -Math.cos(phase)) * 0.9 * effort)
        setLeg(1, -swing, 0.1 + Math.max(0, Math.cos(phase)) * 0.9 * effort)
        if (pose.laden) {
          setArm(0, 0.75, 1, 0.05)
          setArm(1, 0.75, 1, 0.05)
        } else {
          setArm(0, -swing * 0.9, 0.35 + effort * 0.4)
          if (pose.lamp === undefined) setArm(1, swing * 0.9, 0.35 + effort * 0.4)
          else setArm(1, 0.35 + pose.lamp * 1.75, 0.6 - pose.lamp * 0.3, 0.05)
        }
      } else if (pose.kind === 'hew') {
        // Up slowly, down hard.
        const t = pose.phase % 1
        const up = t < 0.62 ? t / 0.62 : 1 - (t - 0.62) / 0.38
        chest.rotation.z = -0.65 + up * 0.75
        setLeg(0, 0.35, 0.35)
        setLeg(1, -0.3, 0.2)
        setArm(0, 0.5 + up * 2.1, 0.5, -0.25)
        setArm(1, 0.5 + up * 2.1, 0.5, -0.25)
      } else if (pose.kind === 'stoop') {
        chest.rotation.z = -1.05 + Math.sin(pose.phase * 5) * 0.08
        body.position.y = -0.22
        setLeg(0, 0.75, 1.2)
        setLeg(1, 0.2, 0.95)
        setArm(0, 1.3 + Math.sin(pose.phase * 6) * 0.2, 0.3)
        setArm(1, 1.3 - Math.sin(pose.phase * 6) * 0.2, 0.3)
      } else if (pose.kind === 'offer') {
        const sway = Math.sin(pose.phase) * 0.05
        chest.rotation.z = -0.06 - pose.reach * 0.14
        body.rotation.z = sway * 0.5
        setLeg(0, 0.05, 0.08)
        setLeg(1, -0.05, 0.08)
        setArm(0, 0.1 + sway, 0.15)
        setArm(1, 0.35 + pose.reach * 0.95, 0.35, 0.02)
      } else {
        // Caught in mid-step, arms a little out, not breathing.
        body.position.y = -0.1
        chest.rotation.z = -0.2
        head.rotation.z = 0.1
        setLeg(0, 0.4, 0.6)
        setLeg(1, -0.25, 0.45)
        setArm(0, 0.35, 0.9, 0.75)
        setArm(1, 0.35, 0.9, 0.75)
      }
    },
    fade: (opacity) => {
      group.visible = opacity > 0.01
      for (const material of paints) material.opacity = opacity
    },
    dispose: () => {
      for (const thing of owned) thing.dispose()
    },
  }
}
