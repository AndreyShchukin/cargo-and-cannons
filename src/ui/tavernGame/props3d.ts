import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Vector3,
  type Texture,
} from 'three'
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

/** A ring, gold unless told otherwise, lying round something the player may take or has chosen. */
export const createRing = ({ scene }: Room, radius: number, color = '#f0c35a'): Mesh => {
  const ring = new Mesh(
    new RingGeometry(radius, radius + 0.06, 36),
    new MeshBasicMaterial({
      color,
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

/** A wooden board with its picture on top; `top` is the height of the face. */
export const layBoard = (
  { put, solid, scene }: Room,
  picture: Texture,
  width: number,
  length: number,
  top: number,
): void => {
  const thick = top - 0.04
  put(
    new Mesh(new BoxGeometry(width + 0.3, thick, length + 0.3), solid('#4b2b15', 0.6)),
    0,
    thick / 2,
    0,
  )
  const face = new Mesh(
    new PlaneGeometry(width, length),
    new MeshStandardMaterial({ map: picture, roughness: 0.55 }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.y = top - 0.02
  face.receiveShadow = true
  scene.add(face)
}

/** A piece on its way, as far as the hand that carries it cares. */
type Carried = { man: Mesh; from: Vector3; to: Vector3; start: number; length: number }

const HAND_RETURN_MS = 420

/** The rival's hand taking a piece, carrying it and going back to its place. */
export const createCarry = ({ hand, wake }: Room) => {
  let trip: { piece: Carried; from: Vector3; reachMs: number } | undefined
  const over = (at: Vector3) => at.clone().add(new Vector3(0, 0.5, -0.42))
  return {
    /** The piece must start moving `reachMs` from now. */
    begin: (piece: Carried, reachMs: number) => {
      trip = { piece, from: hand.clone(), reachMs }
    },
    stop: () => {
      trip = undefined
    },
    isOn: () => trip !== undefined,
    onFrame: (now: number) => {
      if (!trip) return
      wake()
      const { piece, from, reachMs } = trip
      const end = piece.start + piece.length
      if (now < piece.start) {
        const t = smooth(Math.max(0, 1 - (piece.start - now) / reachMs))
        hand.lerpVectors(from, over(piece.from), t)
        hand.y += Math.sin(Math.PI * t) * 0.6
      } else if (now < end) hand.copy(over(piece.man.position))
      else {
        const t = smooth(Math.min(1, (now - end) / HAND_RETURN_MS))
        hand.lerpVectors(over(piece.to), HAND_REST, t)
        hand.y += Math.sin(Math.PI * t) * 0.5
        if (t >= 1) trip = undefined
      }
    },
  }
}
