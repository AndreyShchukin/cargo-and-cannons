import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { FLIGHT, FIRST_REACH, type BallPace } from '../../data/bikkelen.ts'
import type { Bikkelen, Bone } from '../../engine/games/bikkelen.ts'
import type { Side } from '../../engine/games/side.ts'
import { AFTER_TOSS_MS as AFTER_MS, SCATTER_MS } from './showTimes.ts'
import { HAND_REST } from './rivalFigure.ts'
import { createRoom, smooth, type RoomOptions, type Stage } from './room3d.ts'

export type BikkelenView = {
  game: Bikkelen
  /** The player's toss in the air: when the ball left the hand, and the bones already taken. */
  toss?: { start: number; pace: BallPace; taken: readonly number[] } | undefined
}

export type BikkelenTable = Stage & {
  show: (view: BikkelenView) => void
  /** What is under this place of the canvas: a bone's number or the ball. */
  thingAt: (x: number, y: number) => number | 'ball' | undefined
}

const HALF = { x: 2.5, z: 2.85 }
const BONE_Y = 0.2
const GRAB_MS = 170
const BALL_HEIGHT = 2.9
/** How near a finger must come to a bone or, in pixels, to the ball. */
const BONE_REACH = 0.52
const BALL_REACH = 56

/** One knucklebone: a waisted body between two pairs of knobs. */
const createBone = (material: MeshStandardMaterial): Group => {
  const bone = new Group()
  const add = (mesh: Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    bone.add(mesh)
  }
  const waist = new Mesh(new CapsuleGeometry(0.155, 0.2, 6, 14), material)
  waist.rotation.z = Math.PI / 2
  add(waist, 0, 0, 0)
  for (const x of [-0.16, 0.16])
    for (const z of [-0.085, 0.085])
      add(new Mesh(new SphereGeometry(0.115, 14, 12), material), x, 0, z)
  return bone
}

type Show = { last: NonNullable<Bikkelen['last']>; start: number; ends: number; struck: number }

