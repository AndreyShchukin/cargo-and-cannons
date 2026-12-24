import { BELL, DIVES, LOADS, SHARK } from '../src/data/galleon.ts'
import { BOAT, BLOWHOLE, LUMPS, WALKER } from '../src/data/whale.ts'
import {
  isInBell,
  isSurging,
  kindOf,
  startDive,
  stepDive,
  type DiveHelm,
  type DiveRun,
  type LoadId,
} from '../src/engine/diving.ts'
import { distance, towards, type Push } from '../src/engine/roam.ts'
import {
  isAboutToListen,
  isAtBoat,
  isListening,
  isSpouting,
  isSteaming,
  startWhale,
  stepWhale,
  type WhaleHelm,
  type WhaleRun,
} from '../src/engine/whaleback.ts'

/** Plain players for the two live adventures, to weigh how much a run brings. */

const DT = 1 / 30
const NOWHERE: Push = { x: 0, y: 0 }

/** `stopAt`: the chain at which the bell is called up. */
export type DiverBot = { stopAt: number; dodges: boolean; skill: number }

const seconds = (run: DiveRun, x: number, y: number, pace: number): number =>
  Math.hypot(run.diver.x - x, run.diver.y - y) / (8.5 * pace)

export const diverHelm = (run: DiveRun, bot: DiverBot): DiveHelm => {
  const { diver } = run
  if (isInBell(run) && !diver.carrying) {
    if (run.chain < bot.stopAt || run.loads.length === 0) return { push: NOWHERE, raise: true }
    if (diver.breath < 16.5 || isSurging(run)) return { push: NOWHERE }
  }
  const danger = run.sharks.find(
    (shark) =>
      (shark.mood === 'charging' || shark.mood === 'turning') &&
      distance(shark, diver) < SHARK.sight + 4,
  )
  if (bot.dodges && danger?.mood === 'charging') {
    const way = { x: -Math.sin(danger.heading), y: Math.cos(danger.heading) }
    const side = Math.sign((diver.x - danger.x) * way.x + (diver.y - danger.y) * way.y) || 1
    return { push: { x: way.x * side, y: way.y * side }, spurt: true }
  }
  const scale = (push: Push): Push => ({ x: push.x * bot.skill, y: push.y * bot.skill })
  if (diver.carrying) return { push: scale(towards(diver, BELL)) }
  const goal = run.loads
    .map((load) => {
      const back = Math.hypot(load.x - BELL.x, load.y - BELL.y) / (8.5 * LOADS[load.kind].pace)
      const all = seconds(run, load.x, load.y, 1) + LOADS[load.kind].grab + back
      return { load, all: all / bot.skill, worth: LOADS[load.kind].share / all }
    })
    .filter(({ all }) => all < diver.breath - 1)
    .sort((a, b) => b.worth - a.worth)[0]?.load
  if (!goal) return { push: scale(towards(diver, BELL)), raise: true }
  return { push: distance(goal, diver) < 1 ? NOWHERE : scale(towards(diver, goal)) }
}

/** All the dives of one wreck: the share of her raised, and how it ended. */
export const workWreck = (seed: number, bot: DiverBot) => {
  let raised: LoadId[] = []
  let chain = 1
  let parted = false
  let fainted = 0
  let bitten = 0
  let time = 0
  for (let dive = 0; dive < DIVES && !parted; dive++) {
    let run = startDive({ seed, dive, chain, raised })
    if (run.loads.length === 0 || (dive > 0 && chain < bot.stopAt)) break
    while (!run.end) {
      const before = run
      run = stepDive(run, diverHelm(run, bot), DT)
      const fresh = run.news.filter(({ at }) => at > before.time)
      fainted += fresh.filter(({ kind }) => kind === 'fainted').length
      bitten += fresh.filter(({ kind }) => kind === 'bitten').length
    }
    time += run.time
    chain = run.chain
    parted = run.end === 'parted'
    if (!parted) raised = [...raised, ...run.stowed]
  }
  const share = raised.reduce((sum, id) => sum + LOADS[kindOf(id)].share, 0)
  return { share, parted, fainted, bitten, time, loads: raised.length }
}

/** `stopAt`: how far stirred the whale may be before the captain leaves; `reacts`: whether they stand still in time. */
export type WhaleBot = { stopAt: number; reacts: boolean; settles: boolean; skill: number }

export const whaleHelm = (run: WhaleRun, bot: WhaleBot): WhaleHelm => {
  const { captain } = run
  const go = (to: { x: number; y: number }): Push => {
    const push = towards(captain, to)
    return { x: push.x * bot.skill, y: push.y * bot.skill }
  }
  if (run.wokeAt !== undefined) return { push: go(BOAT) }
  if (
    bot.reacts &&
    (isListening(run) || (isAboutToListen(run) && run.time > run.listening.at - 0.8))
  )
    return { push: NOWHERE, still: true }
  const late = run.time > 90 || run.stir > bot.stopAt
  if (bot.settles && run.stir > bot.stopAt - 25 && run.time < 75)
    return { push: NOWHERE, still: true }
  if (late || captain.carrying >= WALKER.carries || run.lumps.length === 0)
    return { push: go(BOAT), leave: (late && isAtBoat(run)) || run.lumps.length === 0 }
  const wet = isSteaming(run) || isSpouting(run)
  const goal = run.lumps
    .filter((lump) => LUMPS[lump.kind].armfuls + captain.carrying <= WALKER.carries)
    .filter((lump) => !wet || distance(lump, BLOWHOLE) > BLOWHOLE.reach + 2)
    .sort((a, b) => distance(a, captain) - distance(b, captain))[0]
  if (!goal) return { push: go(BOAT) }
  return { push: distance(goal, captain) < 1.5 ? NOWHERE : go(goal) }
}

export const workWhale = (seed: number, bot: WhaleBot) => {
  let run = startWhale(seed)
  while (!run.end) run = stepWhale(run, whaleHelm(run, bot), DT)
  return {
    stowed: run.stowed,
    end: run.end,
    woke: run.wokeAt !== undefined,
    time: run.time,
    stir: run.stir,
  }
}
