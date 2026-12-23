import { Mesh, Vector3, type LatheGeometry, type Material } from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import type { Side } from '../../engine/games/side.ts'
import { createCarry } from './props3d.ts'
import { smooth, type Room } from './room3d.ts'
import { REACH_MS, STEP_MS, WALK_MS } from './showTimes.ts'

type Man = {
  mesh: Mesh
  /** The places he passes, the last one being where he stops. */
  way: readonly Vector3[]
  start: number
  length: number
  hop: number
}

type WalkPlan = {
  /** Men on each side. */
  count: number
  shape: LatheGeometry
  looks: Record<Side, Material>
  scale: number
  /** The steps that mean "not on the board yet" and "gone all the way". */
  waiting: number
  home: number
  /** Where a man stands; `order` among `count` of his own on the same square. */
  spotOf: (side: Side, step: number, man: number, order: number, count: number) => Vector3
}

type Steps = Record<Side, readonly number[]>

/** Men of a race: each walks square by square, and one who is hit flies back to the start. */
export const createWalkers = (room: Room, plan: WalkPlan) => {
  const { count, shape, looks, scale, waiting, home, spotOf } = plan
  const carry = createCarry(room)
  const menOf = (side: Side): Man[] =>
    Array.from({ length: count }, () => {
      const mesh = room.put(new Mesh(shape, looks[side]), 0, 0, 0)
      mesh.scale.setScalar(scale)
      return { mesh, way: [], start: 0, length: 0, hop: 0 }
    })
  const men: Record<Side, readonly Man[]> = { us: menOf('us'), them: menOf('them') }
  let isMoving = false
  let walker: Man | undefined

  const standsAt = (steps: Steps, side: Side, man: number): Vector3 => {
    const step = steps[side][man] ?? waiting
    const mates = steps[side].flatMap((each, index) => (each === step ? [index] : []))
    return spotOf(side, step, man, mates.indexOf(man), mates.length)
  }

  const moveMen = (now: number) => {
    if (!isMoving) return
    room.wake()
    let isDone = true
    for (const { mesh, way, start, length, hop } of [...men.us, ...men.them]) {
      if (way.length < 2) continue
      const t = Math.min(1, Math.max(0, (now - start) / length))
      const at = smooth(t) * (way.length - 1)
      const leg = Math.min(way.length - 2, Math.floor(at))
      const from = way[leg]
      const to = way[leg + 1]
      if (!from || !to) continue
      mesh.position.lerpVectors(from, to, at - leg)
      mesh.position.y += Math.sin(Math.PI * (at - leg)) * hop
      if (t < 1) isDone = false
    }
    if (!isDone) return
    isMoving = false
    walker = undefined
    playKnock(0.6)
  }

  return {
    standsAt,
    isOn: () => isMoving || carry.isOn(),
    watched: () => walker?.mesh.position,
    onFrame: (now: number) => {
      moveMen(now)
      carry.onFrame(now)
    },
    /** Lays every man where the game says; those who moved walk there if `now` is given. */
    settle: (
      steps: Steps,
      before: Steps | undefined,
      now: number | undefined,
      mover: Side | undefined,
    ) => {
      walker = undefined
      const start = (now ?? 0) + (mover === 'them' ? REACH_MS : 0)
      for (const side of ['us', 'them'] as const)
        for (const [index, man] of men[side].entries()) {
          const to = standsAt(steps, side, index)
          const old = before?.[side][index]
          const step = steps[side][index] ?? waiting
          if (now === undefined || old === undefined) {
            man.mesh.position.copy(to)
            man.way = []
            continue
          }
          const from = man.mesh.position.clone()
          if (old === step) {
            // Only makes room for a mate who came or went.
            Object.assign(man, { way: [from, to], start, length: STEP_MS, hop: 0 })
            continue
          }
          const isHit = step === waiting
          const passed = isHit
            ? []
            : Array.from({ length: Math.max(0, Math.min(step, home) - old - 1) }, (_, each) =>
                spotOf(side, old + 1 + each, index, 0, 1),
              )
          Object.assign(man, {
            way: [from, ...passed, to],
            start: isHit ? start + WALK_MS : start,
            length: isHit ? STEP_MS : WALK_MS,
            hop: isHit ? 1.1 : 0.16,
          })
          if (!isHit) walker = man
        }
      isMoving = now !== undefined
      if (!walker || now === undefined || mover !== 'them') return
      const [from] = walker.way
      const to = walker.way.at(-1)
      if (from && to) carry.begin({ man: walker.mesh, from, to, start, length: WALK_MS }, REACH_MS)
    },
    /** Our man, or the goal, nearest to a place on the board. */
    nearest: (place: Vector3, goal: Vector3 | undefined): number | 'target' | undefined => {
      let near: number | 'target' | undefined
      let least = 0.42
      const consider = (spot: Vector3, what: number | 'target') => {
        const far = Math.hypot(spot.x - place.x, spot.z - place.z)
        if (far >= least) return
        near = what
        least = far
      }
      for (const [man, { mesh }] of men.us.entries()) consider(mesh.position, man)
      if (goal) consider(goal, 'target')
      return near
    },
  }
}
