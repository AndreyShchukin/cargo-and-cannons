import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three'
import type { RivalLook } from './rivalLooks.ts'

const cloth = (color: string) => new MeshStandardMaterial({ color, roughness: 0.92 })

const UP = new Vector3(0, 1, 0)

/** Lays a limb of unit height between two points. */
const stretch = (limb: Mesh, from: Vector3, to: Vector3) => {
  const along = to.clone().sub(from)
  limb.position.copy(from).addScaledVector(along, 0.5)
  limb.scale.set(1, along.length(), 1)
  limb.quaternion.setFromUnitVectors(UP, along.normalize())
}

const headgearOf = (look: RivalLook): Group => {
  const group = new Group()
  const stuff = cloth(look.cloth)
  const add = (shape: BufferGeometry, y: number, material = stuff) => {
    const mesh = new Mesh(shape, material)
    mesh.position.y = y
    group.add(mesh)
    return mesh
  }
  const dome = new SphereGeometry(0.98, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  switch (look.headgear) {
    case 'cap': {
      add(dome, 0.3).scale.y = 1.05
      const brim = add(new TorusGeometry(0.93, 0.17, 10, 28), 0.34)
      brim.rotation.x = Math.PI / 2
      break
    }
    case 'brim': {
      add(new CylinderGeometry(1.75, 1.85, 0.1, 32), 0.45)
      add(new CylinderGeometry(0.75, 0.98, 0.85, 24), 0.88)
      add(new CylinderGeometry(1, 1, 0.16, 24), 0.56, cloth('#2a1a10'))
      break
    }
    case 'scarf': {
      add(dome, 0.26)
      const knot = add(new SphereGeometry(0.24, 12, 10), 0.32)
      knot.position.x = 0.92
      const tail = add(new ConeGeometry(0.2, 0.8, 10), -0.05)
      tail.position.x = 1.05
      tail.rotation.z = Math.PI - 0.3
      break
    }
    case 'turban': {
      const linen = cloth('#d9cba6')
      add(dome, 0.72, stuff).scale.set(0.72, 0.62, 0.72)
      for (const [y, tilt, size] of [
        [0.42, 0.12, 0.92],
        [0.66, -0.14, 0.88],
        [0.88, 0.1, 0.7],
      ] as const) {
        const roll = add(new TorusGeometry(size, 0.26, 12, 30), y, linen)
        roll.rotation.set(Math.PI / 2 + tilt, tilt, 0)
      }
      break
    }
    case 'straw':
      add(new ConeGeometry(1.85, 0.95, 32), 0.85, cloth('#b99a5e'))
      break
  }
  return group
}

const headOf = (look: RivalLook, skin: MeshStandardMaterial): Group => {
  const head = new Group()
  const hair = cloth(look.hair)
  const add = (
    shape: BufferGeometry,
    material: MeshStandardMaterial,
    at: [number, number, number],
  ) => {
    const mesh = new Mesh(shape, material)
    mesh.position.set(...at)
    head.add(mesh)
    return mesh
  }
  add(new SphereGeometry(0.92, 28, 20), skin, [0, 0, 0]).scale.set(0.93, 1.1, 0.95)
  add(new SphereGeometry(0.94, 20, 14), hair, [0, 0.12, -0.14]).scale.set(1, 1.02, 0.95)
  for (const side of [-1, 1]) {
    add(new SphereGeometry(0.2, 12, 10), skin, [side * 0.88, -0.02, 0]).scale.set(0.5, 1, 0.8)
    add(new SphereGeometry(0.12, 12, 10), cloth('#e9dfc8'), [side * 0.32, 0.08, 0.79]).scale.z = 0.5
    add(new SphereGeometry(0.065, 10, 8), cloth('#1c1209'), [side * 0.31, 0.05, 0.86])
    const brow = add(new CapsuleGeometry(0.055, 0.26, 4, 8), hair, [side * 0.33, 0.29, 0.83])
    brow.rotation.z = Math.PI / 2 - side * 0.14
  }
  const nose = add(new ConeGeometry(0.15, 0.42, 12), skin, [0, -0.1, 0.94])
  nose.rotation.x = -0.35
  add(new SphereGeometry(0.15, 12, 10), skin, [0, -0.26, 0.95]).scale.set(1.1, 0.8, 0.8)
  if (look.beard !== 'none') {
    for (const side of [-1, 1]) {
      const whisker = add(new CapsuleGeometry(0.085, 0.3, 4, 10), hair, [side * 0.18, -0.45, 0.86])
      whisker.rotation.z = Math.PI / 2 + side * 0.35
    }
  } else {
    const mouth = add(new CapsuleGeometry(0.035, 0.24, 4, 8), cloth('#7a4032'), [0, -0.52, 0.82])
    mouth.rotation.z = Math.PI / 2
  }
  if (look.beard === 'full')
    add(new SphereGeometry(0.72, 22, 16), hair, [0, -0.66, 0.26]).scale.set(1, 0.9, 0.82)
  // Pushed back off the forehead, so the candle finds his face.
  const headgear = headgearOf(look)
  headgear.rotation.x = -0.3
  headgear.position.set(0, 0.1, -0.1)
  head.add(headgear)
  return head
}

export type Hand = {
  group: Group
  /** Stretches out so many fingers, the thumb last, and folds the rest; five is an open hand. */
  stretchOut: (fingers: number) => void
}

/** A hand lying palm down, fingers towards +z; `side` tells on which side the thumb is. */
export const createHand = (skin: MeshStandardMaterial, side: number): Hand => {
  const group = new Group()
  const palm = new Mesh(new SphereGeometry(0.34, 16, 12), skin)
  palm.scale.set(0.9, 0.5, 1.1)
  group.add(palm)
  // From the finger next to the thumb to the little one.
  const fingers = [1.5, 0.5, -0.5, -1.5].map((place) => {
    const mesh = new Mesh(new CapsuleGeometry(0.085, 0.32, 4, 8), skin)
    const out = 0.42 - Math.abs(place) * 0.05
    mesh.position.set(side * place * 0.17, -0.05, out)
    mesh.rotation.x = Math.PI / 2 + 0.35
    group.add(mesh)
    return { mesh, out }
  })
  const thumb = new Mesh(new CapsuleGeometry(0.095, 0.24, 4, 8), skin)
  group.add(thumb)
  const stretchOut = (count: number) => {
    for (const [index, { mesh, out }] of fingers.entries()) {
      const isOut = index < count
      mesh.scale.y = isOut ? 1 : 0.45
      mesh.position.z = isOut ? out : 0.24
    }
    const isThumbOut = count > 4
    thumb.scale.y = isThumbOut ? 1 : 0.6
    thumb.position.set(side * (isThumbOut ? 0.33 : 0.2), -0.04, isThumbOut ? 0.16 : 0.22)
    thumb.rotation.set(Math.PI / 2, 0, side * (isThumbOut ? -0.6 : 0.7))
  }
  stretchOut(5)
  return { group, stretchOut }
}

/** Where his playing hand lies while he waits. */
export const HAND_REST = new Vector3(-2.35, 0.28, -3.5)
const OTHER_REST = new Vector3(2.1, 0.28, -3.7)

export type RivalFigure = {
  group: Group
  /**
   * Puts the figure in place for this moment: the playing hand over `hand`,
   * the body leaning after it, breathing with `time` (seconds; 0 holds still).
   */
  pose: (hand: Vector3, time: number, lookAt: Vector3) => void
  /** His playing hand, for games in which its fingers count. */
  playing: Hand
  /** Turns his eyes aside, whatever is going on at the table; undefined gives them back. */
  glance: (aside: { turn: number; nod: number } | undefined) => void
}

/** The sailor across the table, from the waist up. */
export const createRivalFigure = (look: RivalLook): RivalFigure => {
  const group = new Group()
  const skin = new MeshStandardMaterial({ color: look.skin, roughness: 0.75 })
  const shirt = cloth(look.shirt)
  const waistcoat = cloth(look.cloth)

  const body = new Group()
  body.position.set(0, -1.5, -5.7)
  body.scale.setScalar(0.82)
  const outline = [
    [0.01, 0],
    [1.5, 0],
    [1.62, 1.2],
    [1.78, 2.6],
    [1.62, 3.5],
    [1.05, 4.05],
    [0.55, 4.3],
    [0.01, 4.35],
  ].map(([x, y]) => new Vector2(x, y))
  const torso = new Mesh(new LatheGeometry(outline, 32), waistcoat)
  torso.scale.z = 0.72
  const front = new Mesh(new SphereGeometry(1, 20, 16), shirt)
  front.scale.set(0.5, 1.6, 0.34)
  front.position.set(0, 2.7, 0.92)
  const neck = new Mesh(new CylinderGeometry(0.42, 0.5, 0.8, 16), skin)
  neck.position.y = 4.5
  const collar = new Mesh(new TorusGeometry(0.62, 0.18, 10, 24), shirt)
  collar.rotation.x = Math.PI / 2
  collar.position.y = 4.25
  const head = headOf(look, skin)
  head.position.y = 5.6
  body.add(torso, front, neck, collar, head)
  group.add(body)

  const arms = [-1, 1].map((side) => {
    const upper = new Mesh(new CylinderGeometry(0.37, 0.46, 1, 14), shirt)
    const lower = new Mesh(new CylinderGeometry(0.27, 0.36, 1, 14), shirt)
    const elbow = new Mesh(new SphereGeometry(0.37, 14, 12), shirt)
    const shoulder = new Mesh(new SphereGeometry(0.52, 16, 12), shirt)
    const cuff = new Mesh(new TorusGeometry(0.24, 0.07, 8, 18), waistcoat)
    const hand = createHand(skin, -side)
    group.add(upper, lower, elbow, shoulder, cuff, hand.group)
    return { side, upper, lower, elbow, shoulder, cuff, hand }
  })

  group.traverse((each) => {
    if (each instanceof Mesh) each.castShadow = true
  })

  let aside: { turn: number; nod: number } | undefined
  let away = { turn: 0, nod: 0 }
  /** How far he has turned to where he glances, from 0 to 1. */
  let turned = 0
  const root = new Vector3()
  const pose: RivalFigure['pose'] = (hand, time, lookAt) => {
    const reach = Math.max(0, Math.min(1, (hand.z - HAND_REST.z) / 6))
    const breath = Math.sin(time * 1.5) * 0.012
    body.rotation.set(
      0.1 + reach * 0.42 + breath,
      hand.x * 0.03 * reach,
      Math.sin(time * 0.6) * 0.012,
    )
    body.updateMatrixWorld()
    // He looks where the play is, with a slow nod of thought now and then.
    head.rotation.set(
      0.02 - reach * 0.2 + Math.sin(time * 0.8) * 0.025,
      Math.max(-0.4, Math.min(0.4, lookAt.x * 0.1)),
      0,
    )
    turned += ((aside ? 1 : 0) - turned) * (time === 0 ? 1 : 0.14)
    if (aside) away = aside
    head.rotation.x += away.nod * turned
    head.rotation.y += (away.turn - head.rotation.y) * turned
    for (const arm of arms) {
      const palm = arm.side < 0 ? hand : OTHER_REST
      root.set(arm.side * 1.55, 3.55, 0.05).applyMatrix4(body.matrixWorld)
      const wrist = palm.clone().add(new Vector3(0, 0.12, -0.42))
      const span = root.distanceTo(wrist)
      // Sleeves give a little: a far reach must not leave the hand behind.
      const bone = Math.max(1.6, span * 0.515)
      const lift = Math.sqrt(Math.max(0, bone * bone - (span / 2) ** 2))
      const elbow = root.clone().lerp(wrist, 0.5)
      elbow.add(new Vector3(arm.side * 0.85, -0.25, -0.35).normalize().multiplyScalar(lift))
      elbow.y = Math.max(0.42, elbow.y)
      stretch(arm.upper, elbow, root)
      stretch(arm.lower, elbow, wrist)
      arm.lower.quaternion.setFromUnitVectors(UP, wrist.clone().sub(elbow).normalize())
      arm.elbow.position.copy(elbow)
      arm.shoulder.position.copy(root)
      arm.cuff.position.copy(wrist)
      arm.cuff.quaternion.setFromUnitVectors(
        new Vector3(0, 0, 1),
        wrist.clone().sub(elbow).normalize(),
      )
      arm.hand.group.position.copy(palm)
    }
  }
  const [playing] = arms
  if (!playing) throw new Error('a sailor has two arms')
  return {
    group,
    pose,
    playing: playing.hand,
    glance: (to) => {
      aside = to
    },
  }
}
