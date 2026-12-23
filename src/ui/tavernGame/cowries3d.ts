import { CircleGeometry, Group, Mesh, SphereGeometry, Vector3 } from 'three'
import { playKnock } from '../../audio/tableSounds.ts'
import { COWRIES } from '../../data/raceAndSowing.ts'
import { smooth, type Room } from './room3d.ts'
import { ROLL_MS } from './showTimes.ts'

type Fall = { from: Vector3; to: Vector3; start: number; isUp: boolean }

const LENGTH = 0.21
const WIDTH = 0.15
const HEIGHT = 0.13

/** Six cowrie shells: a round back, and a flat side with a long toothed mouth. */
export const createCowries = (room: Room) => {
  const { solid, scene } = room
  const back = new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)
  const flat = new CircleGeometry(1, 24)
  const pale = solid('#ead9b0', 0.28)
  const under = solid('#f6ecd2', 0.45)
  const dark = solid('#3a200e', 0.9)
  const shells = Array.from({ length: COWRIES }, () => {
    const shell = new Group()
    const dome = new Mesh(back, pale)
    dome.scale.set(LENGTH, HEIGHT, WIDTH)
    dome.castShadow = true
    const belly = new Mesh(flat, under)
    belly.rotation.x = Math.PI / 2
    belly.scale.set(LENGTH, WIDTH, 1)
    const mouth = new Mesh(flat, dark)
    mouth.rotation.x = Math.PI / 2
    mouth.position.y = -0.006
    mouth.scale.set(LENGTH * 0.8, WIDTH * 0.2, 1)
    shell.add(dome, belly, mouth)
    shell.visible = false
    scene.add(shell)
    return shell
  })
  const falls = new Map<number, Fall>()
  let isHeard = false

  const spotOf = (middle: Vector3, index: number): Vector3 => {
    const angle = (index / COWRIES) * Math.PI * 2 + 0.4
    const reach = 0.42 + (index % 2) * 0.16
    return new Vector3(
      middle.x + Math.cos(angle) * reach,
      middle.y,
      middle.z + Math.sin(angle) * reach,
    )
  }
  const rest = (index: number, at: Vector3, isUp: boolean) => {
    const shell = shells[index]
    if (!shell) return
    shell.visible = true
    shell.position.copy(at)
    // Lying on its back the shell shows its mouth.
    shell.position.y += isUp ? HEIGHT : 0.008
    shell.rotation.set(isUp ? Math.PI : 0, index * 1.3, 0)
  }

  return {
    /** Lays the shells round a place, so many of them mouth up. */
    lay: (mouths: number, middle: Vector3) => {
      falls.clear()
      shells.forEach((_, index) => rest(index, spotOf(middle, index), index < mouths))
    },
    toss: (mouths: number, middle: Vector3, from: Vector3, start: number) => {
      isHeard = false
      shells.forEach((_, index) =>
        falls.set(index, {
          from: from.clone(),
          to: spotOf(middle, index),
          start: start + index * 30,
          isUp: index < mouths,
        }),
      )
    },
    isFalling: () => falls.size > 0,
    watched: () => shells[0]?.position,
    onFrame: (now: number) => {
      for (const [index, { from, to, start, isUp }] of falls) {
        const shell = shells[index]
        const t = (now - start) / (ROLL_MS - 200)
        if (!shell || t < 0) continue
        if (t >= 1) {
          falls.delete(index)
          rest(index, to, isUp)
          continue
        }
        if (t > 0.6 && !isHeard) {
          isHeard = true
          playKnock(0.5)
        }
        rest(index, to, isUp)
        shell.position.lerpVectors(from, to, smooth(t))
        const hop =
          t < 0.6
            ? Math.sin((t / 0.6) * Math.PI) * 0.7
            : Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.15
        shell.position.y += hop + 0.05
        shell.rotation.x += (1 - t) * 11
        shell.rotation.z = (1 - t) * 5
      }
    },
  }
}
