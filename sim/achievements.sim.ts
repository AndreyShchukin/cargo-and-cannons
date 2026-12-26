import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { ACHIEVEMENT_IDS, ACHIEVEMENTS, type AchievementId } from '../src/data/achievements.ts'
import { GOODS } from '../src/data/goods.ts'
import { CANNON_PRICE } from '../src/data/ships.ts'
import { BARREL_PRICE } from '../src/data/supplies.ts'
import { levelOf } from '../src/engine/career.ts'
import { claimReward, noteAchievements } from '../src/state/achievements.ts'
import { type GameState } from '../src/state/game.ts'
import { makeAdventurer, type Venture } from './adventurer.ts'
import { netWorth, play, type Adventurer, type Policy } from './bot.ts'

// The same trader without rewards for achievements, with those the bot earns, and with nearly all of them.
// npx vitest run --config sim/vitest.config.ts sim/achievements.sim.ts --silent=false   (SEEDS=1,2 DAYS=2000 ARMS=none,own,all OUT=file)
const SEEDS = (process.env.SEEDS ?? '1').split(',').map(Number)
const DAYS = Number(process.env.DAYS ?? 2000)
const STEP = 10
/** Real time of a day at sea at normal speed, and a guess at a call in port. */
const MS_PER_DAY_AT_SEA = 8000
const SECONDS_PER_PORT_CALL = Number(process.env.PORT_SECONDS ?? 45)

/** `none`: no rewards; `own`: what the bot earns; `all`: also what it never tries, by GRANTED_AT. */
type Arm = 'none' | 'own' | 'all'
const ARMS = (process.env.ARMS ?? 'none,own,all').split(',') as Arm[]

/**
 * The bot neither fights, builds, borrows, plays in taverns nor settles the island. For `all` such
 * deeds are taken as done at these levels: a guess at a busy player, and free of the time and money
 * they cost, so the effect of the rewards comes out at its greatest.
 */
const GRANTED_AT: Partial<Record<AchievementId, number>> = {
  fullCrew: 1,
  warehouse: 2,
  firstErrand: 2,
  firstBoard: 2,
  steadyHelm: 3,
  shoreUncharted: 3,
  firstVictory: 4,
  captainsTable: 4,
  allFive: 5,
  roofBeforeWinter: 5,
  friendOfTheCrown: 6,
  patientDepositor: 6,
  honestDebtor: 7,
  handfulOfDaredevils: 7,
  workshop: 7,
  house: 7,
  fullWinter: 8,
  giveItAName: 9,
  notAPlank: 9,
  boardings: 10,
  trophyInTow: 10,
  licence: 11,
  fiftyPassengers: 11,
  pirateHunter: 12,
  masterOfCraft: 12,
  tenBoards: 13,
  manor: 13,
  goodNeighbours: 13,
  faithfulEnvoy: 14,
  gunDeck: 14,
  nameFromLegends: 16,
  threeHundredSouls: 16,
  flotilla: 16,
  greatContracts: 17,
  whatTheSeaGave: 17,
  newWorld: 18,
  spiceRoute: 20,
  smallTown: 20,
  oneAgainstThree: 20,
  playerOfTheSeas: 22,
  catchTheWind: 22,
  fiveCrafts: 24,
  sevenCapitals: 24,
  lanternInTheFog: 25,
  farEast: 26,
  everyGood: 28,
  pennant: 30,
  royalPatent: 31,
  everyHarbour: 34,
  hundredFlags: 36,
  eightArms: 36,
  welcomeEverywhere: 40,
  terrorOfTheSeas: 42,
  tenHelms: 42,
}

/** Adventures of the bot's that are over before it is asked what it has achieved. */
const VENTURES: Partial<Record<Venture['what'], AchievementId>> = {
  map: 'firstChest',
  kraken: 'eightArms',
  galleon: 'silverFromTheDeep',
  whale: 'onTheWhale',
  dutchman: 'lettersOfTheDead',
}

const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: true,
  allowWar: true,
  cannons: 1,
  officers: true,
  workshops: [],
  ...(process.env.PLAYER === 'slow' && { seen: true, myopic: true }),
}

const worthOf = (id: AchievementId): { ducats: number; xp: number } => {
  const { reward } = ACHIEVEMENTS[id]
  switch (reward.kind) {
    case 'ducats':
      return { ducats: reward.ducats, xp: 0 }
    case 'xp':
      return { ducats: 0, xp: reward.xp }
    case 'goods':
      return { ducats: reward.units * GOODS[reward.goodId].basePrice, xp: 0 }
    case 'provisions':
      return { ducats: reward.barrels * BARREL_PRICE, xp: 0 }
    case 'cannons':
      return { ducats: reward.cannons * CANNON_PRICE, xp: 0 }
  }
}

