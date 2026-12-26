import { RIPPLE_SECONDS, type ShotKind } from '../data/liveBattle.ts'
import {
  asSeenBy,
  BROADSIDES,
  foeShips,
  foeShot,
  gunsOn,
  type Broadside,
  type LiveBattle,
  type Vessel,
} from '../engine/liveBattle.ts'
import { playSound, type Cue, type SoundId } from './sounds.ts'

/** What is heard of a battle: read off two moments of it, so the engine never knows about sound. */

/** More reports than this in one broadside run together into noise. */
const MAX_REPORTS = 6
/** Blows of one kind heard at the same moment. */
const MAX_BLOWS = 2
/** Yards at which a gun is a mutter on the wind. */
const EARSHOT = 700
/** Hammer and saw are heard again and again while the carpenters work. */
const PATCHING_SECONDS = 4

const REPORT = {
  round: 'cannon',
  chain: 'chainShot',
  grape: 'grapeShot',
} as const satisfies Record<ShotKind, SoundId>

const BLOW = {
  round: 'hullHit',
  chain: 'sailHit',
  grape: 'grapeHit',
} as const satisfies Record<ShotKind, SoundId>

type Point = { x: number; y: number }

/** How loud and from which side something at this point is heard on our deck; our bow is up the screen. */
const heardFrom = ({ us }: LiveBattle, at: Point): { volume: number; pan: number } => {
  const away = Math.hypot(at.x - us.x, at.y - us.y)
  const bearing = Math.atan2(at.y - us.y, at.x - us.x) - us.heading
  return {
    volume: Math.max(0.25, 1 - away / EARSHOT),
    // A blow on our own deck is all around us.
    pan: Math.sin(bearing) * Math.min(0.7, away / 150),
  }
}

/** The guns of one side going off in a ripple, one report a gun while they can be told apart. */
const ripple = (guns: number, shot: ShotKind, volume: number, pan: number): Cue[] => {
  const reports = Math.min(MAX_REPORTS, guns)
  const length = (guns - 1) * RIPPLE_SECONDS
  return Array.from({ length: reports }, (_, i) => ({
    // The whirl of a chain or the hiss of grape once a broadside; plain powder for the rest.
    sound: i === 0 ? REPORT[shot] : 'cannon',
    volume: volume * (i === 0 ? 0.9 : 0.6),
    delay: reports > 1 ? (i / (reports - 1)) * length : 0,
    pan,
  }))
}

/** Our own guns, close by, from the side they stand on. */
export const ourBroadside = (guns: number, shot: ShotKind, side: Broadside): Cue[] =>
  ripple(guns, shot, 1, side === 'port' ? -0.4 : 0.4)

const firedSides = (was: Vessel, now: Vessel) => BROADSIDES.filter((side) => now.reload[side] > was.reload[side])

const gunCues = (before: LiveBattle, after: LiveBattle): Cue[] => {
  const ours = firedSides(before.us, after.us).flatMap((side) =>
    ourBroadside(after.chargesUsed - before.chargesUsed, after.shot, side),
  )
  const was = foeShips(before)
  const theirs = foeShips(after).flatMap((ship, index) => {
    const then = was[index]
    if (!then) return []
    const { volume, pan } = heardFrom(after, ship)
    return firedSides(then, ship).flatMap((side) =>
      ripple(gunsOn(ship.cannons, side), foeShot(asSeenBy(before, index)), volume, pan),
    )
  })
  const friendsWere = before.allies ?? []
  const friends = (after.allies ?? []).flatMap(({ ship }, index) => {
    const then = friendsWere[index]?.ship
    if (!then) return []
    const { volume, pan } = heardFrom(after, ship)
    return firedSides(then, ship).flatMap((side) =>
      ripple(gunsOn(ship.cannons, side), 'round', volume * 0.8, pan),
    )
  })
  return [...ours, ...theirs, ...friends]
}

const blowCues = (before: LiveBattle, after: LiveBattle): Cue[] => {
  if (after.time === before.time) return []
  const heard = new Map<SoundId, number>()
  return after.flashes.flatMap((flash) => {
    if (flash.born !== after.time || flash.kind === 'smoke') return []
    const sound = flash.kind === 'splash' ? 'splash' : BLOW[flash.shot ?? 'round']
    const count = (heard.get(sound) ?? 0) + 1
    heard.set(sound, count)
    if (count > MAX_BLOWS) return []
    const { volume, pan } = heardFrom(after, flash)
    return [{ sound, volume: volume * (flash.kind === 'splash' ? 0.45 : 0.8), pan }]
  })
}

const isHammering = ({ repairing }: LiveBattle): number | undefined =>
  repairing === undefined ? undefined : Math.ceil(repairing / PATCHING_SECONDS)

const eventCues = (before: LiveBattle, after: LiveBattle): Cue[] => {
  const cues: Cue[] = []
  const was = foeShips(before)
  const down = foeShips(after).find((ship, index) => ship.hull <= 0 && (was[index]?.hull ?? 0) > 0)
  if (down) {
    const { volume, pan } = heardFrom(after, down)
    cues.push({ sound: 'sinking', volume, pan }, { sound: 'cheer', volume: 0.6, delay: 0.9 })
  }
  const hammering = isHammering(after)
  if (hammering !== undefined && hammering !== isHammering(before)) cues.push({ sound: 'patching', volume: 0.6 })
  if (!before.grapple && after.grapple)
    cues.push(
      { sound: 'grapple', volume: 0.9 },
      { sound: 'roar', volume: 0.9, delay: 0.5 },
      { sound: 'clang', volume: 0.6, delay: 0.9 },
    )
  if (before.grapple && !after.grapple && after.lastBoarding?.carried)
    cues.push({ sound: 'cheer', volume: after.end === 'beaten' ? 0.5 : 1 })
  return cues
}

/** Everything to be heard as the battle goes from one moment to the next. */
export const battleCues = (before: LiveBattle, after: LiveBattle): Cue[] => [
  ...gunCues(before, after),
  ...blowCues(before, after),
  ...eventCues(before, after),
]

export const soundBattle = (before: LiveBattle, after: LiveBattle): void => battleCues(before, after).forEach(playSound)

/** A band's firelocks: a pistol or two cracks alone, a rank of muskets rolls. */
export const playFirelocks = (kind: 'musket' | 'pistol', men: number): void => {
  const shots = Math.max(1, Math.min(4, Math.ceil(men / 2)))
  for (let i = 0; i < shots; i++)
    playSound({ sound: kind, volume: i === 0 ? 0.9 : 0.55, delay: i === 0 ? 0 : i * 0.07 + Math.random() * 0.05 })
}

/** Cutlass on cutlass; a heavy blow bites as well. */
export const playBlades = (loudness: number, isHeavy = false): void => {
  playSound({ sound: 'clang', volume: 0.75 * loudness })
  playSound({ sound: 'slash', volume: (isHeavy ? 0.9 : 0.55) * loudness, delay: 0.08 })
}
