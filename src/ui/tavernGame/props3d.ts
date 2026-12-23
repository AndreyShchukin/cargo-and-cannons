import { CylinderGeometry, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three'
import { HAND_REST } from './rivalFigure.ts'
import { smooth, type Room } from './room3d.ts'

/** A round of leather in the middle of the table, for bones and dice to fall on. */
export const layMat = ({ put, solid }: Room, radius = 2.55): void => {
  const mat = put(
    new Mesh(new CylinderGeometry(radius, radius + 0.05, 0.05, 72), solid('#6a4527', 0.9)),
    0,
    0.025,
    0,
  )
  mat.castShadow = false
}

/** A gold ring lying round something the player may take or has chosen. */
export const createRing = ({ scene }: Room, radius: number): Mesh => {
  const ring = new Mesh(
    new RingGeometry(radius, radius + 0.06, 36),
    new MeshBasicMaterial({
      color: '#f0c35a',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.visible = false
  scene.add(ring)
  return ring
}

const FLING_MS = 620

/** The rival's hand going out to throw and back again. */
export const createFling = ({ hand }: Room) => {
  let start: number | undefined
  const reach = new Vector3(-0.3, 0.9, -2)
  return {
    begin: (now: number) => {
      start = now
    },
    isOn: () => start !== undefined,
    onFrame: (now: number) => {
      if (start === undefined) return
      const t = Math.min(1, (now - start) / FLING_MS)
      hand.lerpVectors(HAND_REST, reach, smooth(t < 0.35 ? t / 0.35 : (1 - t) / 0.65))
      if (t >= 1) start = undefined
    },
  }
}