const withEarned = (state: GameState, ids: AchievementId[]): GameState => {
  const { state: noted } = noteAchievements(state)
  const { deeds } = noted
  if (!deeds) return noted
  const missing = ids.filter((id) => deeds.earned[id] === undefined)
  const earned = { ...deeds.earned, ...Object.fromEntries(missing.map((id) => [id, state.day])) }
  return { ...noted, deeds: { ...deeds, earned } }
}

type Claim = { id: AchievementId; day: number; level: number }

/** The adventurer, who also takes in port every reward due. */
const collector = (arm: Arm, claims: Claim[]): Adventurer => {
  const adventurer = makeAdventurer()
  const done = (state: GameState): AchievementId[] => {
    const ventures = adventurer.ledger.flatMap(({ what, gold, note }) =>
      gold > 0 && (what !== 'kraken' || note === 'slain') ? (VENTURES[what] ?? []) : [],
    )
    if (arm !== 'all') return ventures
    const level = levelOf(state.career)
    const granted = ACHIEVEMENT_IDS.filter((id) => (GRANTED_AT[id] ?? Infinity) <= level)
    return [...ventures, ...granted]
  }
  const collect = (state: GameState): GameState =>
    ACHIEVEMENT_IDS.reduce((current, id) => {
      const next = claimReward(current, id)
      if (next !== current) claims.push({ id, day: state.day, level: levelOf(current.career) })
      return next
    }, withEarned(state, done(state)))
  return {
    ...adventurer,
    // Looked at on every day at sea too: some deeds can be seen only while they last.
    meet: (state) => withEarned(adventurer.meet(state), []),
    call: (state) => {
      const after = adventurer.call(state)
      return arm === 'none' ? after : collect(after)
    },
  }
}

const MARKS = [5, 10, 15, 20, 25, 30, 35, 40]
const HOURS = [1, 2, 3, 5, 8, 12, 16, 20]

it('rewards for achievements', () => {
  for (const seed of SEEDS)
    for (const arm of ARMS) {
      const claims: Claim[] = []
      const policy: Policy = { ...trader, adventurer: collector(arm, claims) }
      let state: GameState | undefined
      let hours = 0
      const ships: { type: string; hours: number }[] = []
      const levels: Record<number, number> = {}
      const track: { hours: number; day: number; level: number; worth: number }[] = []
      for (let day = STEP; day <= DAYS; day += STEP) {
        if (state && state.day >= day) continue
        const leg = play(seed, policy, day, state)
        state = leg.state
        const { seaDays, voyages } = leg.stats
        hours += (seaDays * MS_PER_DAY_AT_SEA) / 3_600_000 + (voyages * SECONDS_PER_PORT_CALL) / 3600
        for (const { type } of leg.stats.ships) ships.push({ type, hours })
        const level = levelOf(state.career)
        for (const mark of MARKS) if (level >= mark) levels[mark] ??= hours
        track.push({ hours, day: state.day, level, worth: netWorth(state) })
      }
      const total = claims.reduce(
        (sum, { id }) => ({
          ducats: sum.ducats + worthOf(id).ducats,
          xp: sum.xp + worthOf(id).xp,
        }),
        { ducats: 0, xp: 0 },
      )
      if (process.env.OUT)
        writeFileSync(
          `${process.env.OUT}-${seed}-${arm}.json`,
          JSON.stringify({ seed, arm, claims, ships, levels, track, total, deeds: state?.deeds }),
        )
      const at = HOURS.map((hour) => {
        const mark = track.filter((point) => point.hours <= hour).at(-1)
        return hours >= hour ? `${hour}h L${mark?.level} ${mark?.worth}` : ''
      })
      console.log(
        [
          `seed ${seed} ${arm}: ${hours.toFixed(1)} h, L${state && levelOf(state.career)}, ${claims.length} rewards: ${total.ducats} ducats, ${total.xp} xp`,
          `  ${at.filter(Boolean).join(' | ')}`,
          `  levels: ${MARKS.map((mark) => `L${mark} ${levels[mark]?.toFixed(1) ?? '-'}h`).join(' ')}`,
          `  ships: ${ships.map(({ type, hours: at }) => `${type} ${at.toFixed(1)}h`).join(' ')}`,
        ].join('\n'),
      )
    }
}, 6_000_000)