/** The bare table with six knucklebones and a ball. */
export const createBikkelenTable = (
  canvas: HTMLCanvasElement,
  options: RoomOptions,
): BikkelenTable => {
  const room = createRoom(canvas, {
    ...options,
    half: HALF,
    isBusy: () => show !== undefined || shown?.toss !== undefined || settleAt > performance.now(),
    onFrame: (now) => {
      if (show) playShow(show, now)
      else if (shown?.toss) playToss(shown.toss, now)
      else restBall()
      settle(now)
      return ball.position.y > 0.4 ? ball.position : undefined
    },
  })
  const { scene, hand, solid, put } = room
  const { isCalm } = options

  // --- A round of leather to throw the bones on, the bones and the ball.
  const mat = put(
    new Mesh(new CylinderGeometry(2.55, 2.6, 0.05, 72), solid('#6a4527', 0.9)),
    0,
    0.025,
    0,
  )
  mat.castShadow = false
  const ivory = solid('#e8dabb', 0.5)
  const dyed = solid('#a9683c', 0.5)
  const bones = Array.from({ length: 6 }, (_, index) => {
    // One bone is dyed, as a set usually had its odd one.
    const bone = createBone(index === 0 ? dyed : ivory)
    scene.add(bone)
    return bone
  })
  const ball = put(new Mesh(new SphereGeometry(0.21, 24, 18), solid('#93402c', 0.6)), 0, 0, 0)
  const rings = bones.map(() => {
    const ring = new Mesh(
      new RingGeometry(0.4, 0.46, 36),
      new MeshBasicMaterial({
        color: '#f0c35a',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      }),
    )
    ring.rotation.x = -Math.PI / 2
    scene.add(ring)
    return ring
  })

  let shown: BikkelenView | undefined
  let show: Show | undefined
  let settleAt = 0
  const grabbedAt = new Map<number, number>()

  const restSpot = (side: Side) =>
    side === 'us' ? new Vector3(0.9, 0.21, 2.75) : new Vector3(-0.9, 0.21, -2.75)
  const pileOf = (side: Side, order: number) => {
    const sign = side === 'us' ? 1 : -1
    return new Vector3(
      sign * (1.5 + (order % 3) * 0.52),
      BONE_Y,
      sign * (2.6 + Math.floor(order / 3) * 0.5),
    )
  }

  const layBone = (index: number, { x, z, face }: Bone, away = 0) => {
    const bone = bones[index]
    if (!bone) return
    bone.position.set(x * (1 + away * 0.6), BONE_Y + away * 1.6, z * (1 + away * 0.6))
    bone.rotation.set((face * Math.PI) / 2 + away * 7, index * 1.9 + x + away * 4, away * 5)
  }

  const restBall = () => {
    if (shown) ball.position.copy(restSpot(shown.game.turn))
  }

  /** The new bones roll to their places; lying still once the time is up. */
  const settle = (now: number) => {
    if (show || !shown) return
    const away = isCalm ? 0 : Math.max(0, Math.min(1, (settleAt - now) / SCATTER_MS))
    const taken = shown.toss?.taken ?? []
    for (const [index, bone] of shown.game.bones.entries())
      if (!taken.includes(index)) layBone(index, bone, away * away)
    for (const [index, ring] of rings.entries()) {
      const bone = shown.game.bones[index]
      ring.visible = shown.toss !== undefined && !taken.includes(index)
      if (bone) ring.position.set(bone.x, 0.065, bone.z)
    }
  }

  const flyBall = (side: Side, t: number) => {
    const base = restSpot(side)
    ball.position.set(base.x * (1 - t * 0.6), base.y + 4 * BALL_HEIGHT * t * (1 - t), base.z)
  }

  const takeBone = (index: number, order: number, side: Side, bone: Bone, t: number) => {
    const from = new Vector3(bone.x, BONE_Y, bone.z)
    const mesh = bones[index]
    mesh?.position.lerpVectors(from, pileOf(side, order), smooth(t))
    if (mesh) mesh.position.y += Math.sin(Math.PI * t) * 0.4
  }

  const playToss = ({ start, pace, taken }: NonNullable<BikkelenView['toss']>, now: number) => {
    flyBall('us', Math.min(1, Math.max(0, (now - start) / FLIGHT[pace])))
    for (const [order, index] of taken.entries()) {
      const bone = shown?.game.bones[index]
      const since = grabbedAt.get(index) ?? now
      if (bone) takeBone(index, order, 'us', bone, Math.min(1, (now - since) / GRAB_MS))
    }
  }

  /** His toss from the ball going up to the catch; of ours, only the ball coming to rest. */
  const playShow = (playing: Show, now: number) => {
    const { last, ends } = playing
    for (const ring of rings) ring.visible = false
    if (last.side === 'us') {
      if (last.isCaught) ball.position.copy(restSpot('us')).setY(0.6)
      else ball.position.set(0.4, 0.21, 2.75)
    } else playTheirs(playing, now)
    if (now < ends) return
    show = undefined
    grabbedAt.clear()
    settleAt = now + (isCalm ? 0 : SCATTER_MS)
    hand.copy(HAND_REST)
    playKnock(0.8)
  }

  const playTheirs = (playing: Show, now: number) => {
    const { last, start } = playing
    const passed = now - start
    flyBall('them', Math.min(1, passed / FLIGHT.usual))
    let from = HAND_REST
    let left = 0
    const over = new Vector3(0, 0.4, -0.35)
    for (const [order, index] of last.taken.entries()) {
      const at = last.times[order] ?? FIRST_REACH
      const bone = last.bones[index]
      if (!bone) continue
      const to = new Vector3(bone.x, 0, bone.z).add(over)
      if (passed >= at) {
        takeBone(index, order, 'them', bone, Math.min(1, (passed - at) / GRAB_MS))
        if (playing.struck <= order) {
          playKnock(0.35)
          playing.struck = order + 1
        }
      } else {
        if (passed >= left) hand.lerpVectors(from, to, smooth((passed - left) / (at - left)))
        return
      }
      from = to
      left = at
    }
    const ballSpot = restSpot('them').add(over)
    const t = Math.min(1, Math.max(0, (passed - left) / Math.max(1, FLIGHT.usual - left)))
    // A hand that comes too late hangs short of the ball.
    hand.lerpVectors(from, ballSpot, smooth(t) * (last.isCaught ? 1 : 0.55))
  }

  return {
    show: (view) => {
      const before = shown
      shown = view
      for (const index of view.toss?.taken ?? [])
        if (!grabbedAt.has(index)) {
          grabbedAt.set(index, performance.now())
          playKnock(0.35)
        }
      const { last } = view.game
      if (before && last && before.game.last !== last) {
        const start = performance.now()
        last.bones.forEach((bone, index) => {
          if (last.side === 'them' || !last.taken.includes(index)) layBone(index, bone)
        })
        show = {
          last,
          start,
          ends: start + (last.side === 'them' ? FLIGHT.usual : 0) + AFTER_MS,
          struck: 0,
        }
      }
      room.wake()
    },
    thingAt: (x, y) => {
      if (!shown) return undefined
      const taken = shown.toss?.taken ?? []
      const place = room.placeAt(x, y, BONE_Y)
      const near = place
        ? shown.game.bones
            .map((bone, index) => ({ index, far: Math.hypot(bone.x - place.x, bone.z - place.z) }))
            .filter(({ index, far }) => far < BONE_REACH && !taken.includes(index))
            .sort((a, b) => a.far - b.far)[0]
        : undefined
      if (near) return near.index
      const seen = room.screenOf(ball.position)
      return Math.hypot(seen.x - x, seen.y - y) < BALL_REACH ? 'ball' : undefined
    },
    setInsets: room.setInsets,
    dispose: room.dispose,
  }
}
