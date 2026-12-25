/** What the diver under the sea and the captain on the whale's back have in common: a figure led about a small field. */

export type Spot = { x: number; y: number }

/** Where the player pushes the figure: each part -1 to 1, no longer than 1 together. */
export type Push = Spot

export type Walker = Spot & {
  /** The way it faces, radians: 0 along x, growing towards y. */
  heading: number
  /** Yards a second it is moving at. */
  speed: number
}

export const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)

export const strengthOf = ({ x, y }: Push): number => Math.min(1, Math.hypot(x, y))

/** Back inside an oval field when past its edge. */
export const keptIn = (at: Spot, field: Spot): Spot => {
  const out = Math.hypot(at.x / field.x, at.y / field.y)
  return out <= 1 ? at : { x: at.x / out, y: at.y / out }
}

/** A moment of walking or swimming, with an extra drift from the water if there is any. */
export const led = (
  who: Walker,
  push: Push,
  pace: number,
  field: Spot,
  dt: number,
  drift: Spot = { x: 0, y: 0 },
): Walker => {
  const strength = strengthOf(push)
  const length = Math.hypot(push.x, push.y) || 1
  const speed = who.speed + (pace * strength - who.speed) * Math.min(1, dt * 9)
  const heading = strength > 0.05 ? Math.atan2(push.y, push.x) : who.heading
  const step = strength > 0.05 ? speed : 0
  const at = keptIn(
    {
      x: who.x + ((push.x / length) * step + drift.x) * dt,
      y: who.y + ((push.y / length) * step + drift.y) * dt,
    },
    field,
  )
  return { ...at, heading, speed: step }
}

/** The push that leads from one spot to another. */
export const towards = (from: Spot, to: Spot): Push => {
  const miles = distance(from, to) || 1
  return { x: (to.x - from.x) / miles, y: (to.y - from.y) / miles }
}
