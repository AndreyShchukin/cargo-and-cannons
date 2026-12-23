import { GLANCES, MORRA_GOAL, type Glance } from '../../data/chanceGames.ts'
import { randomInt, type Rng } from '../rng.ts'
import type { Side, Winner } from './side.ts'

/** Fingers shown, one to five, and the sum called out. */
export type Throw = { fingers: number; call: number }

export type MorraRound = { us: Throw; them: Throw; glance: Glance }

export type Morra = {
  /** Both throw at once, so it is always the player who sets a round going. */
  turn: 'us'
  points: Record<Side, number>
  /** What each glance of this sailor means when it is honest: few, middling or many fingers. */
  habit: readonly [Glance, Glance, Glance]
  /** The glance he gives before the round to come, and the fingers already in his mind. */
  glance: Glance
  fingers: number
  rounds: readonly MorraRound[]
}

type Face = { tell: number; heed: number }

/** Few (one or two), middling (three) or many (four or five). */
const sizeOf = (fingers: number): 0 | 1 | 2 => (fingers < 3 ? 0 : fingers === 3 ? 1 : 2)

const pick = <T>(list: readonly T[], random: Rng, fallback: T): T =>
  list[Math.floor(random() * list.length)] ?? fallback

const nextThrow = (habit: Morra['habit'], { tell }: Face, random: Rng) => {
  const fingers = randomInt(random, 1, 5)
  const isHonest = random() < tell
  return { fingers, glance: isHonest ? habit[sizeOf(fingers)] : pick(GLANCES, random, 'up') }
}

export const createMorra = (face: Face, random: Rng): Morra => {
  const first = pick(GLANCES, random, 'left')
  const others = GLANCES.filter((each) => each !== first)
  const second = pick(others, random, 'up')
  const third = others.find((each) => each !== second) ?? 'up'
  const habit = [first, second, third] as const
  return {
    turn: 'us',
    points: { us: 0, them: 0 },
    habit,
    ...nextThrow(habit, face, random),
    rounds: [],
  }
}

export const morraWinner = ({ points }: Morra): Winner | undefined =>
  points.us >= MORRA_GOAL ? 'us' : points.them >= MORRA_GOAL ? 'them' : undefined

/** The number of fingers the player has shown most often lately. */
const favourite = (rounds: readonly MorraRound[], random: Rng): number => {
  const counts = [1, 2, 3, 4, 5].map((fingers) => ({
    fingers,
    seen: rounds.slice(-6).filter(({ us }) => us.fingers === fingers).length + random() * 0.5,
  }))
  return counts.reduce((best, each) => (each.seen > best.seen ? each : best)).fingers
}

export const isThrow = ({ fingers, call }: Throw): boolean =>
  Number.isInteger(fingers) &&
  fingers >= 1 &&
  fingers <= 5 &&
  Number.isInteger(call) &&
  call > fingers &&
  call <= fingers + 5

/** One round: both hands come down together. If both or neither called right, nobody scores. */
export const playMorra = (game: Morra, us: Throw, face: Face, random: Rng): Morra | undefined => {
  if (morraWinner(game) || !isThrow(us)) return undefined
  const { fingers, glance, habit, points, rounds } = game
  const guess = random() < face.heed ? favourite(rounds, random) : randomInt(random, 1, 5)
  const them = { fingers, call: fingers + guess }
  const sum = us.fingers + fingers
  const isOurs = us.call === sum
  const isTheirs = them.call === sum
  return {
    turn: 'us',
    points: {
      us: points.us + (isOurs && !isTheirs ? 1 : 0),
      them: points.them + (isTheirs && !isOurs ? 1 : 0),
    },
    habit,
    ...nextThrow(habit, face, random),
    rounds: [...rounds, { us, them, glance }],
  }
}
