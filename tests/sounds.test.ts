import { describe, expect, it } from 'vitest'
import { AMBIENCE_FILES } from '../src/audio/ambience.ts'
import { battleCues } from '../src/audio/battleSounds.ts'
import { TRACKS } from '../src/audio/music.ts'
import { SOUND_FILES } from '../src/audio/sounds.ts'
import { SCENES, sceneHeard } from '../src/audio/soundscape.ts'
import { startLive, stepLive, type Helm, type LiveBattle, type LiveSetup } from '../src/engine/liveBattle.ts'
import type { ShotKind } from '../src/data/liveBattle.ts'

/** Names only: nothing here is loaded. */
const SHIPPED = Object.keys(import.meta.glob(['../public/**/*.mp3', '../public/sfx/CREDITS.md']))
const DT = 1 / 60

const SETUP: LiveSetup = {
  foe: 'sale-rover',
  ship: { type: 'fluyt', hull: 110, cannons: 8 },
  sailors: 30,
  speed: 100,
  charges: 60,
  seed: 5,
}

/** The foe on our starboard beam, both ships still and our guns loaded; hers are not. */
const abeam = (battle: LiveBattle): LiveBattle => ({
  ...battle,
  us: { ...battle.us, x: 0, y: 0, heading: 0, speed: 0 },
  them: { ...battle.them, x: 0, y: 60, heading: 0, speed: 0, reload: { port: 30, starboard: 30 } },
})

const STILL: Helm = { rudder: 0, sails: 0 }

/** Fires our starboard side and gathers all that is heard until the shot has landed. */
const broadside = (shot: ShotKind) => {
  let battle = abeam(startLive(SETUP))
  const heard = []
  for (let i = 0; i < 180; i++) {
    const next = stepLive(battle, { ...STILL, shot, ...(i === 0 && { fire: 'starboard' as const }) }, DT)
    heard.push(...battleCues(battle, next))
    battle = next
  }
  return heard
}

describe('sound files', () => {
  it('has every tune, place and sound the game asks for, and no strays', () => {
    const files = (folder: string) =>
      SHIPPED.flatMap((path) => new RegExp(`/public/${folder}/(.+)\\.mp3$`).exec(path)?.[1] ?? []).sort()
    expect(files('music')).toEqual(TRACKS.map(({ file }) => file).sort())
    expect(files('ambience')).toEqual([...AMBIENCE_FILES].sort())
    expect(files('sfx')).toEqual([...SOUND_FILES, 'coins-few', 'coins-many'].sort())
    expect(SHIPPED).toContain('../public/sfx/CREDITS.md')
  })

  it('has tunes to choose from in every mood', () => {
    for (const { mood } of Object.values(SCENES))
      expect(TRACKS.filter((track) => track.mood === mood).length, mood).toBeGreaterThan(2)
  })
})

describe('soundscape', () => {
  it('hears the topmost screen', () => {
    expect(sceneHeard(new Map())).toBeUndefined()
    expect(sceneHeard(new Map([['ground', 'quay']]))).toBe('quay')
    expect(sceneHeard(new Map([['port', 'tavern'], ['ground', 'quay']]))).toBe('tavern')
    expect(sceneHeard(new Map([['ground', 'sea'], ['battle', 'battle']]))).toBe('battle')
  })
})

describe('battle sounds', () => {
  it.each([
    ['round', 'cannon', 'hullHit'],
    ['chain', 'chainShot', 'sailHit'],
    ['grape', 'grapeShot', 'grapeHit'],
  ] as const)('tells %s shot by its report and its blow', (shot, report, blow) => {
    const heard = broadside(shot)
    expect(heard[0]).toMatchObject({ sound: report })
    expect(heard[0]?.pan).toBeGreaterThan(0)
    expect(heard.map(({ sound }) => sound)).toContain(blow)
  })

  it('makes one report a gun, a few at most', () => {
    const reports = broadside('round').filter(({ sound }) => sound === 'cannon')
    expect(reports).toHaveLength(4)
  })

  it('is silent while nothing happens', () => {
    const battle = abeam(startLive(SETUP))
    expect(battleCues(battle, stepLive(battle, STILL, DT))).toEqual([])
  })

  it('hears the foe fire from her side, fainter far off', () => {
    const at = (y: number) => {
      const quiet = abeam(startLive(SETUP))
      const battle = { ...quiet, them: { ...quiet.them, y, reload: { port: 0, starboard: 0 } } }
      const fired = { ...battle, them: { ...battle.them, reload: { port: 20, starboard: 0 } } }
      return battleCues(battle, fired)[0]
    }
    expect(at(-60)?.pan).toBeLessThan(0)
    expect(at(60)?.pan).toBeGreaterThan(0)
    expect(at(60)?.volume).toBeGreaterThan(at(300)?.volume ?? 1)
  })

  it('hears a ship go down once, and the hammers while the hull is patched', () => {
    const battle = abeam(startLive(SETUP))
    const sunk = { ...battle, them: { ...battle.them, hull: 0 } }
    expect(battleCues(battle, sunk).map(({ sound }) => sound)).toEqual(['sinking', 'cheer'])
    expect(battleCues(sunk, sunk)).toEqual([])
    const patching = { ...battle, repairing: 8 }
    expect(battleCues(battle, patching)).toMatchObject([{ sound: 'patching' }])
    expect(battleCues(patching, { ...patching, repairing: 7.9 })).toEqual([])
    expect(battleCues(patching, { ...patching, repairing: 3.9 })).toMatchObject([{ sound: 'patching' }])
  })
})
